import { shiftDays, todayIso } from "@/shared/lib/index.js";
import type { DateRange } from "@/entities/campaign/index.js";

export const PRESET_GROUPS = [
  ["today", "yesterday", "7d", "30d", "3m"],
  ["week", "prevWeek", "month", "prevMonth"],
] as const;

export const PRESETS = [...PRESET_GROUPS[0], ...PRESET_GROUPS[1]] as const;

export type Preset = (typeof PRESETS)[number];

export const SHORTCUTS = ["yesterday", "7d", "month", "prevMonth"] as const;

export type Shortcut = (typeof SHORTCUTS)[number];

export const DEFAULT_PRESET: Preset = "7d";

const firstOfMonth = (iso: string) => `${iso.slice(0, 7)}-01`;

const lastOfMonth = (iso: string) => {
  const next = new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 1));
  next.setUTCDate(0);
  return next.toISOString().slice(0, 10);
};

const mondayOf = (iso: string) => {
  const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return shiftDays(iso, -((weekday + 6) % 7));
};

const monthsBack = (iso: string, months: number) => {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7)) - 1 - months;
  const target = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7);
  const day = Math.min(Number(iso.slice(8, 10)), Number(lastOfMonth(`${target}-01`).slice(8, 10)));
  return `${target}-${String(day).padStart(2, "0")}`;
};

export function presetRange(preset: Preset, today = todayIso()): DateRange {
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const yesterday = shiftDays(today, -1);
      return { from: yesterday, to: yesterday };
    }
    case "7d":
      return { from: shiftDays(today, -6), to: today };
    case "30d":
      return { from: shiftDays(today, -29), to: today };
    case "3m":
      return { from: shiftDays(monthsBack(today, 3), 1), to: today };
    case "week":
      return { from: mondayOf(today), to: today };
    case "prevWeek": {
      const monday = shiftDays(mondayOf(today), -7);
      return { from: monday, to: shiftDays(monday, 6) };
    }
    case "month":
      return { from: firstOfMonth(today), to: today };
    case "prevMonth": {
      const lastDay = shiftDays(firstOfMonth(today), -1);
      return { from: firstOfMonth(lastDay), to: lastDay };
    }
  }
}

export function shortcutRange(shortcut: Shortcut, today = todayIso()): DateRange {
  return presetRange(shortcut, today);
}

export function defaultRange(today = todayIso()): DateRange {
  return presetRange(DEFAULT_PRESET, today);
}

export function presetOf(range: DateRange, today = todayIso()): Preset | null {
  return PRESETS.find((preset) => {
    const candidate = presetRange(preset, today);
    return candidate.from === range.from && candidate.to === range.to;
  }) ?? null;
}

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

export function compareRange(range: DateRange, today = todayIso()): DateRange | null {
  const preset = presetOf(range, today);
  switch (preset) {
    case "today":
      return null;
    case "yesterday":
    case "week":
    case "prevWeek":
      return { from: shiftDays(range.from, -7), to: shiftDays(range.to, -7) };
    case "month": {
      const from = monthsBack(range.from, 1);
      const to = monthsBack(range.to, 1);
      return { from, to: to < from ? lastOfMonth(from) : to };
    }
    case "prevMonth": {
      const lastDay = shiftDays(range.from, -1);
      return { from: firstOfMonth(lastDay), to: lastDay };
    }
    default: {
      const length = daysBetween(range.from, range.to);
      const to = shiftDays(range.from, -1);
      return { from: shiftDays(to, -(length - 1)), to };
    }
  }
}

const dayMonth = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
const full = (iso: string) => `${dayMonth(iso)}.${iso.slice(0, 4)}`;

export function formatRange(range: DateRange): string {
  if (range.from === range.to) return full(range.to);
  const start = range.from.slice(0, 4) === range.to.slice(0, 4) ? dayMonth(range.from) : full(range.from);
  return `${start} – ${full(range.to)}`;
}

export function formatCompare(range: DateRange): string {
  return range.from === range.to ? dayMonth(range.to) : `${dayMonth(range.from)} – ${dayMonth(range.to)}`;
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isDateRange(range: DateRange): boolean {
  return isIsoDate(range.from) && isIsoDate(range.to) && range.from <= range.to;
}

export type RememberedPeriod = { preset: Preset } | { from: string; to: string };

const memoryKey = (userId: string) => `adpulse.period.${userId}`;

export function rememberPeriod(userId: string, value: RememberedPeriod): void {
  try {
    localStorage.setItem(memoryKey(userId), JSON.stringify(value));
  } catch {
    return;
  }
}

export function rememberedRange(userId: string, today = todayIso()): DateRange | null {
  try {
    const raw = localStorage.getItem(memoryKey(userId));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<{ preset: string; from: string; to: string }>;
    if (value.preset && (PRESETS as readonly string[]).includes(value.preset)) return presetRange(value.preset as Preset, today);
    if (typeof value.from === "string" && typeof value.to === "string" && isDateRange({ from: value.from, to: value.to })) {
      return { from: value.from, to: value.to };
    }
    return null;
  } catch {
    return null;
  }
}
