import { describe, expect, it, vi } from "vitest";
import { insertBudgetEntry } from "./saveEntry";

describe("budget entry save integrity", () => {
  it("does not duplicate a successful write", async () => {
    const fallback = vi.fn().mockResolvedValue({ error: null });
    expect(await insertBudgetEntry(async () => ({ error: null }), fallback)).toEqual({ error: null });
    expect(fallback).not.toHaveBeenCalled();
  });
  it.each(["42703", "PGRST204"])("retries an explicit missing-column failure: %s", async code => {
    const fallback = vi.fn().mockResolvedValue({ error: null });
    expect(await insertBudgetEntry(async () => ({ error: { code } }), fallback)).toEqual({ error: null });
    expect(fallback).toHaveBeenCalledTimes(1);
  });
  it.each(["42501", "23505", "PGRST301", "500", ""])("does not retry ambiguous or unauthorized failures: %s", async code => {
    const failure = { error: { code } };
    const fallback = vi.fn().mockResolvedValue({ error: null });
    expect(await insertBudgetEntry(async () => failure, fallback)).toEqual(failure);
    expect(fallback).not.toHaveBeenCalled();
  });
  it("returns the legacy insert's error rather than acknowledging a failed save", async () => {
    const result = await insertBudgetEntry(
      async () => ({ error: { code: "PGRST204" } }),
      async () => ({ error: { code: "42501" } }),
    );
    expect(result.error?.code).toBe("42501");
  });
  it("does not retry an insert requiring the new schema", async () => {
    expect((await insertBudgetEntry(async () => ({ error: { code: "PGRST204" } }))).error?.code).toBe("PGRST204");
  });
  it("does not retry an exception after the request may have reached the server", async () => {
    const fallback = vi.fn().mockResolvedValue({ error: null });
    await expect(insertBudgetEntry(async () => { throw new Error("network"); }, fallback)).rejects.toThrow("network");
    expect(fallback).not.toHaveBeenCalled();
  });
});
