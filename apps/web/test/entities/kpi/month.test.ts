import { describe, expect, it } from "vitest";
import {
  hasMonthlyGoal, kpiZone, matchingKpi, monthlyGoal, pastKpiMonth, previousMonthRange,
} from "@/entities/kpi/index.js";

describe("kpiZone", () => {
  it.each([
    [95, "met"], [90, "met"], [89.9, "behind"], [70, "behind"], [69, "danger"], [0, "danger"],
  ] as const)("puts %s%% in the %s zone", (percent, zone) => {
    expect(kpiZone(percent)).toBe(zone);
  });

  it("has no zone without a percentage", () => {
    expect(kpiZone(null)).toBeNull();
  });
});

describe("pastKpiMonth", () => {
  const today = new Date(2026, 11, 3);

  it("names the month of a period that ends before this month", () => {
    expect(pastKpiMonth({ to: "2026-11-30" }, today)).toBe("2026-11");
  });

  it("leaves a period that ends this month to the current list", () => {
    expect(pastKpiMonth({ to: "2026-12-03" }, today)).toBeUndefined();
  });
});

describe("previousMonthRange", () => {
  it("covers the whole month before the one the period ends in", () => {
    expect(previousMonthRange({ to: "2026-12-03" })).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });

  it("crosses into the previous year", () => {
    expect(previousMonthRange({ to: "2027-01-15" })).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });
});

describe("monthlyGoal", () => {
  it("is the target of a month for a period inside one month", () => {
    expect(monthlyGoal({ metric: "CONVERSIONS", target: "165" }, { from: "2026-12-01", to: "2026-12-07" })).toBe(165);
  });

  it("counts every month the period touches", () => {
    expect(monthlyGoal({ metric: "CONVERSIONS", target: "100" }, { from: "2026-11-25", to: "2026-12-03" })).toBe(200);
  });

  it("applies to a KPI set by hand", () => {
    expect(hasMonthlyGoal({ metric: "MANUAL", name: "Продажи", value: "30", target: "50" })).toBe(true);
  });

  it("is absent for a ratio", () => {
    expect(monthlyGoal({ metric: "CPA", target: "20" }, { from: "2026-12-01", to: "2026-12-07" })).toBeNull();
  });
});

describe("matchingKpi", () => {
  const meta = { channel: "META" as const, accountId: "act_1" };

  it("finds the KPI with the same metric, result type and account", () => {
    const among = [
      { metric: "CONVERSIONS", target: "150", account: null },
      { metric: "CONVERSIONS", target: "90", account: meta },
    ];
    expect(matchingKpi({ metric: "CONVERSIONS", target: "165", account: meta }, among)?.target).toBe("90");
  });

  it("tells result types apart", () => {
    const among = [{ metric: "RESULTS", target: "300", resultType: "MESSAGES" }];
    expect(matchingKpi({ metric: "RESULTS", target: "300", resultType: "LEADS" }, among)).toBeUndefined();
  });

  it("matches a KPI set by hand by its name", () => {
    const among = [{ metric: "MANUAL", target: "50", name: "Продажи", value: "30" }];
    expect(matchingKpi({ metric: "MANUAL", target: "60", name: "Продажи", value: "10" }, among)?.target).toBe("50");
    expect(matchingKpi({ metric: "MANUAL", target: "60", name: "Звонки", value: "10" }, among)).toBeUndefined();
  });
});
