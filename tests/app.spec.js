import { devices, expect, test } from '@playwright/test';

const ANSWER = 'My mom calls twice in a row.';

const answerBox = (page) => page.getByRole('textbox', { name: 'What counts as an emergency for you?' });
const savedAnswer = (page) => page.locator('blockquote');

async function saveAnswer(page, text = ANSWER) {
  await answerBox(page).fill(text);
  await page.getByRole('button', { name: 'Save my answer' }).click();
}

test('saves an answer and keeps it after a reload', async ({ page }) => {
  await page.goto('./');
  await saveAnswer(page);
  await expect(savedAnswer(page)).toHaveText(ANSWER);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

  await page.reload();
  await expect(savedAnswer(page)).toHaveText(ANSWER);
});

test('changes an answer, and cancel keeps the old one', async ({ page }) => {
  await page.goto('./');
  await saveAnswer(page);

  await page.getByRole('button', { name: 'Change my answer' }).click();
  await answerBox(page).fill('Something else');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(savedAnswer(page)).toHaveText(ANSWER);

  await page.getByRole('button', { name: 'Change my answer' }).click();
  await saveAnswer(page, 'My manager says a shift is uncovered.');
  await expect(savedAnswer(page)).toHaveText('My manager says a shift is uncovered.');
});

test('asks for an answer when the box is empty', async ({ page }) => {
  await page.goto('./');
  await saveAnswer(page, '   ');
  await expect(page.getByRole('alert')).toHaveText('Write your answer first, then save it.');
  await expect(savedAnswer(page)).toHaveCount(0);
});

test('keeps what was typed when saving fails', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new Error('full');
    };
  });
  await page.goto('./');
  await saveAnswer(page);
  await expect(page.getByRole('alert')).toContainText('could not be saved');
  await expect(answerBox(page)).toHaveValue(ANSWER);
});

test('explains when the browser blocks storage', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new Error('blocked');
    };
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Your answers cannot be saved here' })).toBeVisible();
});

test('opens offline with the saved answer', async ({ page, context }) => {
  await page.goto('./');
  await saveAnswer(page);
  await expect(savedAnswer(page)).toHaveText(ANSWER);
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  await page.reload();
  await expect(savedAnswer(page)).toHaveText(ANSWER);
});

test('contacts no other site', async ({ page, baseURL }) => {
  const outside = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL).origin) outside.push(request.url());
  });
  await page.goto('./');
  await saveAnswer(page);
  await expect(savedAnswer(page)).toHaveText(ANSWER);
  expect(outside).toEqual([]);
});

for (const colorScheme of ['light', 'dark']) {
  for (const width of [390, 834, 1280]) {
    test(`fits a ${width}px screen in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width, height: 800 });
      await page.goto('./');
      await expect(answerBox(page)).toBeVisible();
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(await overflow()).toBeLessThanOrEqual(0);

      await saveAnswer(page, 'x'.repeat(200));
      await expect(savedAnswer(page)).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(0);
    });
  }
}

test.describe('iPhone browser', () => {
  const { defaultBrowserType, ...iPhone } = devices['iPhone 13'];
  test.use(iPhone);

  for (const [standalone, shown] of [[false, 1], [true, 0]]) {
    test(`install note is ${shown ? 'shown in the browser' : 'hidden once installed'}`, async ({ page }) => {
      await page.addInitScript((value) => {
        Object.defineProperty(navigator, 'standalone', { value });
      }, standalone);
      await page.goto('./');
      await expect(answerBox(page)).toBeVisible();
      await expect(page.getByText('Add this app to your Home Screen first.')).toHaveCount(shown);
    });
  }
});
