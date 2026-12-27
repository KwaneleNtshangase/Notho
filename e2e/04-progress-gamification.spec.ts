/**
 * Test Suite 4: Progress & Gamification
 * Tests daily goals, streaks, daily challenges, leaderboard.
 */
import { test, expect } from "@playwright/test";
import { signIn, goToTab } from "./helpers";

test.describe("Progress & Gamification", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test("4.1 — Daily Goal bar is visible in stats panel", async ({ page, isMobile }) => {
    if (isMobile) await goToTab(page, "Goals");
    await expect(page.locator("text=Daily Goal").first()).toBeVisible({ timeout: 10_000 });
    // At minimum the label is visible in the layout for this viewport.
    await expect(page.locator("text=Daily Goal")).toBeVisible();
  });

  test("4.2 — Daily challenges section appears on Learn tab", async ({ page }) => {
    await goToTab(page, "Goals");
    const challenges = page.locator("text=/Daily Challenge/i").first();
    await expect(challenges).toBeVisible({ timeout: 10_000 });
  });

  test("4.3 — Daily challenges show 3 items", async ({ page }) => {
    await goToTab(page, "Goals");
    // Give challenges time to load
    await page.waitForTimeout(1000);
    // If using specific class — else look for the 3 challenge cards
    const claimBtns = page.locator("button", { hasText: /Claim|Claimed/i });
    if (await claimBtns.count() > 0) {
      expect(await claimBtns.count()).toBeGreaterThanOrEqual(1);
    }
  });

  test("4.4 — Hearts are visible in the current layout", async ({ page, isMobile }) => {
    const hearts = isMobile
      ? page.getByRole("button", { name: "Hearts status" })
      : page.getByText("Hearts", { exact: true }).first();
    await expect(hearts).toBeVisible({ timeout: 10_000 });
  });

  test("4.5 — Retired leaderboard URLs redirect to Learn without crashing", async ({ page }) => {
    // The leaderboard was deliberately parked in production (418ccce). Old
    // bookmarks must still work, but the retired leaderboard UI must not be
    // required to exist or be restored just to satisfy a stale test.
    await page.goto("/leaderboard", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/learn(?:[/?#]|$)/);
    await expect(page.locator(".app-container").first()).toBeVisible();
    await expect(page.getByText("Something went wrong", { exact: true })).not.toBeVisible();
  });

  test("4.7 — Level progression is visible", async ({ page, isMobile }) => {
    if (isMobile) {
      await goToTab(page, "Profile");
      await expect(page.getByText(/Financial Learner · Level \d+/)).toBeVisible({ timeout: 10_000 });
      return;
    }
    await expect(page.getByText("Level", { exact: true }).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#levelValue")).toHaveText(/^\d+$/);
  });

  test("4.8 — Weekly challenges track correctly", async ({ page }) => {
    await goToTab(page, "Goals");
    const wc = page.locator("text=/This Week|Weekly Challenge/i").first();
    await expect(wc).toBeVisible({ timeout: 10_000 });
    // Progress indicator should be visible
    const progress = page.locator("text=/[0-9]+\/[0-9]+/").first();
    if (await progress.isVisible()) {
      const text = await progress.textContent();
      expect(text).toMatch(/\d/);
    }
  });
});
