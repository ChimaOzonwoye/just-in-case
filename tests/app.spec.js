import { devices, expect, test } from '@playwright/test';

const WORDS = 'My mom texting, or my sister calling.';
const tap = (page, name) => page.getByRole('button', { name, exact: true }).click();
const heading = (page, name) => page.getByRole('heading', { level: 1, name });

async function pick(page, { claims = ['Yes, any text', 'No'], situations = ['Work', 'Studying'] } = {}) {
  for (const person of ['Mom', 'Friend']) await tap(page, person);
  await tap(page, 'Next');
  for (const choice of claims) await tap(page, choice);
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
    'You said a text from your friend is not an emergency. It can wait while you are at work, but gets an answer while you are studying.',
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

test('puts the claim next to the answers', async ({ page }) => {
  await start(page);
  await pick(page);
  for (const choice of ['It can wait', 'It can wait', 'Answer now', 'It can wait']) await tap(page, choice);
  await expect(page.locator('.finding')).toHaveText(
    'You said any text from Mom is an emergency. It can wait while you are at work, but gets an answer while you are studying.',
  );

  await page.getByRole('button', { name: 'Mom, Work: Waits. Change' }).click();
  await expect(page.locator('.finding')).toHaveText(
    'What you said and what you would do match in every situation you picked.',
  );
});

test('asks for a sign when only some texts are urgent', async ({ page }) => {
  await start(page);
  await pick(page, { claims: ['Only some', 'They call twice in a row', 'No'] });
  await expect(page.getByText('This is only a text.')).toBeVisible();
  for (const choice of ['It can wait', 'It can wait', 'Answer now', 'It can wait']) await tap(page, choice);
  await expect(page.locator('.finding')).toHaveText(
    'You said only some texts from Mom are an emergency. An ordinary one can wait while you are at work, but gets an answer while you are studying.',
  );
  await expect(page.getByRole('listitem')).toHaveText(['Mom: “If it is urgent, call me twice in a row.”']);
});

test('changes a claim from the pattern', async ({ page }) => {
  await finish(page);
  await page.getByRole('button', { name: 'Friend: Not urgent. Change' }).click();
  await expect(heading(page, 'Is any text from your friend an emergency?')).toBeFocused();
  await tap(page, 'Yes, any text');
  await expect(page.locator('.finding')).toContainText('You said any text from your friend is an emergency.');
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
  await expect(heading(page, 'Is any text from Coach an emergency?')).toBeVisible();
  await tap(page, 'No');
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
  await tap(page, 'Yes, any text');
  await tap(page, 'Work');
  await tap(page, 'Add your own');
  await page.getByRole('textbox', { name: 'Add your own' }).fill('No phone zone');
  await tap(page, 'Add');
  await tap(page, 'Next');
  await tap(page, 'Answer now');
  await expect(heading(page, '“No phone zone” Mom texts you.')).toBeVisible();
  await tap(page, 'It can wait');
  await expect(page.locator('.finding')).toHaveText(
    'You said any text from Mom is an emergency. It can wait during “No phone zone”, but gets an answer while you are at work.',
  );
});

test('needs two situations and stops at the limit', async ({ page }) => {
  await start(page);
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  for (const person of ['Mom', 'Dad', 'Partner', 'Friend']) await tap(page, person);
  await expect(page.getByRole('button', { name: 'Manager' })).toBeDisabled();
  await tap(page, 'Next');
  for (let i = 0; i < 4; i++) await tap(page, 'No');
  await tap(page, 'Work');
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
});

const stored = (page, key) =>
  page.evaluate(
    (name) =>
      new Promise((resolve) => {
        const request = indexedDB.open('just-in-case', 1);
        request.onsuccess = () => {
          const read = request.result.transaction('records').objectStore('records').get(name);
          read.onsuccess = () => resolve(read.result);
        };
      }),
    key,
  );

async function openSetup(page, claims, choices, phone) {
  await start(page);
  await pick(page, { claims });
  for (const choice of choices) await tap(page, choice);
  await tap(page, 'Set up my phone');
  await expect(heading(page, 'Set up your phone')).toBeFocused();
  await tap(page, phone);
}

test('turns each sign into an iPhone step', async ({ page }) => {
  await openSetup(
    page,
    ['Only some', 'They call', 'Only some', 'They call twice in a row'],
    ['It can wait', 'It can wait', 'Answer now', 'It can wait'],
    'iPhone',
  );
  const steps = page.getByRole('listitem');
  await expect(page.locator('.allowed')).toContainText('Mom can call.');
  await expect(steps.filter({ hasText: 'leave the list empty' })).toHaveCount(1);
  await expect(steps.filter({ hasText: 'pick Mom, tap Edit, then Ringtone, and turn on Emergency Bypass' })).toHaveCount(1);
  await expect(steps.filter({ hasText: 'Turn on Allow Repeated Calls' })).toContainText('not only your friend');
  await expect(steps.last()).toContainText('ask Mom to call you');

  await tap(page, 'Studying');
  await expect(steps.filter({ hasText: 'Allow Notifications From, and add Mom.' })).toHaveCount(1);
  await expect(steps.filter({ hasText: 'Emergency Bypass' })).toHaveCount(0);
  await expect(steps.last()).toContainText('ask Mom to text you');
});

test('says when a phone cannot match an answer', async ({ page }) => {
  await openSetup(
    page,
    ['Only some', 'They use a word we agree on', 'No'],
    ['It can wait', 'It can wait', 'It can wait', 'It can wait'],
    'Google Pixel',
  );
  await expect(page.locator('.allowed')).toContainText('no setting here for an agreed word');
  await expect(page.locator('.allowed')).toContainText('Everyone waits.');
  await expect(page.getByText('Test it:')).toHaveCount(0);

  for (const box of await page.getByRole('checkbox').all()) await box.check();
  await expect(page.getByText('You chose to let everything wait')).toBeVisible();
  await expect(page.getByText('You heard it work')).toHaveCount(0);
});

test('remembers the phone and the finished steps', async ({ page }) => {
  await openSetup(page, ['Yes, any text', 'No'], ['Answer now', 'It can wait', 'Answer now', 'It can wait'], 'Samsung Galaxy');
  const boxes = page.getByRole('checkbox');
  const total = await boxes.count();
  for (let i = 0; i < total; i++) await boxes.nth(i).check();
  await expect(page.getByRole('status').filter({ hasText: 'You can put your phone down now.' })).toContainText(
    'There is no just in case left to keep your screen on.',
  );
  await expect.poll(async () => (await stored(page, 'rules')).ticks.length).toBe(total);

  await page.reload();
  await tap(page, 'Set up my phone');
  await expect(page.getByRole('button', { name: 'Samsung Galaxy' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(`${total} of ${total} done`)).toBeVisible();
});

async function storeEarlierData(page, records) {
  await page.goto('./manifest.webmanifest');
  await page.evaluate(
    (entries) =>
      new Promise((resolve) => {
        const request = indexedDB.open('just-in-case', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('records');
        request.onsuccess = () => {
          const transaction = request.result.transaction('records', 'readwrite');
          for (const [key, value] of entries) transaction.objectStore('records').put(value, key);
          transaction.oncomplete = () => resolve(request.result.close());
        };
      }),
    Object.entries(records),
  );
  await page.goto('./');
}

test('keeps words saved by the first version', async ({ page }) => {
  await storeEarlierData(page, { definition: { text: WORDS, savedAt: '' } });
  await expect(heading(page, 'Who messages you?')).toBeVisible();
  await tap(page, 'Back');
  await expect(page.getByLabel('What counts as an emergency for you?')).toHaveValue(WORDS);
});

test('keeps answers saved before claims existed', async ({ page }) => {
  await storeEarlierData(page, {
    rules: {
      people: ['Dally'],
      situations: ['Studying', 'Work'],
      answers: { '["Dally","Studying"]': 'now', '["Dally","Work"]': 'call' },
    },
  });
  await tap(page, 'Yes, any text');
  await tap(page, 'Next');
  await expect(page.locator('.finding')).toHaveText(
    'You said any text from Dally is an emergency. It can wait while you are at work, but gets an answer while you are studying.',
  );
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
      await check('claim');
      await tap(page, 'Yes, any text');
      await tap(page, 'No');
      await tap(page, 'Only some');
      await check('sign');
      await tap(page, 'They use a word we agree on');
      for (const name of ['Work', 'Studying', 'Family and friends']) await tap(page, name);
      await check('situations');
      await tap(page, 'Next');
      for (let i = 0; i < 9; i++) {
        await expect(page.getByText(`${i + 1} of 9`)).toBeVisible();
        await check(`message-${i + 1}`);
        await tap(page, ['Answer now', 'It can wait'][i % 2]);
      }
      await expect(heading(page, 'Your pattern')).toBeVisible();
      await check('pattern');
      await tap(page, 'Set up my phone');
      for (const phone of ['iPhone', 'Google Pixel', 'Samsung Galaxy']) {
        await tap(page, phone);
        await check(phone);
      }
    });
  }
}

test.describe('iPhone browser', () => {
  const { defaultBrowserType, ...iPhone } = devices['iPhone 13'];
  test.use(iPhone);

  test('picks iPhone in the setup steps', async ({ page }) => {
    await finish(page);
    await tap(page, 'Set up my phone');
    await expect(page.getByRole('button', { name: 'iPhone', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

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
