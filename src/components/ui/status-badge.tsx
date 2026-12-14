import type { ReactNode } from "react";

import { Badge } from "@/src/components/ui/badge";
import { type Status, statusLabels } from "@/src/constants/enums";

interface StatusBadgeProps {
  status: Status;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <Badge variant={status === "ativo" ? "default" : "secondary"}>
      {statusLabels[status]}
    </Badge>
  );
}

const toneClasses = {
  yellow: "border-yellow-100 bg-yellow-100 text-yellow-900 dark:border-yellow-100 dark:bg-yellow-100 dark:text-yellow-900",
  red: "border-red-100 bg-red-100 text-red-900 dark:border-red-100 dark:bg-red-100 dark:text-red-900",
  green: "border-green-100 bg-green-100 text-green-900 dark:border-green-100 dark:bg-green-100 dark:text-green-900",
  neutral: "border-border bg-muted text-muted-foreground dark:border-border dark:bg-muted dark:text-muted-foreground",
};

export type StatusBadgeTone = keyof typeof toneClasses;

interface ToneStatusBadgeProps {
  tone: StatusBadgeTone;
  children: ReactNode;
}

export function ToneStatusBadge({ tone, children }: ToneStatusBadgeProps) {
  return (
    <Badge variant="outline" className={toneClasses[tone]}>
      {tone !== "neutral" && (
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      )}
      {children}
    </Badge>
  );
}
