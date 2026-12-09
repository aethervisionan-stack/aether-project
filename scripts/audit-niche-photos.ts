/**
 * HTTP-audit every banner + catalog photo for the 15 official niches.
 * Run: npx tsx scripts/audit-niche-photos.ts
 */
import { getNichePhotoPack } from "../lib/saas/niche-photos";

const OFFICIAL = [
  "hamburgueria",
  "pizzaria",
  "acai",
  "restaurante",
  "sushi",
  "lanches",
  "cafe",
  "espetinhos",
  "salao",
  "unhas",
  "sobrancelha",
  "barbearia",
  "clinica",
  "pet",
  "loja",
] as const;

type Result = {
  niche: string;
  key: string;
  url: string;
  status: number | "ERR";
  ok: boolean;
  hd: boolean;
  error?: string;
};

async function check(url: string): Promise<{ status: number | "ERR"; error?: string }> {
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": "MyNewStore-PhotoAudit/1.0" },
    });
    // Some CDNs reject HEAD — fall back to ranged GET
    if (res.status === 403 || res.status === 405 || res.status === 400) {
      const get = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": "MyNewStore-PhotoAudit/1.0",
          Range: "bytes=0-0",
        },
      });
      return { status: get.status };
    }
    return { status: res.status };
  } catch (e) {
    return { status: "ERR", error: e instanceof Error ? e.message : String(e) };
  }
}

function isHd(url: string): boolean {
  return /[?&]w=(1600|2400|2560)\b/.test(url);
}

async function main() {
  const results: Result[] = [];
  for (const id of OFFICIAL) {
    const pack = getNichePhotoPack(id);
    const entries: { key: string; url: string }[] = [
      { key: "hero", url: pack.heroUrl },
      ...pack.items.map((it) => ({ key: it.key, url: it.photoUrl })),
    ];
    for (const entry of entries) {
      const { status, error } = await check(entry.url);
      const ok = status === 200 || status === 206;
      results.push({
        niche: id,
        key: entry.key,
        url: entry.url,
        status,
        ok,
        hd: isHd(entry.url),
        error,
      });
      const mark = ok && isHd(entry.url) ? "✅" : "❌";
      console.log(
        `${mark} ${id}/${entry.key} → ${status}${error ? " " + error : ""} ${entry.url.replace(/\?.*/, "")}`,
      );
    }
  }

  const bad = results.filter((r) => !r.ok || !r.hd);
  console.log("\n--- SUMMARY ---");
  console.log(`total=${results.length} bad=${bad.length}`);
  if (bad.length) {
    for (const r of bad) {
      console.log(
        `FAIL ${r.niche}/${r.key} status=${r.status} hd=${r.hd} ${r.url}`,
      );
    }
  }
  process.exit(bad.length ? 1 : 0);
}

main();
