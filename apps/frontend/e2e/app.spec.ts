import { expect, test } from '@playwright/test';

test.describe('EventHub End-to-End Flows', () => {
  test('User registers, browses, searches, books, cancels, and sees restored seats', async ({
    page,
  }, testInfo) => {
    const uniqueEmail = `e2e-${Date.now()}@example.com`;
    let bookingId: string | undefined;
    let bookingCancelled = false;

    await page.goto('/login');
    await page.screenshot({ path: testInfo.outputPath('01-login.png'), fullPage: true });

    await page.getByRole('link', { name: /create an account/i }).click();
    await page.getByLabel(/full name/i).fill('E2E Test User');
    await page.getByLabel(/email address/i).fill(uniqueEmail);
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByLabel(/confirm password/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page.getByText(/discover & book unforgettable events/i)).toBeVisible();
    await expect(page.getByText(/global cloud & ai summit/i)).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('02-events-dashboard.png'),
      fullPage: true,
    });

    const searchResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname.endsWith('/api/events/search') &&
        url.searchParams.get('name') === 'Blue Note' &&
        response.request().method() === 'GET'
      );
    });
    await page.getByLabel(/search events by name/i).fill('Blue Note');
    await searchResponse;
    const eventCard = page.locator('article').filter({
      hasText: /blue note acoustic quartet live/i,
    });
    await expect(eventCard).toBeVisible();
    await expect(page.locator('article')).toHaveCount(1);

    const bookingEventName = await eventCard.locator('h3').textContent();
    await eventCard.getByRole('link', { name: /book now/i }).click();
    await expect(page.getByText(/ticket price/i)).toBeVisible();
    const eventUrl = page.url();
    const initialAvailability = await page.getByText(/\d+ seats left/).textContent();
    const initialSeatCount = Number(initialAvailability?.match(/\d+/)?.[0]);
    expect(initialSeatCount).toBeGreaterThanOrEqual(2);
    await page.getByRole('button', { name: /increase tickets/i }).click();
    await expect(page.getByTestId('ticket-quantity')).toHaveText('2');

    try {
      const bookingResponse = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          /^\/api\/events\/[^/]+\/book$/.test(url.pathname) &&
          response.request().method() === 'POST'
        );
      });
      await page.getByRole('button', { name: /confirm booking/i }).click();
      const response = await bookingResponse;
      if (response.ok()) {
        const result = (await response.json()) as {
          data?: { booking?: { id?: string } };
        };
        bookingId = result.data?.booking?.id;
      }
      await expect(page.getByText(/booking confirmed!/i)).toBeVisible();
      expect(bookingId).toBeTruthy();
      await expect(page.getByText(new RegExp(`${initialSeatCount - 2} seats left`))).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath('03-event-booking.png'),
        fullPage: true,
      });

      await page.getByRole('link', { name: 'My Bookings', exact: true }).click();
      if (bookingEventName) {
        await expect(page.getByRole('heading', { name: bookingEventName })).toBeVisible();
      }
      await expect(page.getByText('CONFIRMED')).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath('04-my-bookings.png'),
        fullPage: true,
      });

      await page
        .getByRole('button', { name: /cancel/i })
        .first()
        .click();
      await page.getByRole('button', { name: /yes, cancel booking/i }).click();
      await expect(page.getByText('CANCELLED')).toBeVisible();
      bookingCancelled = true;

      await page.goto(eventUrl);
      if (initialAvailability) {
        await expect(page.getByText(initialAvailability)).toBeVisible();
      }
    } catch (error) {
      if (bookingId && !bookingCancelled) {
        try {
          const token = await page.evaluate(() => localStorage.getItem('eventhub_token'));
          if (!token) {
            throw new Error('Cannot safely clean up the E2E booking without its user session.');
          }
          const cleanupResponse = await page.request.post(
            `http://127.0.0.1:4000/api/bookings/${bookingId}/cancel`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          if (!cleanupResponse.ok() && cleanupResponse.status() !== 409) {
            throw new Error(`E2E booking cleanup failed with HTTP ${cleanupResponse.status()}.`);
          }
        } catch (cleanupError) {
          const originalMessage = error instanceof Error ? error.message : String(error);
          const cleanupMessage =
            cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
          throw new Error(`${originalMessage}; E2E booking cleanup failed: ${cleanupMessage}`);
        }
      }
      throw error;
    }
  });

  test('Admin logs in, creates event, adds seats, verifies inventory, and deletes it', async ({
    page,
  }, testInfo) => {
    await page.goto('/login');
    await page
      .getByLabel(/email address/i)
      .fill(process.env.E2E_ADMIN_EMAIL ?? 'admin@eventhub.local');
    await page.getByLabel(/password/i).fill(process.env.E2E_ADMIN_PASSWORD ?? 'AdminPass123!');
    await page.getByRole('button', { name: /sign in/i }).click();

    await page.getByRole('link', { name: /^admin$/i }).click();
    await expect(page.getByText(/admin console/i)).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('05-admin-dashboard.png'),
      fullPage: true,
    });

    const code = `E2E-${Date.now()}`;
    const eventName = `Playwright E2E Live ${Date.now()}`;
    await page.getByRole('button', { name: /create event/i }).click();
    await page.getByPlaceholder('CONF-2026-01').fill(code);
    await page.getByPlaceholder('Global Tech Summit').fill(eventName);
    await page.getByPlaceholder('Moscone Center, San Francisco').fill('E2E Arena');
    const createDialog = page.getByRole('dialog');
    await createDialog.locator('input[type="number"]').nth(1).fill('5');

    const future = new Date(Date.now() + 7 * 86400000);
    const localIso = future.toISOString().slice(0, 16);
    await page.locator('input[type="datetime-local"]').fill(localIso);

    const row = page.getByRole('row').filter({ hasText: code });
    try {
      await createDialog.getByRole('button', { name: /^create event$/i }).click();
      await expect(row).toBeVisible();
      await expect(row.getByRole('cell').nth(4)).toContainText('5');

      await row.getByTitle('Add seats').click();
      const addSeatsDialog = page.getByRole('dialog');
      await addSeatsDialog.locator('input[type="number"]').fill('7');
      await addSeatsDialog.getByRole('button', { name: /^add seats$/i }).click();
      await expect(row.getByRole('cell').nth(4)).toContainText('12');

      await row.getByTitle('Delete event').click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^delete$/i })
        .click();
      await expect(row).toHaveCount(0);
    } finally {
      if (await row.count()) {
        await row.getByTitle('Delete event').click();
        await page
          .getByRole('dialog')
          .getByRole('button', { name: /^delete$/i })
          .click();
        await expect(row).toHaveCount(0);
      }
    }
  });
});
