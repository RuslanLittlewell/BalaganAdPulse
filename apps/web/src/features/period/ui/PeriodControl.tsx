import { t } from "@/shared/config/index.js";
import { compareRange, formatCompare } from "../model/period.js";
import { usePeriod } from "../model/usePeriod.js";
import { PeriodPicker } from "./PeriodPicker.js";

export function PeriodControl({ timezone }: { timezone?: string | null }) {
  const { range, setRange } = usePeriod();
  const compared = compareRange(range);

  return (
    <div role="group" aria-label={t("period.label")} className="flex flex-wrap items-center gap-4">
      <PeriodPicker
        label={t("period.label")}
        range={range}
        timezone={timezone}
        onApply={(next, preset) => { if (next) setRange(next, preset); }}
      />
      {compared ? (
        <span className="text-sm text-muted-foreground tabular-nums">
          {t("period.compare")} {formatCompare(compared)}
        </span>
      ) : null}
    </div>
  );
}
