"use client";

import { CriativosOficiaisStudio } from "@/components/saas/CriativosOficiaisStudio";

type Props = {
  referralLink?: string;
};

export function KitCriativosParceiros({ referralLink = "" }: Props) {
  return (
    <section className="space-y-10">
      <CriativosOficiaisStudio referralLink={referralLink} />
    </section>
  );
}
