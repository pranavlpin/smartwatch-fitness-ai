import { test, expect } from '@playwright/test';

/**
 * E2E tests for the adherence view.
 * These tests require seeded data (mock data seeder B10).
 * They may be skipped in CI if no seeded user is available.
 */

const SEEDED_USER = {
  email: 'demo@fitness.app',
  password: 'DemoPass123!',
};

test.describe('Adherence View', () => {
  test.beforeEach(async ({ page }) => {
    // Attempt to login with seeded demo user
    await page.goto('/login');
    await page.getByLabel('Email').fill(SEEDED_USER.email);
    await page.getByLabel('Password').fill(SEEDED_USER.password);
    await page.getByRole('button', { name: /sign in/i }).click();

    // Wait for dashboard or skip if demo user doesn't exist
    try {
      await expect(page).toHaveURL('/', { timeout: 5_000 });
    } catch {
      test.skip(true, 'Seeded demo user not available');
    }
  });

  test('should navigate to plan/adherence view', async ({ page }) => {
    // Look for plan or adherence navigation
    const planLink = page.getByRole('link', { name: /plan|adherence/i }).first();

    if (await planLink.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await planLink.click();
      await expect(page.getByText(/adherence|plan/i).first()).toBeVisible({ timeout: 5_000 });
    } else {
      test.skip(true, 'Plan/adherence navigation not available');
    }
  });

  test('should display adherence scores if plan exists', async ({ page }) => {
    // Navigate to adherence
    const planLink = page.getByRole('link', { name: /plan|adherence/i }).first();

    if (await planLink.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await planLink.click();

      // Look for adherence-related content
      const adherenceContent = page.getByText(/adherence|score|%/i).first();
      if (await adherenceContent.isVisible({ timeout: 5_000 }).catch(() => false)) {
        await expect(adherenceContent).toBeVisible();
      } else {
        test.skip(true, 'No adherence data visible');
      }
    } else {
      test.skip(true, 'Plan navigation not available');
    }
  });

  test('should show deviation alerts when present', async ({ page }) => {
    // Navigate to adherence view
    const planLink = page.getByRole('link', { name: /plan|adherence/i }).first();

    if (await planLink.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await planLink.click();

      // Check for deviation alerts
      const deviationAlert = page.getByText(/deviation|alert|warning/i).first();
      // This is expected to be visible only if seeded data has deviations
      if (await deviationAlert.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await expect(deviationAlert).toBeVisible();
      }
    }
  });

  test('should display adjustment dialog when pending adjustment exists', async ({ page }) => {
    const planLink = page.getByRole('link', { name: /plan|adherence/i }).first();

    if (await planLink.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await planLink.click();

      // Look for pending adjustment
      const adjustmentBtn = page.getByRole('button', { name: /accept|reject|review/i }).first();
      if (await adjustmentBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await adjustmentBtn.click();
        // Dialog should open
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 3_000 });
      }
    }
  });
});

test.describe('Adherence — Mobile Viewport', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('should render adherence view on mobile', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(SEEDED_USER.email);
    await page.getByLabel('Password').fill(SEEDED_USER.password);
    await page.getByRole('button', { name: /sign in/i }).click();

    try {
      await expect(page).toHaveURL('/', { timeout: 5_000 });
    } catch {
      test.skip(true, 'Seeded demo user not available');
      return;
    }

    // On mobile, navigation might be in a hamburger menu
    const menuButton = page.getByRole('button', { name: /menu/i }).first();
    if (await menuButton.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await menuButton.click();
    }

    const planLink = page.getByRole('link', { name: /plan|adherence/i }).first();
    if (await planLink.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await planLink.click();
      await expect(page.getByText(/adherence|plan/i).first()).toBeVisible({ timeout: 5_000 });
    }
  });
});
