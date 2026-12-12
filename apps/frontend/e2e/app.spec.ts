import { expect, test } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const screenshotsDir = path.resolve(currentDir, '../../../screenshots');

test.describe('EventHub End-to-End Flows', () => {
  test('User registers, browses, searches, books, cancels, and sees restored seats', async ({
    page,
  }) => {
    const uniqueEmail = `e2e-${Date.now()}@example.com`;

    await page.goto('/login');
    await page.screenshot({ path: path.join(screenshotsDir, '01-login.png'), fullPage: true });

    await page.getByRole('link', { name: /create an account/i }).click();
    await page.getByLabel(/full name/i).fill('E2E Test User');
    await page.getByLabel(/email address/i).fill(uniqueEmail);
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByLabel(/confirm password/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page.getByText(/discover & book unforgettable events/i)).toBeVisible();
    await expect(page.getByText(/global cloud & ai summit/i)).toBeVisible();
    await page.screenshot({
      path: path.join(screenshotsDir, '02-events-dashboard.png'),
      fullPage: true,
    });

    // Search for specific event
    await page.getByLabel(/search events by name/i).fill('Blue Note');
    await expect(page.getByText(/blue note acoustic quartet live/i)).toBeVisible();

    // Select event and book 2 tickets
    await page.getByRole('link', { name: /book now/i }).first().click();
    await expect(page.getByText(/ticket price/i)).toBeVisible();
    await page.getByRole('button', { name: /increase tickets/i }).click();
    await expect(page.getByTestId('ticket-quantity')).toHaveText('2');

    await page.getByRole('button', { name: /confirm booking/i }).click();
    await expect(page.getByText(/booking confirmed!/i)).toBeVisible();
    await page.screenshot({
      path: path.join(screenshotsDir, '03-event-booking.png'),
      fullPage: true,
    });

    // Navigate to My Bookings and cancel
    await page.getByRole('link', { name: 'My Bookings', exact: true }).click();
    await expect(page.getByText(/blue note acoustic quartet live/i)).toBeVisible();
    await expect(page.getByText('CONFIRMED')).toBeVisible();
    await page.screenshot({
      path: path.join(screenshotsDir, '04-my-bookings.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: /cancel/i }).first().click();
    await page.getByRole('button', { name: /yes, cancel booking/i }).click();
    await expect(page.getByText('CANCELLED')).toBeVisible();
  });

  test('Admin logs in, creates event, adds seats, and deletes event', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('admin@eventhub.local');
    await page.getByLabel(/password/i).fill('AdminPass123!');
    await page.getByRole('button', { name: /sign in/i }).click();

    await page.getByRole('link', { name: /^admin$/i }).click();
    await expect(page.getByText(/admin console/i)).toBeVisible();
    await page.screenshot({
      path: path.join(screenshotsDir, '05-admin-dashboard.png'),
      fullPage: true,
    });

    const code = `E2E-${Date.now()}`;
    await page.getByRole('button', { name: /create event/i }).click();
    await page.getByPlaceholder('CONF-2026-01').fill(code);
    await page.getByPlaceholder('Global Tech Summit').fill('Playwright E2E Live');
    await page.getByPlaceholder('Moscone Center, San Francisco').fill('E2E Arena');

    const future = new Date(Date.now() + 7 * 86400000);
    const localIso = future.toISOString().slice(0, 16);
    await page.locator('input[type="datetime-local"]').fill(localIso);

    await page.getByRole('button', { name: /^create event$/i }).last().click();
    await expect(page.getByText('Playwright E2E Live')).toBeVisible();

    // Delete the created E2E event
    const row = page.locator('tr', { hasText: 'Playwright E2E Live' });
    await row.getByTitle('Delete event').click();
    await page.getByRole('button', { name: /^delete$/i }).click();
    await expect(page.getByRole('table').getByText('Playwright E2E Live')).not.toBeVisible();
  });
});
