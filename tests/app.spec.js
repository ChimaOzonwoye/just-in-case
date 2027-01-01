import { devices, expect, test } from '@playwright/test';

const WORDS = 'My mom texting, or my sister calling.';
const tap = (page, name) => page.getByRole('button', { name, exact: true }).click();
const heading = (page, name) => page.getByRole('heading', { level: 1, name });

async function pick(page, people = ['Mom', 'Friend'], situations = ['Work', 'Studying']) {
  for (const person of people) await tap(page, person);
  await tap(page, 'Next');
  for (const name of situations) await tap(page, name);
  await tap(page, 'Next');
}

async function start(page, words = '') {
  await page.goto('./');
  await tap(page, 'Start');
  if (words) await page.getByLabel('What counts as an emergency for you?').fill(words);
  await tap(page, words ? 'Next' : 'Skip');
}

async function finish(page, words) {
  await start(page, words);
  await pick(page);
  for (const choice of ['Answer now', 'It can wait', 'Answer now', 'Answer now']) await tap(page, choice);
  await expect(heading(page, 'Your pattern')).toBeVisible();
}

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('shows the gap between situations without typing anything', async ({ page }) => {
  await start(page);
  await pick(page);
  await expect(heading(page, 'You are at work. Mom texts you.')).toBeFocused();
  await tap(page, 'Answer now');
  await expect(heading(page, 'You are at work. Your friend texts you.')).toBeFocused();
  await tap(page, 'It can wait');
  await expect(heading(page, 'You are studying. Mom texts you.')).toBeFocused();
  await tap(page, 'Answer now');
  await tap(page, 'Answer now');
  await expect(page.locator('.finding')).toHaveText(
    'A text from your friend can wait while you are at work, but gets an answer right away while you are studying.',
  );
});

test('keeps the words and the pattern after a reload', async ({ page }) => {
  await finish(page, WORDS);
  await expect(page.locator('blockquote')).toContainText(WORDS);
  await page.reload();
  await expect(heading(page, 'Your pattern')).toBeVisible();
  await expect(page.locator('blockquote')).toContainText(WORDS);
});

test('picks up at the same message after a reload', async ({ page }) => {
  await start(page);
  await pick(page);
  await tap(page, 'Answer now');
  await expect(page.getByText('2 of 4')).toBeVisible();
  await page.reload();
  await expect(heading(page, 'You are at work. Your friend texts you.')).toBeVisible();
});

test('changes an answer from the pattern', async ({ page }) => {
  await finish(page);
  await page.getByRole('button', { name: 'Friend, Work: Waits. Change' }).click();
  await expect(page.locator('.finding')).toHaveText('You gave each person the same answer in every situation.');
  await page.getByRole('button', { name: 'Friend, Work: Now. Change' }).click();
  await expect(page.locator('.finding')).toContainText('can wait unless they call while you are at work');
});

test('goes back to an earlier message', async ({ page }) => {
  await start(page);
  await pick(page);
  await tap(page, 'Answer now');
  await tap(page, 'Back');
  await expect(heading(page, 'You are at work. Mom texts you.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Answer now' })).toHaveAttribute('aria-current', 'true');
});

test('asks only about a person added later', async ({ page }) => {
  await finish(page);
  await tap(page, 'Change people or situations');
  await tap(page, 'Add someone');
  await page.getByRole('textbox', { name: 'Add someone' }).fill('Coach');
  await tap(page, 'Add');
  await tap(page, 'Next');
  await tap(page, 'Next');
  await expect(heading(page, 'You are at work. Coach texts you.')).toBeVisible();
  await tap(page, 'It can wait');
  await expect(heading(page, 'You are studying. Coach texts you.')).toBeVisible();
  await tap(page, 'It can wait');
  await expect(heading(page, 'Your pattern')).toBeVisible();
});

test('reads well with a situation the person named', async ({ page }) => {
  await start(page);
  await tap(page, 'Mom');
  await tap(page, 'Next');
  await tap(page, 'Work');
  await tap(page, 'Add your own');
  await page.getByRole('textbox', { name: 'Add your own' }).fill('No phone zone');
  await tap(page, 'Add');
  await tap(page, 'Next');
  await tap(page, 'Answer now');
  await expect(heading(page, '“No phone zone” Mom texts you.')).toBeVisible();
  await tap(page, 'It can wait');
  await expect(page.locator('.finding')).toHaveText(
    'A text from Mom can wait during “No phone zone”, but gets an answer right away while you are at work.',
  );
});

test('needs two situations and stops at the limit', async ({ page }) => {
  await start(page);
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  for (const person of ['Mom', 'Dad', 'Partner', 'Friend']) await tap(page, person);
  await expect(page.getByRole('button', { name: 'Manager' })).toBeDisabled();
  await tap(page, 'Next');
  await tap(page, 'Work');
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
});

test('opens the first version data and keeps its words', async ({ page }) => {
  await page.goto('./manifest.webmanifest');
  await page.evaluate(
    (text) =>
      new Promise((resolve) => {
        const request = indexedDB.open('just-in-case', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('records');
        request.onsuccess = () => {
          const transaction = request.result.transaction('records', 'readwrite');
          transaction.objectStore('records').put({ text, savedAt: '' }, 'definition');
          transaction.oncomplete = () => resolve(request.result.close());
        };
      }),
    WORDS,
  );
  await page.goto('./');
  await expect(heading(page, 'Who messages you?')).toBeVisible();
  await tap(page, 'Back');
  await expect(page.getByLabel('What counts as an emergency for you?')).toHaveValue(WORDS);
});

test('says so when an answer cannot be saved', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new Error('full');
    };
  });
  await finish(page);
  await expect(page.getByRole('alert')).toContainText('could not be saved');
});

test('explains when the browser blocks storage', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new Error('blocked');
    };
  });
  await page.goto('./');
  await expect(heading(page, 'Your answers cannot be saved here')).toBeVisible();
});

test('opens offline with the saved pattern', async ({ page, context }) => {
  await finish(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(heading(page, 'Your pattern')).toBeVisible();
});

test('contacts no other site', async ({ page, baseURL }) => {
  const outside = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL).origin) outside.push(request.url());
  });
  await finish(page, WORDS);
  expect(outside).toEqual([]);
});

for (const colorScheme of ['light', 'dark']) {
  for (const width of [390, 834, 1280]) {
    test(`every screen fits ${width}px in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 780 });
      const check = async (name) => {
        expect(await overflow(page), name).toBeLessThanOrEqual(0);
      };
      await page.goto('./');
      await expect(heading(page, 'Answer now, or can it wait?')).toBeVisible();
      await check('welcome');
      await tap(page, 'Start');
      await check('words');
      await page.getByLabel('What counts as an emergency for you?').fill('x'.repeat(200));
      await tap(page, 'Next');
      await tap(page, 'Mom');
      await tap(page, 'Friend');
      await tap(page, 'Add someone');
      await page.getByRole('textbox', { name: 'Add someone' }).fill('W'.repeat(20));
      await tap(page, 'Add');
      await check('people');
      await tap(page, 'Next');
      for (const name of ['Work', 'Studying', 'Family and friends']) await tap(page, name);
      await check('situations');
      await tap(page, 'Next');
      for (let i = 0; i < 9; i++) {
        await expect(page.getByText(`${i + 1} of 9`)).toBeVisible();
        await check(`message-${i + 1}`);
        await tap(page, ['Answer now', 'It can wait', 'Only if they call'][(i + Math.floor(i / 3)) % 3]);
      }
      await expect(heading(page, 'Your pattern')).toBeVisible();
      await check('pattern');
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
      await expect(heading(page, 'Answer now, or can it wait?')).toBeVisible();
      await expect(page.getByText('Add this app to your Home Screen first.')).toHaveCount(shown);
    });
  }
});
