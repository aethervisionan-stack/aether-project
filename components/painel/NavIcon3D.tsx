"use client";

import type { LucideIcon } from "lucide-react";
import { Icon3D } from "@/components/ui/Icon3D";

export function NavIcon3D({
  icon,
  active = false,
}: {
  icon: LucideIcon;
  active?: boolean;
}) {
  return <Icon3D icon={icon} active={active} size="md" />;
}
