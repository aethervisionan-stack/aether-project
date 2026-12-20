import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import {
  identitiesMatch,
  pixTitularDocumentoReady,
  sanitizeOfferRef,
  validateOfferImp,
} from "../lib/security/partnerGuard";
import {
  consumeHunterSearchQuota,
  HUNTER_DAILY_LIMIT,
  resetHunterQuotaForTests,
} from "../lib/security/partnerQuota";
import { normalizeAfiliadoCodigo } from "../lib/saas/afiliados";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3016";
const results: { name: string; ok: boolean; detail: string }[] = [];

function record(name: string, ok: boolean, detail: string) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

async function waitForServer(url: string, ms = 60000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404) return;
    } catch {
      /* booting */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Servidor não respondeu em ${url}`);
}

async function main() {
  record(
    "Sanitize ref aceita só A-Z 0-9 hífen",
    sanitizeOfferRef("parceiro-a7k2") === "PARCEIRO-A7K2" &&
      sanitizeOfferRef("PARCEIRO_A7K2") === "PARCEIROA7K2" &&
      normalizeAfiliadoCodigo("ab<script>") === "ABSCRIPT",
    `limpo=${sanitizeOfferRef("parceiro-a7k2")} underscore=${sanitizeOfferRef("PARCEIRO_A7K2")}`,
  );

  const selfByEmail = identitiesMatch(
    { userId: "aff-1", email: "dono@loja.com", documento: "12345678901" },
    { userId: "buyer-2", email: "DONO@loja.com", documento: "" },
  );
  const selfByDoc = identitiesMatch(
    { userId: "aff-1", email: "a@loja.com", documento: "123.456.789-01" },
    { userId: "buyer-2", email: "b@loja.com", documento: "12345678901" },
  );
  const otherBuyer = identitiesMatch(
    { userId: "aff-1", email: "a@loja.com", documento: "12345678901" },
    { userId: "buyer-2", email: "b@loja.com", documento: "10987654321" },
  );
  record(
    "Auto-indicação detectada por e-mail e CPF/CNPJ",
    selfByEmail && selfByDoc && !otherBuyer,
    `email=${selfByEmail} doc=${selfByDoc} outro=${otherBuyer}`,
  );

  const negFree = validateOfferImp(-50, "free");
  const negPaid = validateOfferImp("-50", "paid");
  const high = validateOfferImp(5000, "free");
  const paidFloor = validateOfferImp(10, "paid");
  record(
    "imp=-50 bloqueado e faixa 0/50–1000 corrigida",
    !negFree.ok &&
      negFree.rejected &&
      !negPaid.ok &&
      high.ok &&
      high.setupFee === 1000 &&
      paidFloor.ok &&
      paidFloor.setupFee === 50,
    `neg=${negFree.error} teto=${high.setupFee} pisoPago=${paidFloor.setupFee}`,
  );

  const pixMissing = pixTitularDocumentoReady({
    pixTipo: "email",
    pixChave: "parceiro@loja.com",
    titular: "",
    documento: "",
  });
  const pixReady = pixTitularDocumentoReady({
    pixTipo: "cpf",
    pixChave: "12345678901",
    titular: "Maria Silva",
    documento: "",
  });
  record(
    "Saque exige titular e CPF/CNPJ da chave Pix",
    !pixMissing.ok && pixReady.ok,
    pixMissing.error || "titular ausente passou",
  );

  resetHunterQuotaForTests();
  const unlimitedAntes = process.env.HUNTER_UNLIMITED;
  process.env.HUNTER_UNLIMITED = "false";
  const quotaUser = `quota-${randomUUID()}`;
  let lastOk = true;
  for (let i = 0; i < HUNTER_DAILY_LIMIT; i++) {
    const step = await consumeHunterSearchQuota(quotaUser);
    lastOk = step.ok;
  }
  const overflow = await consumeHunterSearchQuota(quotaUser);
  record(
    "Hunter limita 500 buscas/dia por parceiro",
    lastOk && !overflow.ok && overflow.used === HUNTER_DAILY_LIMIT,
    `501ª busca ok=${overflow.ok} usadas=${overflow.used}`,
  );
  const adminPass = await consumeHunterSearchQuota(quotaUser, { unlimited: true });
  record(
    "Admin/dono ignora o limite diário do Hunter",
    adminPass.ok && adminPass.limit === Number.POSITIVE_INFINITY,
    `admin ok=${adminPass.ok} limite=${adminPass.limit}`,
  );
  if (unlimitedAntes === undefined) delete process.env.HUNTER_UNLIMITED;
  else process.env.HUNTER_UNLIMITED = unlimitedAntes;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const admin =
    url && service
      ? createClient(url, service, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;
  const authClient =
    url && anon
      ? createClient(url, anon, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

  const stamp = Date.now().toString(36);
  const password = `Sec-${randomUUID()}`;
  const emailA = `partner-a-${stamp}@test.local`;
  const emailB = `partner-b-${stamp}@test.local`;
  const codeA = `SECA-${stamp}`.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32);
  let userA = "";
  let userB = "";
  let tokenA = "";
  let tokenB = "";
  let siteId = "";
  let child: ChildProcess | undefined;

  try {
    try {
      await waitForServer(`${BASE}/`, 2000);
    } catch {
      child = spawn("npx", ["next", "start", "-p", "3016"], {
        cwd: process.cwd(),
        stdio: "ignore",
        shell: true,
      });
      await waitForServer(`${BASE}/`);
    }

    const walletAnon = await fetch(
      `${BASE}/api/afiliados/me?user_id=${encodeURIComponent(randomUUID())}`,
    );
    record(
      "Carteira de outro parceiro sem sessão retorna 401",
      walletAnon.status === 401,
      `HTTP ${walletAnon.status}`,
    );

    const previasAnon = await fetch(
      `${BASE}/api/afiliados/previas?afiliado_id=${encodeURIComponent(randomUUID())}`,
    );
    record(
      "Prévias de outro parceiro sem sessão retorna 401",
      previasAnon.status === 401,
      `HTTP ${previasAnon.status}`,
    );

    const hunterAnon = await fetch(`${BASE}/api/afiliados/hunter-concorrencia`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nicho: "padaria" }),
    });
    record(
      "Hunter sem sessão retorna 401",
      hunterAnon.status === 401,
      `HTTP ${hunterAnon.status}`,
    );

    const saqueAnon = await fetch(`${BASE}/api/afiliados/saque`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: randomUUID() }),
    });
    record(
      "Saque sem sessão retorna 401",
      saqueAnon.status === 401,
      `HTTP ${saqueAnon.status}`,
    );

    const studioAnon = await fetch(`${BASE}/api/ia/gerar-criativo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mensagemUsuario: "arte teste",
        gratisRestantes: 99,
        podeGerar: true,
      }),
    });
    record(
      "Estúdio IA sem sessão retorna 401",
      studioAnon.status === 401,
      `HTTP ${studioAnon.status}`,
    );

    const impForm = new FormData();
    impForm.set("nomeEmpresa", "Loja Imp Negativo");
    impForm.set("dominio", `imp-neg-${stamp}`);
    impForm.set("whatsapp", "14999990000");
    impForm.set("cidade", "Bauru");
    impForm.set("descricao", "Padaria de teste");
    impForm.set("ref", codeA);
    impForm.set("imp", "-50");
    impForm.set("plano", "1");
    const impRes = await fetch(`${BASE}/api/generate-site`, {
      method: "POST",
      body: impForm,
    });
    const impBody = (await impRes.json().catch(() => ({}))) as { error?: string };
    record(
      "Adulteração imp=-50 bloqueada na criação de loja",
      impRes.status === 400 && /negativ|implanta/i.test(String(impBody.error || "")),
      `HTTP ${impRes.status} ${impBody.error || ""}`,
    );

    const checkoutImp = await fetch(`${BASE}/api/stripe/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        siteId: randomUUID(),
        imp: -50,
        setupFee: -50,
        acceptedTerms: true,
      }),
    });
    const checkoutBody = (await checkoutImp.json().catch(() => ({}))) as {
      error?: string;
    };
    record(
      "Adulteração imp=-50 bloqueada no checkout",
      checkoutImp.status === 400 &&
        /negativ|implanta/i.test(String(checkoutBody.error || "")),
      `HTTP ${checkoutImp.status} ${checkoutBody.error || ""}`,
    );

    if (!admin || !authClient) {
      record("Testes autenticados", false, "Supabase não configurado");
    } else {
      const createdA = await admin.auth.admin.createUser({
        email: emailA,
        password,
        email_confirm: true,
      });
      const createdB = await admin.auth.admin.createUser({
        email: emailB,
        password,
        email_confirm: true,
      });
      if (createdA.error || !createdA.data.user || createdB.error || !createdB.data.user) {
        throw new Error(
          createdA.error?.message ||
            createdB.error?.message ||
            "Falha ao criar usuários de teste.",
        );
      }
      userA = createdA.data.user.id;
      userB = createdB.data.user.id;

      const loginA = await authClient.auth.signInWithPassword({
        email: emailA,
        password,
      });
      const loginB = await authClient.auth.signInWithPassword({
        email: emailB,
        password,
      });
      tokenA = loginA.data.session?.access_token || "";
      tokenB = loginB.data.session?.access_token || "";
      if (!tokenA || !tokenB) {
        throw new Error("Falha ao autenticar usuários de teste.");
      }

      const inserted = await admin.from("afiliados").insert({
        user_id: userA,
        codigo: codeA,
        email: emailA,
        nome: "Parceiro Teste",
        pix_tipo: "cpf",
        pix_chave: "39053344705",
      });
      if (inserted.error) throw new Error(inserted.error.message);

      const foreignWallet = await fetch(
        `${BASE}/api/afiliados/me?user_id=${encodeURIComponent(userA)}`,
        { headers: { Authorization: `Bearer ${tokenB}` } },
      );
      record(
        "Parceiro autenticado não lê carteira de outro parceiro",
        foreignWallet.status === 401 || foreignWallet.status === 403,
        `HTTP ${foreignWallet.status}`,
      );

      const selfForm = new FormData();
      selfForm.set("nomeEmpresa", "Loja Auto Indicacao");
      selfForm.set("dominio", `self-ref-${stamp}`);
      selfForm.set("whatsapp", "14999990000");
      selfForm.set("cidade", "Bauru");
      selfForm.set("descricao", "Loja criada pelo proprio parceiro");
      selfForm.set("afiliado_ref", codeA);
      selfForm.set("make_previa", "1");
      const selfRes = await fetch(`${BASE}/api/generate-site`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA}` },
        body: selfForm,
      });
      const selfBody = (await selfRes.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
      };
      siteId = String(selfBody.id || "");
      let attributed = "sem-site";
      if (siteId) {
        const site = await admin
          .from("sites")
          .select("conteudo_json")
          .eq("id", siteId)
          .maybeSingle();
        const conteudo = (site.data?.conteudo_json || {}) as {
          afiliado_ref?: string;
          comissao_afiliado_centavos?: number;
        };
        attributed = String(conteudo.afiliado_ref || "");
        record(
          "Auto-indicação bloqueada na criação de loja",
          selfRes.ok && !attributed,
          `HTTP ${selfRes.status} ref=${attributed || "bloqueado"} comissao=${conteudo.comissao_afiliado_centavos ?? 0}`,
        );
      } else {
        record(
          "Auto-indicação bloqueada na criação de loja",
          false,
          `HTTP ${selfRes.status} ${selfBody.error || "site não criado"}`,
        );
      }

      const noBalance = await fetch(`${BASE}/api/afiliados/saque`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenA}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      const noBalanceBody = (await noBalance.json().catch(() => ({}))) as {
        error?: string;
      };
      record(
        "Saque sem saldo liberado bloqueado",
        noBalance.status >= 400 &&
          /saldo|liberação|mínimo/i.test(String(noBalanceBody.error || "")),
        `HTTP ${noBalance.status} ${noBalanceBody.error || ""}`,
      );

      const { data: affRow } = await admin
        .from("afiliados")
        .select("id")
        .eq("user_id", userA)
        .maybeSingle();
      if (affRow?.id) {
        await admin.from("afiliado_saques").insert({
          afiliado_id: affRow.id,
          user_id: userA,
          codigo: codeA,
          valor_centavos: 15000,
          pix_tipo: "cpf",
          pix_chave: "39053344705",
          status: "solicitado",
        });
      }
      const duplicate = await fetch(`${BASE}/api/afiliados/saque`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenA}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      const duplicateBody = (await duplicate.json().catch(() => ({}))) as {
        error?: string;
      };
      record(
        "Saque duplicado bloqueado",
        duplicate.status >= 400 &&
          /andamento|processamento|duplic/i.test(String(duplicateBody.error || "")),
        `HTTP ${duplicate.status} ${duplicateBody.error || ""}`,
      );

      const foreignSaque = await fetch(`${BASE}/api/afiliados/saque`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenB}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ user_id: userA }),
      });
      record(
        "Saque da conta de outro parceiro retorna 403",
        foreignSaque.status === 403,
        `HTTP ${foreignSaque.status}`,
      );
    }
  } finally {
    if (admin) {
      if (siteId) await admin.from("sites").delete().eq("id", siteId);
      if (userA) {
        await admin.from("afiliado_saques").delete().eq("user_id", userA);
        await admin.from("afiliados").delete().eq("user_id", userA);
        await admin.auth.admin.deleteUser(userA);
      }
      if (userB) {
        await admin.from("afiliados").delete().eq("user_id", userB);
        await admin.auth.admin.deleteUser(userB);
      }
    }
    if (child?.pid) {
      if (process.platform === "win32") {
        spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
          stdio: "ignore",
          shell: true,
        });
      } else {
        child.kill();
      }
    }
  }

  const failed = results.filter((row) => !row.ok);
  console.log("");
  console.log(
    `Resultado: ${results.length - failed.length}/${results.length} testes aprovados`,
  );
  if (failed.length) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
