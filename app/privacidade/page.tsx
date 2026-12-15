import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { VitrinePageShell, vt } from "@/components/saas/VitrineShell";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#FAFAFA",
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: "Política de Privacidade — MYN",
  description:
    "Política de Privacidade do MYN sob a LGPD: dados coletados, bases legais, compartilhamento e direitos do titular.",
  alternates: { canonical: "/privacidade" },
};

const UPDATED = "11 de dezembro de 2026";

export default function PrivacidadePage() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-vt-sans)]`}
      active="criar"
    >
      <main className={`${vt.container} py-12 sm:py-16`}>
        <article className="mx-auto max-w-3xl space-y-10">
          <header className="space-y-3">
            <p className="text-[13px] font-medium text-zinc-500">
              Documento legal · LGPD
            </p>
            <h1 className={vt.title}>Política de Privacidade</h1>
            <p className={vt.subtitle}>
              Última atualização: {UPDATED}. Esta política explica como a
              MYN trata dados pessoais de visitantes, lojistas, afiliados e
              usuários do painel, em conformidade com a Lei nº 13.709/2018
              (LGPD).
            </p>
          </header>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>1. Controlador e encarregado</h2>
            <p>
              Controlador:{" "}
              <strong className="font-semibold text-zinc-900">
                GUILHERME CAMILO DA SILVA
              </strong>
              , marca{" "}
              <strong className="font-semibold text-zinc-900">
                M Y N
              </strong>{" "}
              (software SaaS de natureza estritamente tecnológica — CNPJ{" "}
              <strong className="font-semibold text-zinc-900">
                58.581.666/0001-60
              </strong>
              ), Bauru, SP — Brasil. Em conformidade com a{" "}
              <strong className="font-semibold text-zinc-900">
                LGPD (Lei nº 13.709/2018)
              </strong>
              , o canal oficial do encarregado de dados (DPO / privacidade) é{" "}
              <a
                href="mailto:mynewstore.an@gmail.com"
                className="font-medium text-zinc-900 underline underline-offset-2"
              >
                mynewstore.an@gmail.com
              </a>
              {" · "}
              <a
                href="https://wa.me/5514991997866"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-zinc-900 underline underline-offset-2"
              >
                WhatsApp (14) 99199-7866
              </a>
              . A M Y N licencia a plataforma; cada lojista é controlador
              independente dos dados de seus clientes finais (pedidos, entrega,
              atendimento) e responde por produtos, tributos e estornos da
              respectiva loja.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>2. Dados que coletamos</h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-zinc-900">
                  Cadastro e conta:
                </strong>{" "}
                nome, e-mail, telefone, senha (hash), CPF/CNPJ e dados de
                identificação exigidos para KYC/pagamento;
              </li>
              <li>
                <strong className="font-semibold text-zinc-900">
                  Conteúdo da loja/site:
                </strong>{" "}
                textos, imagens, cardápio, preços, logos e configurações que
                você envia;
              </li>
                <li>
                <strong className="font-semibold text-zinc-900">
                  Cobrança e afiliados:
                </strong>{" "}
                status de assinatura, referências de indicação, chaves Pix e
                metadados de transação necessários ao split;
              </li>
              <li>
                <strong className="font-semibold text-zinc-900">
                  Uso técnico:
                </strong>{" "}
                logs de acesso, endereço IP, tipo de dispositivo/navegador,
                cookies essenciais e métricas agregadas de desempenho;
              </li>
              <li>
                <strong className="font-semibold text-zinc-900">
                  Clientes finais do lojista:
                </strong>{" "}
                quando o lojista usa formulários/pedidos na vitrine, dados do
                comprador (nome, contato, endereço de entrega, pedido) são
                tratados sob instrução do lojista, que age como controlador
                desses dados de consumo.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>3. Finalidades e bases legais</h2>
            <p>Tratamos dados para:</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Executar o contrato de SaaS (criar, hospedar e operar a
                vitrine; autenticar o painel);
              </li>
              <li>
                Cumprir obrigações legais/regulatórias e exigências de
                instituições de pagamento (incluindo Asaas e prevenção a fraude
                / lavagem de dinheiro);
              </li>
              <li>
                Legítimo interesse em segurança, suporte, melhoria do produto e
                métricas agregadas, com salvaguardas e sem discriminação
                indevida;
              </li>
              <li>
                Consentimento quando exigido (ex.: cookies não essenciais ou
                comunicações de marketing opt-in).
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>4. Compartilhamento</h2>
            <p>
              Podemos compartilhar dados com: provedores de nuvem e e-mail;
              processadores de pagamento (ex.: Asaas) para cobrança, split e
              KYC; parceiros de entrega quando você ativa a integração;
              autoridades mediante ordem legal. Não vendemos dados pessoais.
              Operadores agem sob contrato e instruções compatíveis com a LGPD.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>5. Uso proibido e monitoramento</h2>
            <p>
              Para proteger a plataforma e cumprir políticas de pagamento,
              podemos analisar sinais de abuso relacionados a{" "}
              <strong className="font-semibold text-zinc-900">
                bens ilícitos, jogos de azar/apostas
              </strong>{" "}
              e{" "}
              <strong className="font-semibold text-zinc-900">
                atividades restritas pelo Banco Central
              </strong>{" "}
              ou por instituições de pagamento. Dados estritamente necessários
              podem ser retidos e compartilhados com autoridades ou o provedor
              de pagamento em caso de suspeita fundada.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>6. Cookies</h2>
            <p>
              Usamos cookies e armazenamento local essenciais à autenticação, à
              sessão do painel e à segurança. Cookies analíticos ou de marketing,
              se adotados, dependerão de consentimento quando exigido.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>7. Retenção e segurança</h2>
            <p>
              Mantemos dados pelo tempo necessário às finalidades, à defesa de
              direitos e a prazos legais (fiscais/contratuais). Aplicamos
              medidas técnicas e organizacionais razoáveis (controle de acesso,
              HTTPS, segregação de ambientes). Nenhum sistema é 100% isento de
              risco; notaremos incidentes relevantes conforme a LGPD.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>8. Direitos do titular</h2>
            <p>
              Nos termos da LGPD, você pode solicitar: confirmação de
              tratamento, acesso, correção, anonimização, portabilidade,
              eliminação de dados desnecessários, informação sobre
              compartilhamentos, revogação de consentimento e oposição quando
              cabível. Responderemos em prazo razoável. Alguns pedidos podem ser
              limitados por obrigação legal ou legítimo interesse (ex.:
              prevenção a fraude).
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>9. Crianças e adolescentes</h2>
            <p>
              O SaaS destina-se a negócios e maiores capazes. Não coletamos
              intencionalmente dados de crianças para marketing. Conteúdo
              sexual envolvendo menores é proibido e será removido com
              comunicação às autoridades quando aplicável.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>10. Transferências e alterações</h2>
            <p>
              Fornecedores podem processar dados em outros países com salvaguardas
              adequadas. Esta política pode ser atualizada nesta URL; a data no
              topo indica a versão vigente. Relação contratual complementar:
              {" "}
              <Link
                href="/termos"
                className="font-medium text-zinc-900 underline underline-offset-2"
              >
                Termos de Uso
              </Link>
              .
            </p>
          </section>

          <p className="text-[13px] text-zinc-500">
            Encarregado / contato de privacidade (suporte oficial):{" "}
            <a
              href="mailto:mynewstore.an@gmail.com"
              className="font-medium text-zinc-700 underline underline-offset-2"
            >
              mynewstore.an@gmail.com
            </a>
            {" · "}
            <a
              href="https://wa.me/5514991997866"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-zinc-700 underline underline-offset-2"
            >
              WhatsApp (14) 99199-7866
            </a>
            . Foro de referência: Bauru/SP.
          </p>
        </article>
      </main>
    </VitrinePageShell>
  );
}
