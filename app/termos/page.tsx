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
  title: "Termos de Uso — MYN",
  description:
    "Termos de Uso da plataforma MYN (SaaS): regras de uso, proibições e conformidade LGPD/Asaas.",
  alternates: { canonical: "/termos" },
};

const UPDATED = "11 de dezembro de 2026";

export default function TermosPage() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-vt-sans)]`}
      active="criar"
    >
      <main className={`${vt.container} py-12 sm:py-16`}>
        <article className="mx-auto max-w-3xl space-y-10">
          <header className="space-y-3">
            <p className="text-[13px] font-medium text-zinc-500">
              Documento legal
            </p>
            <h1 className={vt.title}>Termos de Uso</h1>
            <p className={vt.subtitle}>
              Última atualização: {UPDATED}. Ao criar conta, assinar o plano ou
              publicar uma loja/site no MYN, você concorda com estes Termos.
            </p>
          </header>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>1. Quem somos</h2>
            <p>
              A plataforma{" "}
              <strong className="font-semibold text-zinc-900">
                M Y N
              </strong>{" "}
              (“MYN”, “nós”) é um software como serviço (SaaS) de natureza{" "}
              <strong className="font-semibold text-zinc-900">
                estritamente tecnológica
              </strong>
              , operado por{" "}
              <strong className="font-semibold text-zinc-900">
                GUILHERME CAMILO DA SILVA
              </strong>
              , CNPJ{" "}
              <strong className="font-semibold text-zinc-900">
                58.581.666/0001-60
              </strong>
              , com sede em Bauru, SP — Brasil. Licenciamos ferramentas de
              criação e hospedagem de sites e lojas locais com IA, cobrança
              recorrente e integrações de pagamento (incluindo Stripe Connect e
              Pix).
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>2. Objeto do serviço</h2>
            <p>
              O MYN disponibiliza, sob assinatura mensal,{" "}
              <strong className="font-semibold text-zinc-900">
                licenciamento de software SaaS
              </strong>{" "}
              para montar vitrines digitais, receber pedidos/pagamentos conforme
              as integrações ativas e gerenciar conteúdo comercial lícito. Não
              somos marketplace, intermediário de venda, transportadora nem
              instituição financeira: cada loja é operada de forma independente
              pelo respectivo lojista. O serviço é prestado “como disponível”;
              melhorias e correções podem ocorrer a qualquer momento sem alterar
              o valor do plano vigente, salvo comunicação prévia quando a lei
              exigir.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>3. Cadastro e elegibilidade</h2>
            <p>
              Você declara ter capacidade civil, informar dados verdadeiros
              (incluindo CPF/CNPJ quando exigido para split ou KYC) e manter
              credenciais em sigilo. Contas de terceiros sem autorização, ou
              dados falsos, podem ser suspensas sem reembolso proporcional
              quando houver má-fé.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>4. Planos, cobrança e cancelamento</h2>
            <p>
              A assinatura é cobrada conforme o preço vigente na página de
              contratação (preços de marketing e split de afiliados permanecem
              os publicados no site). Atrasos podem interromper o acesso à loja
              ou ao painel. O cancelamento encerra a renovação futura; valores
              já pagos referentes ao ciclo em curso não são restituíveis, salvo
              obrigação legal ou falha imputável ao MYN.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>
              5. Uso permitido e responsabilidades do lojista
            </h2>
            <p>
              Você é o único responsável pelo conteúdo da loja/site, preços,
              estoque, entregas, atendimento ao consumidor final, qualidade dos
              produtos/serviços, estornos, chargebacks e cumprimento de
              obrigações fiscais, sanitárias, tributárias e consumeristas. O MYN
              não intermedia a venda dos produtos físicos/serviços do lojista
              perante o cliente final e{" "}
              <strong className="font-semibold text-zinc-900">
                não responde por produtos, entregas, tributos ou estornos das
                lojas independentes
              </strong>
              , salvo quando expressamente indicado por uma integração
              específica ou por dolo/culpa grave da plataforma.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>
              6. Atividades e conteúdos proibidos
            </h2>
            <p>
              É expressamente vedado utilizar o MYN, seus pagamentos ou
              afiliados para:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Comercializar ou promover{" "}
                <strong className="font-semibold text-zinc-900">
                  bens ou serviços ilícitos
                </strong>
                , contrabando, produtos falsificados, armas sem autorização,
                drogas, conteúdo sexual envolvendo menores ou qualquer atividade
                criminosa;
              </li>
              <li>
                Operar{" "}
                <strong className="font-semibold text-zinc-900">
                  jogos de azar, apostas, cassinos, rifas irregulares ou
                  equivalentes
                </strong>
                , inclusive quando disfarçados de “entretenimento”;
              </li>
              <li>
                Atividades{" "}
                <strong className="font-semibold text-zinc-900">
                  restritas ou vedadas pelo Banco Central do Brasil
                </strong>
                , por instituições de pagamento (incluindo Asaas) ou por normas
                de prevenção à lavagem de dinheiro e financiamento ao terrorismo
                — por exemplo, esquemas de pirâmide, “investimento garantido”
                sem registro, câmbio irregular, crowdfunding não autorizado e
                práticas de “mule accounts”;
              </li>
              <li>
                Engenharia social, phishing, spam, malware, violação de
                propriedade intelectual de terceiros ou coleta ilícita de dados.
              </li>
            </ul>
            <p>
              Violação desta cláusula autoriza suspensão imediata, denúncia às
              autoridades e retenção de valores quando exigido por parceiros de
              pagamento ou pela lei.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>7. Pagamentos e Asaas</h2>
            <p>
              Cobranças e splits podem ser processados por provedores como
              Asaas. Você autoriza o compartilhamento mínimo de dados cadastrais
              e fiscais necessários ao KYC, à emissão de cobranças e à
              prevenção de fraude. Regras do provedor (incluindo recusa de
              contas de alto risco) integram estes Termos naquilo que se aplicar
              ao seu uso.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>8. Propriedade intelectual</h2>
            <p>
              Marca M Y N, software, templates e materiais da plataforma
              pertencem ao MYN ou a licenciadores. O conteúdo que você
              envia permanece seu; você concede licença limitada para
              hospedá-lo, exibi-lo e processá-lo na prestação do serviço.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>9. Privacidade e LGPD</h2>
            <p>
              O tratamento de dados pessoais segue a{" "}
              <Link
                href="/privacidade"
                className="font-medium text-zinc-900 underline underline-offset-2"
              >
                Política de Privacidade
              </Link>{" "}
              e a Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018). O
              encarregado de dados / canal oficial de privacidade é{" "}
              <a
                href="mailto:mynewstore.an@gmail.com"
                className="font-medium text-zinc-900 underline underline-offset-2"
              >
                mynewstore.an@gmail.com
              </a>
              .
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>10. Limitação de responsabilidade</h2>
            <p>
              Na máxima extensão permitida pela lei brasileira, O MYN não
              responde por lucros cessantes, perda de chance, indisponibilidade
              de terceiros (DNS, gateways, mapas, IA) ou danos indiretos. Em
              qualquer caso, a responsabilidade agregada fica limitada ao valor
              pago por você ao MYN nos 3 (três) meses anteriores ao evento,
              ressalvados casos de dolo ou culpa grave.
            </p>
          </section>

          <section className="space-y-3 text-[15px] leading-relaxed text-zinc-700">
            <h2 className={vt.sectionTitle}>11. Alterações e foro</h2>
            <p>
              Podemos atualizar estes Termos publicando a nova versão nesta
              página. O uso continuado após a data de atualização constitui
              aceite, quando a lei permitir. Fica eleito o foro da comarca de
              Bauru/SP, com renúncia a qualquer outro, por mais privilegiado que
              seja, salvo competência legal imperativa do consumidor.
            </p>
          </section>

          <p className="text-[13px] text-zinc-500">
            Suporte oficial:{" "}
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
            .{" "}
            <Link
              href="/privacidade"
              className="font-medium text-zinc-700 underline underline-offset-2"
            >
              Ver Política de Privacidade
            </Link>
            .
          </p>
        </article>
      </main>
    </VitrinePageShell>
  );
}
