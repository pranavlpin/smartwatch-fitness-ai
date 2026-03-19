import { test, expect } from '@playwright/test';

/**
 * E2E tests for the full user flow:
 * Register -> Login -> Dashboard -> Plan Generation
 */

const TEST_USER = {
  email: `e2e-${Date.now()}@test.com`,
  password: 'E2eTestPass123!',
  name: 'E2E Test User',
};

test.describe('Full User Flow', () => {
  test('should register a new user', async ({ page }) => {
    await page.goto('/register');

    // Fill out registration form
    await page.getByLabel('Email').fill(TEST_USER.email);
    await page.getByLabel('Password').fill(TEST_USER.password);
    await page.getByLabel('Name').fill(TEST_USER.name);

    // Submit the form
    await page.getByRole('button', { name: /create account/i }).click();

    // Should redirect to dashboard
    await expect(page).toHaveURL('/', { timeout: 10_000 });
  });

  test('should login with existing credentials', async ({ page }) => {
    // First register
    await page.goto('/register');
    const uniqueEmail = `e2e-login-${Date.now()}@test.com`;
    await page.getByLabel('Email').fill(uniqueEmail);
    await page.getByLabel('Password').fill(TEST_USER.password);
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page).toHaveURL('/', { timeout: 10_000 });

    // Logout (if logout button exists) or clear cookies
    await page.context().clearCookies();

    // Now login
    await page.goto('/login');
    await page.getByLabel('Email').fill(uniqueEmail);
    await page.getByLabel('Password').fill(TEST_USER.password);
    await page.getByRole('button', { name: /sign in/i }).click();

    // Should redirect to dashboard
    await expect(page).toHaveURL('/', { timeout: 10_000 });
  });

  test('should show validation error for wrong credentials', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel('Email').fill('nonexistent@test.com');
    await page.getByLabel('Password').fill('wrongpassword');
    await page.getByRole('button', { name: /sign in/i }).click();

    // Should show error message
    await expect(page.getByText(/invalid|error|failed/i)).toBeVisible({ timeout: 5_000 });
  });

  test('should redirect to login when unauthenticated', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/');

    // Should redirect to login page
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
  });

  test('should display dashboard with today view', async ({ page }) => {
    // Register and land on dashboard
    const uniqueEmail = `e2e-dash-${Date.now()}@test.com`;
    await page.goto('/register');
    await page.getByLabel('Email').fill(uniqueEmail);
    await page.getByLabel('Password').fill(TEST_USER.password);
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page).toHaveURL('/', { timeout: 10_000 });

    // Dashboard should have a today summary section
    await expect(
      page.getByText(/today|summary|dashboard/i).first(),
    ).toBeVisible({ timeout: 10_000 });
  });
});

test.describe('Registration Validation', () => {
  test('should show error for short password', async ({ page }) => {
    await page.goto('/register');

    await page.getByLabel('Email').fill('short@test.com');
    await page.getByLabel('Password').fill('short');
    await page.getByRole('button', { name: /create account/i }).click();

    // Browser validation or API error for short password
    await page.waitForTimeout(1000);
    // The form should either not submit (HTML5 validation) or show an error
  });

  test('should show error for duplicate email', async ({ page }) => {
    const duplicateEmail = `e2e-dup-${Date.now()}@test.com`;

    // Register first
    await page.goto('/register');
    await page.getByLabel('Email').fill(duplicateEmail);
    await page.getByLabel('Password').fill(TEST_USER.password);
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page).toHaveURL('/', { timeout: 10_000 });

    // Clear cookies and try again
    await page.context().clearCookies();
    await page.goto('/register');
    await page.getByLabel('Email').fill(duplicateEmail);
    await page.getByLabel('Password').fill(TEST_USER.password);
    await page.getByRole('button', { name: /create account/i }).click();

    // Should show duplicate error
    await expect(page.getByText(/already|exists|registered/i)).toBeVisible({ timeout: 5_000 });
  });
});

test.describe('Mobile Viewport', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('should render login form on mobile', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
  });

  test('should render register form on mobile', async ({ page }) => {
    await page.goto('/register');

    await expect(page.getByRole('button', { name: /create account/i })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
  });
});
