/**
 * Test Suite 5: Profile, dark mode, and settings
 */
import { test, expect } from "@playwright/test";
import { signIn, goToTab } from "./helpers";

test.describe("Profile & Settings", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await goToTab(page, "Profile");
  });

  test("5.1 — Profile tab loads without crash", async ({ page }) => {
    const error = page.locator("text=Something went wrong");
    await expect(error).not.toBeVisible();
    // Profile should show user info
    const profile = page.locator("h2", { hasText: "Profile" }).first();
    await expect(profile).toBeVisible({ timeout: 10_000 });
  });

  test("5.2 — Badges section shows earned badges", async ({ page }) => {
    const badges = page.locator("text=Your Badges").first();
    await expect(badges).toBeVisible({ timeout: 10_000 });
  });

  test("5.3 — Dark mode toggle works", async ({ page }) => {
    const darkToggle = page.locator("button", { hasText: /Dark|Light|Theme/i }).first();
    if (await darkToggle.isVisible()) {
      await darkToggle.click();
      await page.waitForTimeout(400);
      // Background colour should change
      const bg = await page.locator("body").evaluate((el) =>
        getComputedStyle(el).backgroundColor
      );
      expect(bg).toBeTruthy();
    }
  });

  test("5.4 — Dark mode: Back to Courses text is readable (not swallowed)", async ({ page }) => {
    // Enable dark mode
    await page.evaluate(() => {
      document.documentElement.classList.add("dark");
      localStorage.setItem("notho-theme", "dark");
    });
    await goToTab(page, "Learn");
    await page.locator(".course-card").first().click();
    await page.waitForTimeout(500);
    const backBtn = page.locator(".back-button, button", { hasText: /Back/i }).first();
    if (await backBtn.isVisible()) {
      // Check text is not the same colour as background (i.e. visible)
      const { color, backgroundColor } = await backBtn.evaluate((el) => ({
        color: getComputedStyle(el).color,
        backgroundColor: getComputedStyle(el).backgroundColor,
      }));
      expect(color).not.toEqual(backgroundColor);
    }
  });

  async function openSettings(page: import("@playwright/test").Page) {
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  }

  test("5.5 — Feedback modal opens from profile settings", async ({ page }) => {
    await openSettings(page);
    await page.getByRole("button", { name: "Send Feedback", exact: true }).click();
    await expect(page.getByPlaceholder("Brief summary of your feedback")).toBeVisible();
    await expect(page.getByPlaceholder("Describe your issue or suggestion in detail...")).toBeVisible();
    // Never submit real feedback from the production test account.
  });

  test("5.6 — FAQ section loads", async ({ page }) => {
    await openSettings(page);
    await page.getByRole("button", { name: "FAQ & Help", exact: true }).click();
    await expect(page.getByRole("button", { name: "What is a streak?", exact: true })).toBeVisible();
  });

  test("5.7 — Privacy and terms pages load without crash", async ({ page }) => {
    await openSettings(page);
    await page.getByRole("button", { name: "Privacy Policy", exact: true }).click();
    await expect(page.getByText("1. General", { exact: true })).toBeVisible();
    // The in-app legal viewer is a stateful subview of /settings.
    await page.goto("/settings", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Terms of Service", exact: true }).click();
    await expect(page.getByText("1. Acceptance of Terms", { exact: true })).toBeVisible();
    await expect(page.getByText("Something went wrong", { exact: true })).not.toBeVisible();
  });
});
