import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabaseClient", () => ({ supabase: { rpc } }));
vi.mock("@/lib/dates", () => ({ sastSundayDate: () => "2026-12-27", sastToday: () => "2026-12-27" }));

import { bumpWeeklyStats, clearWeeklyStats, emptyWeeklyStats, readWeeklyStats, syncWeeklyStats, writeWeeklyStats } from "../weeklyStats";

const uid = "weekly-test-user";
const today = "2026-12-27";
const ok = (stats: ReturnType<typeof emptyWeeklyStats>) => ({ data: { ok: true, stats }, error: null });

beforeEach(() => {
  const cache = new Map<string, string>();
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => cache.get(key) ?? null,
    setItem: (key: string, value: string) => cache.set(key, value),
    removeItem: (key: string) => cache.delete(key),
  });
  rpc.mockReset();
});
afterEach(() => { clearWeeklyStats(uid); vi.unstubAllGlobals(); });

describe("weekly stats sync", () => {
  it("coalesces identical concurrent requests", async () => {
    const stats = emptyWeeklyStats();
    rpc.mockResolvedValue(ok(stats));
    await Promise.all([syncWeeklyStats(uid, stats), syncWeeklyStats(uid, stats)]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("skips a recently acknowledged same-day bump but always allows an explicit refresh", async () => {
    const stats = { ...emptyWeeklyStats(), budgetDays: [today] };
    rpc.mockResolvedValue(ok(stats));
    await syncWeeklyStats(uid, stats);
    bumpWeeklyStats(uid, { budgetDayToday: true });
    expect(rpc).toHaveBeenCalledTimes(1);
    await syncWeeklyStats(uid, stats);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("retries an unacknowledged bump after a failed request", async () => {
    const stats = { ...emptyWeeklyStats(), calculatorDays: [today] };
    writeWeeklyStats(uid, stats);
    rpc.mockResolvedValueOnce({ data: null, error: { message: "temporary failure" } });
    expect(await syncWeeklyStats(uid, stats)).toBeNull();
    rpc.mockResolvedValueOnce(ok(stats));
    bumpWeeklyStats(uid, { calculatorDayToday: true });
    await syncWeeklyStats(uid, stats);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("preserves a newer local bump when an earlier response arrives", async () => {
    const first = { ...emptyWeeklyStats(), lessonsCompleted: 1, days: [today] };
    const newLocal = { ...first, lessonsCompleted: 2, budgetDays: [today] };
    let respond!: (value: ReturnType<typeof ok>) => void;
    rpc.mockReturnValue(new Promise(resolve => { respond = resolve; }));
    const request = syncWeeklyStats(uid, first);
    writeWeeklyStats(uid, newLocal);
    respond(ok({ ...first, calculatorDays: [today] }));
    const merged = await request;
    expect(merged).toMatchObject({ lessonsCompleted: 2, budgetDays: [today], calculatorDays: [today] });
    expect(readWeeklyStats(uid)).toEqual(merged);
  });

  it("does not write last week's server response into the new week", async () => {
    const old = emptyWeeklyStats("2026-12-20");
    rpc.mockResolvedValue(ok(old));
    expect(await syncWeeklyStats(uid, old)).toBeNull();
    expect(readWeeklyStats(uid).weekKey).toBe(today);
  });
});
