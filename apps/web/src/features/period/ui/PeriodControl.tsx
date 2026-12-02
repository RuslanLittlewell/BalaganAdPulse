import { useEffect, useState } from "react";
import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import { enUS, ru } from "react-day-picker/locale";
import { Button, Calendar, Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/index.js";
import { getLocale, t } from "@/shared/config/index.js";
import { cn, todayIso } from "@/shared/lib/index.js";
import {
  PRESET_GROUPS, compareRange, formatCompare, formatRange, presetOf, presetRange, type Preset,
} from "../model/period.js";
import { usePeriod } from "../model/usePeriod.js";

interface Draft {
  from: string;
  to: string | null;
}

const toDate = (iso: string) => {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year!, month! - 1, day);
};

const toIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const monthBefore = (iso: string) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 2, 1);

export function PeriodControl({ timezone }: { timezone?: string | null }) {
  const { range, setRange } = usePeriod();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>({ from: range.from, to: range.to });
  const [month, setMonth] = useState(() => monthBefore(range.to));
  const today = todayIso();
  const compared = compareRange(range);

  useEffect(() => {
    if (!open) return;
    setDraft({ from: range.from, to: range.to });
    setMonth(monthBefore(range.to));
  }, [open, range.from, range.to]);

  const complete = { from: draft.from, to: draft.to ?? draft.from };
  const activePreset = draft.to ? presetOf(complete) : null;

  const choosePreset = (preset: Preset) => {
    const next = presetRange(preset);
    setDraft({ from: next.from, to: next.to });
    setMonth(monthBefore(next.to));
  };

  const chooseDay = (date: Date) => {
    const day = toIso(date);
    if (day > today) return;
    setDraft((current) => {
      if (current.to !== null) return { from: day, to: null };
      return day < current.from ? { from: day, to: current.from } : { from: current.from, to: day };
    });
  };

  const apply = () => {
    setRange(complete, presetOf(complete));
    setOpen(false);
  };

  return (
    <div role="group" aria-label={t("period.label")} className="flex flex-wrap items-center gap-4">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" aria-expanded={open} aria-label={`${t("period.label")}: ${formatRange(range)}`} className="h-9 gap-2 rounded-md border-border bg-transparent px-3 text-sm font-normal shadow-none hover:border-primary/40 hover:bg-transparent dark:border-border dark:bg-transparent dark:hover:bg-transparent">
            <CalendarIcon aria-hidden className="size-4" />
            <span className="tabular-nums">{formatRange(range)}</span>
            <ChevronDownIcon aria-hidden className="size-4 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto max-w-[calc(100vw-1rem)] gap-0 overflow-hidden p-0" aria-label={t("period.label")}>
          <div className="flex flex-col md:flex-row">
            <div role="group" aria-label={t("period.presets")} className="flex shrink-0 flex-col gap-1 border-b border-border p-2 md:w-52 md:border-b-0 md:border-r">
              {PRESET_GROUPS.map((group, index) => (
                <div key={index} className={cn("flex flex-col gap-1", index > 0 && "mt-1 border-t border-border pt-2")}>
                  {group.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-pressed={activePreset === preset}
                      className={cn("justify-start", activePreset === preset && "bg-accent font-medium")}
                      onClick={() => choosePreset(preset)}
                    >
                      {t(`period.preset.${preset}`)}
                    </Button>
                  ))}
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 p-2" aria-label={t("period.calendar")}>
              <Calendar
                mode="range"
                numberOfMonths={2}
                weekStartsOn={1}
                locale={getLocale() === "en" ? enUS : ru}
                month={month}
                onMonthChange={setMonth}
                endMonth={toDate(today)}
                disabled={{ after: toDate(today) }}
                selected={{ from: toDate(complete.from), to: toDate(complete.to) }}
                onSelect={() => undefined}
                onDayClick={chooseDay}
                showOutsideDays={false}
              />
              <div className="flex items-center gap-2 border-t border-border px-2 pt-2 text-sm">
                <span className="size-2.5 rounded-sm bg-primary" aria-hidden />
                <span className="text-muted-foreground">{t("period.label")}</span>
                <output className="rounded-md border border-border px-2 py-1 tabular-nums">{formatRange(complete)}</output>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
            <p className="mr-auto text-xs text-muted-foreground">
              {activePreset === "today" ? t("period.todayHint") : timezone !== undefined ? `${t("period.timezone")}${timezone ? `: ${timezone}` : ""}` : ""}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>{t("period.cancel")}</Button>
            <Button type="button" size="sm" onClick={apply}>{t("period.apply")}</Button>
          </div>
        </PopoverContent>
      </Popover>
      {compared ? (
        <span className="text-sm text-muted-foreground tabular-nums">
          {t("period.compare")} {formatCompare(compared)}
        </span>
      ) : null}
    </div>
  );
}
