import { TriangleAlertIcon } from "lucide-react";
import { t } from "@/shared/config/index.js";
import { Button, type SourceHealthReason } from "@/shared/ui/index.js";

export interface SourceWarning {
  key: string;
  name: string;
  reason: SourceHealthReason | null;
  onReconnect: () => void;
}

export function SourceWarnings({ items }: { items: readonly SourceWarning[] }) {
  if (items.length === 0) return null;
  return (
    <ul role="alert" aria-label={t("source.warning")} className="grid gap-1">
      {items.map((item) => (
        <li key={item.key} className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          <TriangleAlertIcon aria-hidden className="size-4 shrink-0 text-destructive" />
          <span className="font-medium">{item.name}</span>
          <span className="text-muted-foreground">{item.reason ? t(`source.reason.${item.reason}`) : t("source.warning")}</span>
          <Button size="sm" variant="outline" className="ml-auto" onClick={item.onReconnect}>{t("source.reconnect")}</Button>
        </li>
      ))}
    </ul>
  );
}
