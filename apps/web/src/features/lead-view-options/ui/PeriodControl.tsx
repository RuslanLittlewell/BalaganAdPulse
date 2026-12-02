import { PeriodPicker } from "@/features/period/index.js";
import { t } from "@/shared/config/index.js";
import type { Filter, ViewState } from "../model/viewState.js";

export interface PeriodControlProps {
  view: Pick<ViewState, "filters">;
  onChange: (filters: Filter[]) => void;
}

const isPeriod = (filter: Filter) => filter.field === "arrival" && filter.operator === "between";

let sequence = 0;

export function PeriodControl({ view, onChange }: PeriodControlProps) {
  const current = view.filters.find(isPeriod);
  const [from = "", to = ""] = Array.isArray(current?.value) ? current.value : [];
  const range = current && from !== "" && to !== "" ? { from, to } : null;

  function apply(next: { from: string; to: string } | null) {
    const others = view.filters.filter((filter) => !isPeriod(filter));
    if (next === null) {
      onChange(others);
      return;
    }
    const value: [string, string] = [next.from, next.to];
    const period: Filter = current
      ? { ...current, value }
      : { id: `filter-period-${Date.now().toString(36)}-${++sequence}`, field: "arrival", operator: "between", value };
    onChange(current ? view.filters.map((filter) => (filter === current ? period : filter)) : [...others, period]);
  }

  return (
    <div role="group" aria-label={t("crm.view.period")}>
      <PeriodPicker allowAll label={t("crm.view.period")} range={range} onApply={(next) => apply(next)} />
    </div>
  );
}
