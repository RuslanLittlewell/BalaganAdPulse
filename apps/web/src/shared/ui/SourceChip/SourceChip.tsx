import { CheckIcon, RefreshCwIcon } from "lucide-react";
import { t } from "@/shared/config/index.js";
import { cn, formatDateTime } from "@/shared/lib/index.js";
import { Button } from "../Button/Button.js";
import { ProviderLogo, type IntegrationProvider } from "../ProviderLogo/ProviderLogo.js";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover.js";

export type SourceHealthState = "GREEN" | "YELLOW" | "RED";
export type SourceHealthReason = "TOKEN" | "ACCESS" | "ERROR" | "STALE" | "LEADS_STALE" | "NO_LEADS";
export interface SourceHealthView {
  state: SourceHealthState;
  reason: SourceHealthReason | null;
}

export interface SourceChipProps {
  provider: IntegrationProvider;
  name: string;
  detail?: string;
  health: SourceHealthView;
  lastSuccessAt: string | null;
  leadsAt?: string | null;
  extraAtLabel?: string;
  extraAt?: string | null;
  updating: boolean;
  message?: string | null;
  onRefresh: () => void;
  refreshDisabled?: boolean;
  apiLabel: string;
  onApi: () => void;
  onReconnect: () => void;
}

const DOT: Record<SourceHealthState, string> = {
  GREEN: "bg-emerald-500",
  YELLOW: "bg-amber-400",
  RED: "bg-red-500",
};

export function chipTime(iso: string | null, now: Date = new Date()): string | null {
  if (!iso) return null;
  const at = new Date(iso);
  const sameDay = at.toDateString() === now.toDateString();
  return sameDay
    ? at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
    : at.toLocaleDateString([], { day: "2-digit", month: "2-digit" });
}

export function reasonText(reason: SourceHealthReason | null): string | null {
  return reason ? t(`source.reason.${reason}`) : null;
}

export function SourceChip({
  provider, name, detail, health, lastSuccessAt, leadsAt, extraAtLabel, extraAt, updating, message,
  onRefresh, refreshDisabled = false, apiLabel, onApi, onReconnect,
}: SourceChipProps) {
  const time = chipTime(lastSuccessAt);
  const why = reasonText(health.reason);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${name}: ${t(`source.status.${health.state}`)}`}
          data-health={health.state}
          className="flex h-9 items-center gap-2 rounded-md border border-border glass-card px-3 text-sm font-medium outline-none hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ProviderLogo provider={provider} className="size-4 shrink-0" />
          <span className="truncate">{name}</span>
          <span aria-hidden className={cn("size-2 shrink-0 rounded-full", DOT[health.state])} />
          {time ? <span className="text-xs tabular-nums text-muted-foreground">{time}</span> : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-72 gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ProviderLogo provider={provider} className="size-4 shrink-0" />
          {name}
        </h3>
        {detail ? <p className="truncate text-xs text-foreground">{detail}</p> : null}
        {lastSuccessAt ? <p className="text-xs text-muted-foreground">{t("meta.lastSuccess")} {formatDateTime(lastSuccessAt)}</p> : null}
        {leadsAt ? <p className="text-xs text-muted-foreground">{t("meta.leads.lastSuccess")} {formatDateTime(leadsAt)}</p> : null}
        {extraAt && extraAtLabel ? <p className="text-xs text-muted-foreground">{extraAtLabel} {formatDateTime(extraAt)}</p> : null}
        {why ? (
          <p role={health.state === "RED" ? "alert" : "status"} className={cn("text-xs", health.state === "RED" ? "text-destructive" : "text-amber-500")}>
            {why}
          </p>
        ) : null}
        {message ? <p role="alert" className="text-xs text-destructive">{message}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={refreshDisabled || updating} aria-busy={updating} onClick={onRefresh}>
            <RefreshCwIcon className={updating ? "animate-spin" : undefined} />
            {t("meta.refresh")}
          </Button>
          <Button variant="outline" size="sm" onClick={onApi}>
            <CheckIcon className={health.state === "RED" ? "text-destructive" : "text-emerald-500"} />
            {apiLabel}
          </Button>
          {health.state === "RED" ? (
            <Button size="sm" onClick={onReconnect}>{t("source.reconnect")}</Button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
