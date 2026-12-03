import dynamic from "next/dynamic";
import { IqLocaleProvider } from "@/src/lib/iqLocale";

/** TestLineQi (`testlineqi`) — IQ assessment at `/teste-qi`. Do not break payment/IA/logo. */

const IqTestApp = dynamic(
  () =>
    import("@/src/components/IqTestApp").then((m) => ({
      default: m.IqTestApp,
    })),
  {
    loading: () => (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-zinc-400">
        Loading…
      </div>
    ),
  },
);

export default function TesteQiPage() {
  return (
    <IqLocaleProvider>
      <IqTestApp />
    </IqLocaleProvider>
  );
}
