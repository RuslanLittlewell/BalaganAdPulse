import { act, renderHook } from "@testing-library/react";
import { useMutation } from "@tanstack/react-query";
import { remainingSteps } from "@/features/onboarding/model/firstSteps.js";
import { hookWrapper } from "@test/shared/index.js";
import {
  onboardingApi, onboardingKey, useHideFirstSteps, useOnboarding, useOnboardingFreshness, useSkipStep, type Onboarding,
} from "@/features/onboarding/api.js";

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

const state = (change: Partial<Onboarding> = {}): Onboarding => ({
  welcomed: true, hidden: false, firstProjectId: "p1", steps: [{ key: "client", done: false, skipped: false }], ...change,
});

it.each([
  { hidden: true },
  { steps: [{ key: "client" as const, done: true, skipped: false }] },
  { steps: [] },
])("stops polling terminal onboarding: %j", async (change) => {
  vi.useFakeTimers();
  const wrapper = hookWrapper();
  wrapper.client.setQueryData(onboardingKey, state(change));
  const get = vi.spyOn(onboardingApi, "get");
  const view = renderHook(() => useOnboarding(true), { wrapper });
  await act(async () => { await vi.advanceTimersByTimeAsync(180_000); });
  expect(get).not.toHaveBeenCalled();
  view.unmount();
  wrapper.client.clear();
});

it("ignores unrelated successful mutations", async () => {
  const wrapper = hookWrapper();
  wrapper.client.setQueryData(onboardingKey, state());
  const invalidate = vi.spyOn(wrapper.client, "invalidateQueries");
  const view = renderHook(() => {
    useOnboardingFreshness(true);
    return useMutation({ mutationFn: async () => undefined });
  }, { wrapper });
  await act(async () => { await view.result.current.mutateAsync(); });
  expect(invalidate).not.toHaveBeenCalled();
  view.unmount();
  wrapper.client.clear();
});

it("does not refresh hidden onboarding after relevant mutations", async () => {
  const wrapper = hookWrapper();
  wrapper.client.setQueryData(onboardingKey, state({ hidden: true }));
  const invalidate = vi.spyOn(wrapper.client, "invalidateQueries");
  const view = renderHook(() => {
    useOnboardingFreshness(true);
    return useMutation({ mutationFn: async () => undefined, meta: { affectsOnboarding: true } });
  }, { wrapper });
  await act(async () => { await view.result.current.mutateAsync(); });
  expect(invalidate).not.toHaveBeenCalled();
  view.unmount();
  wrapper.client.clear();
});

it("restores the visible list when hiding it fails", async () => {
  const wrapper = hookWrapper();
  const previous = state();
  wrapper.client.setQueryData(onboardingKey, previous);
  vi.spyOn(onboardingApi, "hide").mockRejectedValue(new Error("Unavailable"));
  const view = renderHook(() => useHideFirstSteps(), { wrapper });
  await act(async () => { await view.result.current.mutateAsync().catch(() => {}); });
  expect(wrapper.client.getQueryData(onboardingKey)).toEqual(previous);
  view.unmount();
  wrapper.client.clear();
});

const twoSteps = () => state({
  steps: [{ key: "telegram", done: false, skipped: false }, { key: "client", done: false, skipped: false }],
});

it("marks a step skipped at once and sends the skip", async () => {
  const wrapper = hookWrapper();
  wrapper.client.setQueryData(onboardingKey, twoSteps());
  const skip = vi.spyOn(onboardingApi, "skip").mockResolvedValue(undefined);
  const view = renderHook(() => useSkipStep(), { wrapper });
  await act(async () => { await view.result.current.mutateAsync("telegram"); });
  expect(skip).toHaveBeenCalledWith("telegram");
  const steps = wrapper.client.getQueryData<Onboarding>(onboardingKey)!.steps;
  expect(steps.map((step) => step.skipped)).toEqual([true, false]);
  expect(steps.map((step) => step.done)).toEqual([false, false]);
  view.unmount();
  wrapper.client.clear();
});

it("restores the step when skipping it fails", async () => {
  const wrapper = hookWrapper();
  const previous = twoSteps();
  wrapper.client.setQueryData(onboardingKey, previous);
  vi.spyOn(onboardingApi, "skip").mockRejectedValue(new Error("Unavailable"));
  const view = renderHook(() => useSkipStep(), { wrapper });
  await act(async () => { await view.result.current.mutateAsync("telegram").catch(() => {}); });
  expect(wrapper.client.getQueryData(onboardingKey)).toEqual(previous);
  view.unmount();
  wrapper.client.clear();
});

it("does not mark a done step as skipped", async () => {
  const wrapper = hookWrapper();
  wrapper.client.setQueryData(onboardingKey, state({ steps: [{ key: "telegram", done: true, skipped: false }] }));
  vi.spyOn(onboardingApi, "skip").mockResolvedValue(undefined);
  const view = renderHook(() => useSkipStep(), { wrapper });
  await act(async () => { await view.result.current.mutateAsync("telegram"); });
  expect(wrapper.client.getQueryData<Onboarding>(onboardingKey)!.steps[0]!.skipped).toBe(false);
  view.unmount();
  wrapper.client.clear();
});

it("counts only steps that are neither done nor skipped as remaining", () => {
  expect(remainingSteps(state({
    steps: [
      { key: "telegram", done: false, skipped: true },
      { key: "client", done: true, skipped: false },
      { key: "project", done: false, skipped: false },
    ],
  }))).toBe(1);
  expect(remainingSteps(state({ steps: [{ key: "telegram", done: false, skipped: true }] }))).toBe(0);
  expect(remainingSteps(state({ hidden: true }))).toBe(0);
});

it("stops polling once every step is done or skipped", async () => {
  vi.useFakeTimers();
  const wrapper = hookWrapper();
  wrapper.client.setQueryData(onboardingKey, state({
    steps: [{ key: "telegram", done: false, skipped: true }, { key: "client", done: true, skipped: false }],
  }));
  const get = vi.spyOn(onboardingApi, "get");
  const view = renderHook(() => useOnboarding(true), { wrapper });
  await act(async () => { await vi.advanceTimersByTimeAsync(180_000); });
  expect(get).not.toHaveBeenCalled();
  view.unmount();
  wrapper.client.clear();
});
