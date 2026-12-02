import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import type { DateRange } from "@/entities/campaign/index.js";
import { useAuth } from "@/features/auth/index.js";
import { defaultRange, isDateRange, presetOf, rememberPeriod, rememberedRange, type Preset } from "./period.js";

export function usePeriod() {
  const { user } = useAuth();
  const userId = user?.id;
  const [params, setParams] = useSearchParams();
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";

  const setRange = useCallback((next: DateRange, preset?: Preset | null) => {
    if (!isDateRange(next)) return;
    if (userId) rememberPeriod(userId, preset ? { preset } : { from: next.from, to: next.to });
    setParams((previous) => {
      const updated = new URLSearchParams(previous);
      updated.delete("period");
      updated.set("from", next.from);
      updated.set("to", next.to);
      return updated;
    }, { replace: true });
  }, [setParams, userId]);

  const range = useMemo(() => {
    const requested = { from, to };
    if (isDateRange(requested)) return requested;
    return (userId ? rememberedRange(userId) : null) ?? defaultRange();
  }, [from, to, userId]);

  const preset = useMemo(() => presetOf(range), [range]);

  return { range, preset, setRange };
}
