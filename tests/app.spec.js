import { devices, expect, test } from '@playwright/test';

const MINUTE = 60_000;
const START = new Date('2027-01-04T16:10:00').getTime();
const tap = (page, name) => page.getByRole('button', { name, exact: true }).click();
const choose = (page, name) => page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
const heading = (page, name) => page.getByRole('heading', { level: 1, name });
const tab = (page, name) => page.getByRole('navigation').getByRole('link', { name }).click();
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('just-in-case')));

const show = (page, state) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { value, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);

async function away(page, minutes) {
  await show(page, 'hidden');
  await page.clock.fastForward(minutes * MINUTE);
  await show(page, 'visible');
}

async function open(page, state) {
  await page.clock.install({ time: START });
  if (state) {
    await page.addInitScript((value) => {
      if (!sessionStorage.seeded) localStorage.setItem('just-in-case', value);
      sessionStorage.seeded = 'yes';
    }, JSON.stringify({ welcomed: true, ...state }));
  }
  await page.goto('./');
}

const session = (activity, hours, whys = [], urgent = false, start = START - 90_000_000 + hours) => ({
  activity,
  start,
  end: start + hours * 60 * MINUTE,
  checks: whys.map((why, index) => ({ at: start + index, why })),
  urgent,
});

test('two taps from the first visit to a phone that is down', async ({ page }) => {
  await open(page);
  await expect(heading(page, 'Answer now, or can it wait?')).toBeVisible();
  await tap(page, 'Get started');
  await expect(heading(page, 'What are you putting your phone down for?')).toBeFocused();
  await tap(page, 'Put my phone down');
  await expect(heading(page, 'Lock your phone and turn it over')).toBeFocused();
  await expect(page.getByText('This page does not silence your phone')).toBeVisible();
  await page.reload();
  await expect(heading(page, 'Lock your phone and turn it over')).toBeVisible();
});

test('asks why after each pickup and tells the truth at the end', async ({ page }) => {
  await open(page, {});
  await tap(page, 'Work');
  await tap(page, 'Put my phone down');
  await away(page, 20);
  await expect(heading(page, 'Why did you pick it up?')).toBeFocused();
  await expect(page.getByText('You put it down 20 minutes ago.')).toBeVisible();
  await choose(page, 'Just in case');
  await expect(page.getByRole('status')).toContainText('Noted. 1 check so far.');
  await away(page, 10);
  await choose(page, 'Just in case');
  await away(page, 15);
  await choose(page, 'A message or call');
  await away(page, 20);
  await tap(page, 'I’m finished');
  await expect(heading(page, 'Did anything urgent come in?')).toBeFocused();
  await choose(page, 'No');
  await expect(heading(page, 'Nothing urgent came in.')).toBeFocused();
  await expect(page.getByText('Work, 1 hour 5 minutes')).toBeVisible();
  await expect(page.getByText('You checked your phone 3 times. 2 were just in case.')).toBeVisible();
  await tap(page, 'Done');
  await expect(heading(page, 'What are you putting your phone down for?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Work' })).toHaveAttribute('aria-pressed', 'true');
});

test('does not ask twice about something urgent', async ({ page }) => {
  await open(page, {});
  await tap(page, 'Put my phone down');
  await away(page, 5);
  await choose(page, 'Something urgent');
  await tap(page, 'I’m finished');
  await expect(heading(page, 'Something urgent came in.')).toBeVisible();
  await page.getByRole('link', { name: 'Make sure you hear it next time' }).click();
  await expect(heading(page, 'Who gets through?')).toBeVisible();
});

test('still asks when the phone closed the page', async ({ page }) => {
  await open(page, {});
  await tap(page, 'Put my phone down');
  await show(page, 'hidden');
  await page.clock.fastForward(30 * MINUTE);
  await page.reload();
  await expect(heading(page, 'Why did you pick it up?')).toBeVisible();
  await expect(page.getByText('You put it down 30 minutes ago.')).toBeVisible();
});

test('ignores a screen that goes dark for a moment', async ({ page }) => {
  await open(page, {});
  await tap(page, 'Put my phone down');
  await show(page, 'hidden');
  await page.clock.fastForward(2000);
  await show(page, 'visible');
  await expect(heading(page, 'Lock your phone and turn it over')).toBeVisible();
  await expect.poll(async () => (await stored(page)).active.leftAt).toBeUndefined();
});

test('adds a check by hand and takes it back', async ({ page }) => {
  await open(page, {});
  await tap(page, 'Put my phone down');
  await tap(page, 'I checked it');
  await tap(page, 'Back');
  await tap(page, 'I checked it');
  await choose(page, 'I needed my phone');
  await expect(page.getByRole('status')).toContainText('1 check so far');
  await tap(page, 'Undo');
  await expect(page.getByRole('status')).toHaveText('');
  await tap(page, 'I’m finished');
  await choose(page, 'No');
  await expect(page.getByText('You did not check your phone.')).toBeVisible();
});

test('leaves the length out when a session was forgotten', async ({ page }) => {
  await open(page, {});
  await tap(page, 'Put my phone down');
  await away(page, 600);
  await tap(page, 'I finished a while ago');
  await choose(page, 'No');
  await expect(page.getByText('hour')).toHaveCount(0);
  expect((await stored(page)).sessions[0].end).toBeUndefined();
});

test('remembers an activity of their own', async ({ page }) => {
  await open(page, {});
  await tap(page, 'Something else');
  await page.getByLabel('What is it?').fill('Church');
  await tap(page, 'Add');
  await tap(page, 'Put my phone down');
  await expect(page.getByText('Church, since')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Church, since')).toBeVisible();
});

test('history compares activities by the hour', async ({ page }) => {
  await open(page, {
    sessions: [
      session('Work', 5, ['needed']),
      session('Studying', 2, ['nothing', 'nothing', 'waited', 'nothing']),
      session('Studying', 1, ['nothing', 'urgent'], true),
    ],
  });
  await tab(page, 'History');
  await expect(heading(page, '3 sessions. 1 had something urgent.')).toBeVisible();
  await expect(page.getByText('So far you check about 2 times an hour while studying, and 0.2 times at work.')).toBeVisible();
  await expect(page.locator('.bars li').first()).toHaveText('Just in case4');
  await page.getByRole('button', { name: /^Remove Work/ }).click();
  await expect(heading(page, '2 sessions. 1 had something urgent.')).toBeVisible();
  await expect(page.getByText('Spend an hour on two activities')).toBeVisible();
});

test('saves a copy and deletes everything', async ({ page }) => {
  await open(page, { sessions: [session('Work', 1)] });
  await tab(page, 'History');
  const [download] = await Promise.all([page.waitForEvent('download'), tap(page, 'Save a copy')]);
  expect(download.suggestedFilename()).toBe('just-in-case.json');
  await tap(page, 'Delete everything');
  await tap(page, 'Keep it');
  expect((await stored(page)).sessions).toHaveLength(1);
  await tap(page, 'Delete everything');
  await tap(page, 'Yes, delete it all');
  await expect(heading(page, 'Answer now, or can it wait?')).toBeVisible();
  expect(await stored(page)).toBeNull();
});

test('the phone’s back button moves between screens', async ({ page }) => {
  await open(page, {});
  await tab(page, 'People');
  await tap(page, 'Add Mom');
  await page.getByRole('link', { name: 'Set up my phone' }).click();
  await expect(heading(page, 'Set up your phone')).toBeVisible();
  await page.goBack();
  await expect(heading(page, 'Who gets through?')).toBeVisible();
  await page.goBack();
  await expect(heading(page, 'What are you putting your phone down for?')).toBeVisible();
});

test('people: add, change, remove, limit, and own words', async ({ page }) => {
  await open(page, {});
  await tab(page, 'People');
  await tap(page, '+ Someone else');
  await page.getByLabel('Their name').fill('Coach');
  await tap(page, 'Add');
  for (const name of ['Mom', 'Dad', 'Partner', 'Friend']) await tap(page, `Add ${name}`);
  await expect(page.getByText('That is the most you can add.')).toBeVisible();
  await tap(page, 'Remove Coach');
  await page.getByRole('group', { name: 'What gets Mom through' }).getByRole('button', { name: 'Any text or call' }).click();
  await page.getByLabel('What is an emergency to you?').fill('My mom calling');
  await tab(page, 'Start');
  await expect(page.getByText('Mom, Dad, Partner, and Friend. Phone not set up yet')).toBeVisible();
  await tap(page, 'Put my phone down');
  await tap(page, 'I’m finished');
  await expect(page.getByText('You said an emergency is: “My mom calling”')).toBeVisible();
});

const PEOPLE = [
  { name: 'Mom', via: 'any' },
  { name: 'Dad', via: 'call' },
  { name: 'Friend', via: 'twice' },
];

for (const [phone, expected] of [
  ['iPhone', ['and add Mom', 'Turn on Allow Repeated Calls', 'pick Dad, tap Edit, then Ringtone', 'tap “Just in Case” to turn it on']],
  ['Google Pixel', ['Create your own mode', 'Allow messages from Mom, and calls from Mom and Dad', 'Turn on Allow repeat callers', 'then “Just in Case” to turn it on']],
  ['Samsung Galaxy', ['search for Do not disturb', 'Allow messages from Mom, and calls from Mom and Dad', 'Turn on Repeat callers', 'tap Do not disturb to turn it on']],
]) {
  test(`${phone} steps match the people chosen`, async ({ page }) => {
    await open(page, { people: PEOPLE });
    await page.goto('./#setup');
    await tap(page, phone);
    for (const text of expected) await expect(page.locator('.steps').first()).toContainText(text);
    await expect(page.getByText('Lock your phone and ask Mom to text you. Did you hear it?')).toBeVisible();
    await tap(page, 'Yes, I heard it');
    await expect(heading(page, 'You can put your phone down now.')).toBeFocused();
    await expect(page.getByText('There is no just in case left to keep your screen on.')).toBeVisible();
    await page.getByRole('link', { name: 'Done' }).click();
    await tap(page, 'Put my phone down');
    await expect(page.getByText('Mom, Dad, and Friend can still get through.')).toBeVisible();
  });
}

test('changing who gets through asks for setup again', async ({ page }) => {
  await open(page, { people: PEOPLE, phone: 'galaxy', tested: JSON.stringify(['galaxy', PEOPLE]) });
  await tab(page, 'People');
  await expect(page.getByText('Your phone is set up')).toBeVisible();
  await tap(page, 'Remove Dad');
  await expect(page.getByRole('link', { name: 'Set up my phone' })).toBeVisible();
});

test('says so when nothing can be saved', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full');
    };
  });
  await open(page);
  await tap(page, 'Get started');
  await expect(page.getByRole('alert')).toContainText('not letting the app save');
  await tap(page, 'Put my phone down');
  await expect(heading(page, 'Lock your phone and turn it over')).toBeVisible();
});

test('works offline and contacts no other site', async ({ page, context, baseURL }) => {
  const outside = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL).origin) outside.push(request.url());
  });
  await page.goto('./');
  await tap(page, 'Get started');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(heading(page, 'What are you putting your phone down for?')).toBeVisible();
  expect(outside).toEqual([]);
});

for (const width of [320, 390, 834, 1280]) {
  test(`every screen fits ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 780 });
    const long = 'W'.repeat(20);
    const check = async (name) => {
      await expect(heading(page, name)).toBeVisible();
      const result = await page.evaluate(() => {
        scrollTo(0, document.documentElement.scrollHeight);
        const nav = document.querySelector('nav');
        const fixed = nav && getComputedStyle(nav).position === 'fixed';
        const bottom = fixed ? nav.getBoundingClientRect().top : innerHeight;
        const logo = document.querySelector('.brand').getBoundingClientRect().top;
        const answer = {
          sideways: document.documentElement.scrollWidth - innerWidth,
          footerHidden: document.querySelector('footer').firstChild.parentElement.getBoundingClientRect().top + 20 > bottom,
          logoGone: logo < 0 || logo > 60,
          small: [...document.querySelectorAll('button, nav a, a.main, a.text')].filter((e) => e.getBoundingClientRect().height < 43).length,
        };
        scrollTo(0, 0);
        return answer;
      });
      expect(result, String(name)).toEqual({ sideways: 0, footerHidden: false, logoGone: false, small: 0 });
    };

    await open(page, { activity: long, people: [{ name: long, via: 'any' }, ...PEOPLE], words: 'x'.repeat(120), sessions: [session(long, 2, ['nothing']), session('Work', 2, ['urgent'], true)] });
    await check('What are you putting your phone down for?');
    await tab(page, 'History');
    await check('2 sessions. 1 had something urgent.');
    await tab(page, 'People');
    await check('Who gets through?');
    await page.getByRole('link', { name: 'Set up my phone' }).click();
    for (const phone of ['iPhone', 'Google Pixel', 'Samsung Galaxy']) {
      await tap(page, phone);
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
      await check('Set up your phone');
    }
    await tap(page, 'Yes, I heard it');
    await check('You can put your phone down now.');
    await tab(page, 'Start');
    await page.getByRole('link', { name: 'How it works' }).click();
    await check('Answer now, or can it wait?');
    await tap(page, 'Get started');
    await tap(page, 'Put my phone down');
    await check('Lock your phone and turn it over');
    await away(page, 200);
    await check('Why did you pick it up?');
    await tap(page, 'I finished a while ago');
    await check('Did anything urgent come in?');
    await choose(page, 'Yes');
    await check('Something urgent came in.');
  });
}

test.describe('phone browsers', () => {
  const { defaultBrowserType, ...iPhone } = devices['iPhone 13'];
  test.use(iPhone);

  test('picks the phone it is running on', async ({ page }) => {
    await open(page, { people: PEOPLE });
    await page.goto('./#setup');
    await expect(page.getByRole('button', { name: 'iPhone' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Made for your phone')).toBeHidden();
  });
});
