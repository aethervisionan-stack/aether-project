import dynamic from "next/dynamic";
import { normalizeIqPayLocale } from "@/lib/iq-payment/pricing";
import {
  IqLocaleLoading,
  IqLocaleProvider,
  type IqLocale,
} from "@/src/lib/iqLocale";

function localeFromParam(lang: string | string[] | undefined): IqLocale {
  return normalizeIqPayLocale(Array.isArray(lang) ? lang[0] : lang) ?? "en";
}

/** TestLineQi (`testlineqi`) — IQ assessment at `/teste-qi`. Do not break payment/IA/logo. */

const IqTestApp = dynamic(
  () =>
    import("@/src/components/IqTestApp").then((m) => ({
      default: m.IqTestApp,
    })),
  {
    loading: () => <IqLocaleLoading />,
  },
);

export default async function TesteQiPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const params = await searchParams;
  return (
    <IqLocaleProvider initialLocale={localeFromParam(params.lang)}>
      <IqTestApp />
    </IqLocaleProvider>
  );
}
