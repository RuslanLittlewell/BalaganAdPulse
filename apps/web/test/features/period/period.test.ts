import {
  PRESETS, compareRange, defaultRange, formatCompare, formatRange, isDateRange, isIsoDate, presetOf, presetRange,
  rememberPeriod, rememberedRange,
} from "@/features/period/index.js";

const TODAY = "2026-11-27";

describe("period presets", () => {
  it("lists nine presets in two groups", () => {
    expect(PRESETS).toEqual(["today", "yesterday", "7d", "30d", "3m", "week", "prevWeek", "month", "prevMonth"]);
  });

  it("defaults to the last seven days including today", () => {
    expect(defaultRange(TODAY)).toEqual({ from: "2026-11-21", to: "2026-11-27" });
  });

  it.each([
    ["today", "2026-11-27", "2026-11-27"],
    ["yesterday", "2026-11-26", "2026-11-26"],
    ["7d", "2026-11-21", "2026-11-27"],
    ["30d", "2026-10-29", "2026-11-27"],
    ["3m", "2026-08-28", "2026-11-27"],
    ["week", "2026-11-23", "2026-11-27"],
    ["prevWeek", "2026-11-16", "2026-11-22"],
    ["month", "2026-11-01", "2026-11-27"],
    ["prevMonth", "2026-10-01", "2026-10-31"],
  ] as const)("covers %s", (preset, from, to) => {
    expect(presetRange(preset, TODAY)).toEqual({ from, to });
  });

  it("starts weeks on Monday, also when today is a Monday or a Sunday", () => {
    expect(presetRange("week", "2026-11-23")).toEqual({ from: "2026-11-23", to: "2026-11-23" });
    expect(presetRange("week", "2026-11-29")).toEqual({ from: "2026-11-23", to: "2026-11-29" });
  });

  it("ends three months back on the last day of a shorter month", () => {
    expect(presetRange("3m", "2026-05-31")).toEqual({ from: "2026-03-01", to: "2026-05-31" });
    expect(presetRange("3m", "2026-01-15")).toEqual({ from: "2025-10-16", to: "2026-01-15" });
  });

  it("recognises the preset a range equals", () => {
    expect(presetOf({ from: "2026-11-21", to: "2026-11-27" }, TODAY)).toBe("7d");
    expect(presetOf({ from: "2026-11-14", to: "2026-11-20" }, TODAY)).toBeNull();
  });
});

describe("the compared period", () => {
  const compare = (preset: Parameters<typeof presetRange>[0]) => compareRange(presetRange(preset, TODAY), TODAY);

  it("is the same day a week earlier for yesterday", () => {
    expect(compare("yesterday")).toEqual({ from: "2026-11-19", to: "2026-11-19" });
  });

  it("is the segment of the same length just before for 7, 30 days and 3 months", () => {
    expect(compare("7d")).toEqual({ from: "2026-11-14", to: "2026-11-20" });
    expect(compare("30d")).toEqual({ from: "2026-09-29", to: "2026-10-28" });
    expect(compare("3m")).toEqual({ from: "2026-05-28", to: "2026-08-27" });
  });

  it("is the same days of the previous week for this week and the week before for last week", () => {
    expect(compare("week")).toEqual({ from: "2026-11-16", to: "2026-11-20" });
    expect(compare("prevWeek")).toEqual({ from: "2026-11-09", to: "2026-11-15" });
  });

  it("is the same days of the previous month for this month and the month before for last month", () => {
    expect(compare("month")).toEqual({ from: "2026-10-01", to: "2026-10-27" });
    expect(compare("prevMonth")).toEqual({ from: "2026-09-01", to: "2026-09-30" });
  });

  it("clips this month's days to a shorter previous month", () => {
    expect(compareRange({ from: "2026-03-01", to: "2026-03-29" }, "2026-03-29")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
  });

  it("is the segment of the same length before a range chosen by hand", () => {
    expect(compareRange({ from: "2026-11-10", to: "2026-11-12" }, TODAY)).toEqual({ from: "2026-11-07", to: "2026-11-09" });
  });

  it("is absent for today", () => {
    expect(compare("today")).toBeNull();
  });
});

describe("period labels", () => {
  it("shows a week with the year of its last day", () => {
    expect(formatRange({ from: "2026-11-21", to: "2026-11-27" })).toBe("21.11 – 27.11.2026");
  });

  it("shows one day alone and both years across a year end", () => {
    expect(formatRange({ from: "2026-11-26", to: "2026-11-26" })).toBe("26.11.2026");
    expect(formatRange({ from: "2025-12-28", to: "2026-01-03" })).toBe("28.12.2025 – 03.01.2026");
  });

  it("names the compared period without a year", () => {
    expect(formatCompare({ from: "2026-11-14", to: "2026-11-20" })).toBe("14.11 – 20.11");
  });
});

describe("custom date range", () => {
  it("accepts real ISO calendar dates only", () => {
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("17.08.2026")).toBe(false);
  });

  it("requires the start to be no later than the end", () => {
    expect(isDateRange({ from: "2026-08-17", to: "2026-08-17" })).toBe(true);
    expect(isDateRange({ from: "2026-08-18", to: "2026-08-17" })).toBe(false);
  });
});

describe("the remembered period", () => {
  afterEach(() => localStorage.clear());

  it("keeps a preset as the preset so that it moves with the calendar", () => {
    rememberPeriod("user-1", { preset: "7d" });
    expect(rememberedRange("user-1", "2026-11-27")).toEqual({ from: "2026-11-21", to: "2026-11-27" });
    expect(rememberedRange("user-1", "2026-12-05")).toEqual({ from: "2026-11-29", to: "2026-12-05" });
  });

  it("keeps days chosen by hand as they were", () => {
    rememberPeriod("user-1", { from: "2026-11-14", to: "2026-11-20" });
    expect(rememberedRange("user-1", TODAY)).toEqual({ from: "2026-11-14", to: "2026-11-20" });
  });

  it("is kept apart for each user and ignores damaged values", () => {
    rememberPeriod("user-1", { preset: "month" });
    expect(rememberedRange("user-2", TODAY)).toBeNull();
    localStorage.setItem("adpulse.period.user-3", "{broken");
    expect(rememberedRange("user-3", TODAY)).toBeNull();
  });
});
