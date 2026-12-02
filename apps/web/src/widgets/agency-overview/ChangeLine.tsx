import { t } from "@/shared/config/index.js";
import { cn } from "@/shared/lib/index.js";
import type { CardChange } from "./cardChange.js";

const TONE = {
  better: "text-emerald-500",
  worse: "text-red-400",
  neutral: "text-muted-foreground",
} as const;

export function ChangeLine({ change, was }: { change: CardChange | null; was: string }) {
  if (!change) return null;
  return (
    <span title={change.lowData ? t("summary.lowData") : undefined} className="inline-flex flex-wrap gap-x-1">
      <span className={cn("font-medium tabular-nums", TONE[change.tone], change.lowData && "opacity-60")}>
        {change.up ? "↑" : "↓"}{change.percent}%
      </span>
      <span className="tabular-nums">{t("summary.was")} {was}</span>
    </span>
  );
}
