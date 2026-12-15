import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ExclusaoDadosClient } from "@/components/conta/ExclusaoDadosClient";
import { VitrinePageShell } from "@/components/saas/VitrineShell";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#09090B",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export const metadata: Metadata = {
  title: "Exclusão de Conta, Loja e Dados — MYN",
  description:
    "Peça a exclusão da sua conta, da sua loja e dos seus dados pessoais na MYN. A verificação é feita com o login Google do titular, em conformidade com a Meta e a LGPD.",
  alternates: { canonical: "/exclusao-de-dados" },
};

export default function ExclusaoDeDadosPage() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-vt-sans)]`}
      active="criar"
      headerTone="blackGlass"
      headerVariant="landing"
      footerTone="dark"
      pageTone="dark"
    >
      <main className="mx-auto w-full min-w-0 max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <p className="text-[12px] font-medium tracking-wide text-[#10B981]">
          Meta · LGPD
        </p>
        <h1 className="mt-2 text-[1.7rem] font-semibold leading-tight tracking-tight text-white sm:text-4xl">
          Exclusão de conta, loja e dados
        </h1>
        <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-white/70 sm:text-[15px]">
          <p>
            Esta página é o canal oficial para o titular apagar a conta MYN, a vitrine e os dados pessoais ligados a ela.
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Entre com o mesmo Google que criou a loja. Assim confirmamos que a conta é sua.</li>
            <li>Veja o e-mail e as lojas que serão apagadas.</li>
            <li>
              Se quiser, fale com o fundador no WhatsApp antes. A exclusão só acontece depois que você digita EXCLUIR.
            </li>
          </ol>
          <p>
            A exclusão remove a loja, o cardápio, os pedidos, a conexão do WhatsApp IA, o perfil de parceiro e o login. O pedido é imediato e permanente.
          </p>
        </div>
        <div className="mt-8">
          <ExclusaoDadosClient />
        </div>
      </main>
    </VitrinePageShell>
  );
}
