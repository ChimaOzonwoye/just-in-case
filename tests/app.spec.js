import { readFileSync } from 'node:fs';
import { devices, expect, test } from '@playwright/test';

const MINUTE = 60_000;
const READY = { people: ['Mom'], phone: 'galaxy', tested: JSON.stringify(['galaxy', 'messages', 'Mom']) };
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
    }, JSON.stringify({ version: 3, welcomed: true, ...state }));
  }
  await page.goto('./');
}

let next = START - 90 * 24 * 60 * MINUTE;
const session = (activity, trips = [], needed = false, people = ['Mom']) => {
  next += 60 * MINUTE;
  return { activity, people, start: next, end: next + 45 * MINUTE, trips, needed };
};

test('first visit: one setup, then a phone that is out of reach', async ({ page }) => {
  await open(page);
  await expect(heading(page, 'Answer now, or can it wait?')).toBeVisible();
  await tap(page, 'Try it now');
  await expect(heading(page, 'What are you making time for?')).toBeFocused();
  await tap(page, 'Choose who can reach you');
  await tap(page, 'Mom');
  await tap(page, 'Done');
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Make sure you hear Mom')).toBeFocused();
  await tap(page, 'Samsung Galaxy');
  await tap(page, 'I heard it');
  await expect(heading(page, 'Now put your phone away')).toBeFocused();
  await expect(page.getByText('Turn on Do Not Disturb. Only Mom can get through.')).toBeVisible();
  await page.reload();
  await expect(heading(page, 'Now put your phone away')).toBeVisible();
});

test('after setup it takes one tap', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Now put your phone away')).toBeVisible();
});

test('a different person asks for setup again, and it can be skipped', async ({ page }) => {
  await open(page, READY);
  await choose(page, 'Who can reach you');
  await tap(page, 'Someone else');
  await page.getByLabel('Their name').fill('Ada');
  await tap(page, 'Add');
  await tap(page, 'Mom');
  await tap(page, 'Done');
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Make sure you hear Ada')).toBeVisible();
  await tap(page, 'Skip for now');
  await expect(page.getByText('can get through')).toHaveCount(0);
  await tap(page, 'I’m done');
  await expect(heading(page, 'Did Ada need you?')).toBeVisible();
});

test('several people can get through', async ({ page }) => {
  await open(page, READY);
  await choose(page, 'Who can reach you');
  await tap(page, 'Dad');
  await tap(page, 'Partner');
  await tap(page, 'Done');
  await expect(page.getByRole('button', { name: /Mom, Dad, Partner/ })).toBeFocused();
  const spills = await page.locator('.phone').evaluate((phone) => {
    const edge = phone.getBoundingClientRect();
    return [...phone.querySelectorAll('.avatar')].some((circle) => {
      const { left, right } = circle.getBoundingClientRect();
      return left < edge.left || right > edge.right;
    });
  });
  expect(spills).toBe(false);
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Make sure you hear Mom, Dad, and your partner')).toBeVisible();
  await expect(page.locator('.steps')).toContainText('ask Mom, Dad, and your partner to call and message you, one at a time.');
  await tap(page, 'iPhone');
  await expect(page.locator('.steps')).toContainText('and add Mom, Dad, and your partner.');
  await tap(page, 'I heard each one');
  await expect(page.getByText('Only Mom, Dad, and your partner can get through.')).toBeVisible();
  await away(page, 20);
  await choose(page, 'Just checking');
  await tap(page, 'I’m done');
  await expect(heading(page, 'Did Mom, Dad, or your partner need you?')).toBeVisible();
  await choose(page, 'Yes');
  await expect(heading(page, 'Someone needed you.')).toBeVisible();
});

test('choosing the same people in another order does not ask for setup again', async ({ page }) => {
  await open(page, { ...READY, people: ['Mom', 'Dad'], tested: JSON.stringify(['galaxy', 'messages', 'Dad', 'Mom']) });
  await choose(page, 'Who can reach you');
  await tap(page, 'Mom');
  await tap(page, 'Mom');
  await tap(page, 'Done');
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Now put your phone away')).toBeVisible();
});

test('keeps the person and history saved by the last version', async ({ page }) => {
  const old = { ...session('Work', [], true), person: 'Mom', people: undefined };
  await open(page, { ...READY, version: 2, people: undefined, person: 'Mom', sessions: [old, { ...old, start: old.start + 1, person: '' }] });
  await tab(page, 'History');
  await expect(heading(page, 'Someone needed you 2 of 2 times.')).toBeVisible();
  await expect(page.getByText('Mom needed you.')).toBeVisible();
  await tab(page, 'Start');
  await tap(page, 'Put my phone away');
  await expect(page.getByText('Only Mom can get through.')).toBeVisible();
});

test('asks for setup again when the last test covered calls but not messages', async ({ page }) => {
  await open(page, { ...READY, tested: JSON.stringify(['galaxy', 'Mom']) });
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Make sure you hear Mom')).toBeVisible();
});

test('no one: nothing to set up', async ({ page }) => {
  await open(page, {});
  await tap(page, 'Choose who can reach you');
  await tap(page, 'No one');
  await tap(page, 'Done');
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Now put your phone away')).toBeVisible();
  await expect(page.getByText('ringer')).toHaveCount(0);
  await tap(page, 'I’m done');
  await expect(heading(page, 'Did anyone need you?')).toBeVisible();
  await choose(page, 'Yes');
  await expect(heading(page, 'Someone needed you.')).toBeVisible();
});

test('asks what brought them back, and answers the question at the end', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Put my phone away');
  await away(page, 20);
  await expect(heading(page, 'What brought you back?')).toBeFocused();
  await expect(page.getByText('You left your phone alone for 20 minutes.')).toBeVisible();
  await choose(page, 'Just checking');
  await expect(heading(page, 'Now put it away again')).toBeFocused();
  await away(page, 10);
  await choose(page, 'I needed my phone');
  await away(page, 35);
  await tap(page, 'I’m done');
  await expect(heading(page, 'Did Mom need you?')).toBeFocused();
  await choose(page, 'No');
  await expect(heading(page, 'It could wait.')).toBeFocused();
  await expect(page.getByText('Studying, 1 hour 5 minutes')).toBeVisible();
  await expect(page.getByText('You went back twice, once just to check.')).toBeVisible();
  await tap(page, 'See your history');
  await expect(heading(page, 'Mom needed you 0 of 1 time.')).toBeVisible();
});

test('does not ask again when they already said someone needed them', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Put my phone away');
  await away(page, 5);
  await choose(page, 'Mom needed me');
  await tap(page, 'I’m done');
  await expect(heading(page, 'Mom needed you.')).toBeVisible();
});

test('still asks when the phone closed the page', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Put my phone away');
  await show(page, 'hidden');
  await page.clock.fastForward(30 * MINUTE);
  await page.reload();
  await expect(heading(page, 'What brought you back?')).toBeVisible();
  await expect(page.getByText('alone for 30 minutes')).toBeVisible();
});

test('ignores a screen that goes dark for a moment', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Put my phone away');
  await show(page, 'hidden');
  await page.clock.fastForward(2000);
  await show(page, 'visible');
  await expect(heading(page, 'Now put your phone away')).toBeVisible();
  await expect.poll(async () => (await stored(page)).active.leftAt).toBeUndefined();
});

test('leaves the length out when a session was forgotten', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Put my phone away');
  await away(page, 600);
  await tap(page, 'I was done a while ago');
  await choose(page, 'No');
  await expect(page.getByText('You left your phone alone the whole time.')).toBeVisible();
  expect((await stored(page)).sessions[0].end).toBeUndefined();
});

test('remembers an activity of their own', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Other');
  await page.getByLabel('Give it a name').fill('Church');
  await tap(page, 'Add');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Church' })).toHaveAttribute('aria-pressed', 'true');
});

test('history answers how often, and compares activities', async ({ page }) => {
  await open(page, {
    sessions: [
      session('Work'),
      session('Work', ['needed']),
      session('Work', ['habit']),
      session('Studying', ['habit', 'habit']),
      session('Studying', ['habit']),
      session('Studying', ['person'], true),
    ],
  });
  await tab(page, 'History');
  await expect(heading(page, 'Mom needed you 1 of 6 times.')).toBeVisible();
  await expect(page.getByText('You went back just to check 2 of 3 times while studying, and 1 of 3 times at work.')).toBeVisible();
  await expect(page.locator('.dots i[data-needed="true"]')).toHaveCount(1);
  await page.getByRole('button', { name: /^Remove Studying/ }).first().click();
  await expect(heading(page, 'Mom needed you 0 of 5 times.')).toBeVisible();
  await tap(page, 'Undo');
  await expect(heading(page, 'Mom needed you 1 of 6 times.')).toBeVisible();
  await page.getByRole('button', { name: /^Remove Studying/ }).first().click();
  await expect(page.getByText('You went back just to check')).toHaveCount(0);
});

test('history with more than one person names no one', async ({ page }) => {
  await open(page, { sessions: [session('Work', [], true), session('Work', [], false, ['Dad'])] });
  await tab(page, 'History');
  await expect(heading(page, 'Someone needed you 1 of 2 times.')).toBeVisible();
});

test('saves a copy and deletes everything', async ({ page }) => {
  await open(page, { sessions: [session('Work')] });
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

test('the person sheet takes focus, closes without changing anything, and links to setup', async ({ page }) => {
  await open(page, READY);
  const row = page.getByRole('button', { name: /^Who can reach you/ });
  for (const close of [() => page.keyboard.press('Escape'), () => tap(page, 'Close'), () => page.mouse.click(20, 20)]) {
    await row.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.evaluate(() => !!document.activeElement.closest('dialog'))).toBe(true);
    await close();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(row).toBeFocused();
  }
  await row.click();
  await page.getByRole('link', { name: 'Check how Mom gets through' }).click();
  await expect(heading(page, 'Make sure you hear Mom')).toBeVisible();
});

test('a session is saved the moment it starts, before the screen finishes moving', async ({ page }) => {
  await open(page, READY);
  const active = await page.evaluate(() => {
    [...document.querySelectorAll('button')].find((button) => button.textContent === 'Put my phone away').click();
    return JSON.parse(localStorage.getItem('just-in-case')).active;
  });
  expect(active.people).toEqual(['Mom']);
});

test('quick taps between tabs end on the last one', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page, READY);
  await page.evaluate(() => {
    const [start, history] = document.querySelectorAll('nav a');
    for (const link of [history, start, history]) link.click();
  });
  await expect(heading(page, 'How often can it wait?')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.move)).toBeUndefined();
  expect(errors).toEqual([]);
});

test('data from an earlier version starts fresh instead of breaking', async ({ page }) => {
  await open(page, { version: undefined, people: [], sessions: [{ activity: 'Work', start: 1, checks: [] }] });
  await expect(heading(page, 'Answer now, or can it wait?')).toBeVisible();
});

test('the phone’s back button moves between screens', async ({ page }) => {
  await open(page, { people: ['Mom'] });
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Make sure you hear Mom')).toBeVisible();
  await page.goBack();
  await expect(heading(page, 'What are you making time for?')).toBeVisible();
});

for (const [phone, expected] of [
  ['iPhone', ['Allow Notifications From, and add Mom', 'tap “Just in Case” to turn it on']],
  ['Google Pixel', ['Create your own mode', 'Allow calls and messages from Mom', 'then “Just in Case” to turn it on']],
  ['Samsung Galaxy', ['search for Do Not Disturb', 'Allow calls and messages from Mom', 'tap Do Not Disturb to turn it on']],
]) {
  test(`${phone} steps let only their calls and messages through`, async ({ page }) => {
    await open(page, { people: ['Mom'] });
    await tap(page, 'Put my phone away');
    await tap(page, phone);
    for (const text of [...expected, 'ask Mom to call']) await expect(page.locator('.steps')).toContainText(text);
  });
}

test('android download: offered during setup, and the file is a real app', async ({ page }) => {
  await open(page, { people: ['Mom'] });
  await tap(page, 'Put my phone away');
  await tap(page, 'iPhone');
  await expect(page.getByRole('link', { name: /Skip these steps/ })).toHaveCount(0);
  await tap(page, 'Samsung Galaxy');
  await page.getByRole('link', { name: /Skip these steps/ }).click();
  await expect(heading(page, 'Get the Android app')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download for Android' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('just-in-case.apk');
  const file = readFileSync(await download.path());
  expect(file.subarray(0, 2).toString()).toBe('PK');
  expect(file.includes('AndroidManifest.xml')).toBe(true);
});

test('android download: the scanned link opens straight to it, even on a first visit', async ({ page }) => {
  await page.goto('./#android');
  await expect(heading(page, 'Get the Android app')).toBeVisible();
  for (const width of [320, 390, 834, 1280]) {
    await page.setViewportSize({ width, height: 780 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(heading(page, 'Answer now, or can it wait?')).toBeVisible();
});

test('says so when nothing can be saved', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full');
    };
  });
  await open(page);
  await tap(page, 'Try it now');
  await expect(page.getByRole('alert')).toContainText('isn’t saving this');
  await tap(page, 'Choose who can reach you');
  await tap(page, 'No one');
  await tap(page, 'Done');
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Now put your phone away')).toBeVisible();
});

test('works offline and contacts no other site', async ({ page, context, baseURL }) => {
  const outside = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL).origin) outside.push(request.url());
  });
  await page.goto('./');
  await tap(page, 'Try it now');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(heading(page, 'What are you making time for?')).toBeVisible();
  expect(outside).toEqual([]);
});

// Stands in for the Android app, which offers the page these same calls.
async function android(page, given = {}) {
  await page.addInitScript((start) => {
    const status = { dnd: true, contacts: true, notifications: true, people: ['Mom'], active: false, quiet: false, muted: false, problem: null, ...start };
    const fresh = { rang: [], wrote: [], silenced: 0, unlocks: 0 };
    window.fake = { status, report: fresh, log: [] };
    fake.set = (change, report) => {
      Object.assign(status, change);
      fake.report = { ...fake.report, ...report };
      dispatchEvent(new Event('phone'));
    };
    window.JustInCase = {
      status: () => JSON.stringify(status),
      report: () => JSON.stringify(fake.report),
      allow: (what) => fake.set({ [what]: true }),
      add: (name) => fake.set({ people: [...status.people, name] }),
      pick: () => fake.set({ people: [...status.people, 'Ada'] }),
      start: (people, activity) => {
        fake.log.push(`start ${people} ${activity}`);
        fake.report = fresh;
        fake.set({ active: true, quiet: status.dnd });
      },
      stop: () => {
        fake.log.push('stop');
        fake.set({ active: false, quiet: false });
      },
      save: () => fake.log.push('save'),
      forget: () => fake.set({ people: [] }),
      tint: () => {},
    };
  }, given);
}
const fake = (page, change, report) => page.evaluate(([a, b]) => window.fake.set(a, b), [change, report]);
const log = (page) => page.evaluate(() => window.fake.log);
const ANDROID = { people: ['Mom'], tested: JSON.stringify(['android', 'messages', 'Mom']) };

test('android: allows, tests with a real call, then turns everything on itself', async ({ page }) => {
  await android(page, { dnd: false, contacts: false, notifications: false, people: [] });
  await open(page, {});
  await tap(page, 'Choose who can reach you');
  await expect(page.getByRole('button', { name: 'Mom' })).toHaveCount(0);
  await tap(page, 'Add from contacts');
  await expect(page.getByRole('button', { name: 'Ada', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await tap(page, 'Done');
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Make sure you hear Ada')).toBeVisible();
  for (const what of ['Recognize their calls', 'Recognize their messages', 'Silence everything else']) {
    await tap(page, `Allow: ${what}`);
  }
  await tap(page, 'Start the test');
  await expect(page.getByText('Waiting for Ada to call or message.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'I heard it' })).toBeDisabled();
  await fake(page, {}, { rang: ['Ada'] });
  await expect(page.getByText('Ada got through. Did you hear it?')).toBeVisible();
  await tap(page, 'I heard it');
  await expect(page.getByText('You’ll still hear calls and messages from Ada.')).toBeVisible();
  expect(await log(page)).toEqual(['start ["Ada"] Test', 'start ["Ada"] Studying']);
});

test('android: reports what happened and puts the phone back', async ({ page }) => {
  await android(page);
  await open(page, ANDROID);
  await tap(page, 'Put my phone away');
  await expect(page.getByText('Do Not Disturb is on.')).toBeVisible();
  await expect(page.getByText('Turn on')).toHaveCount(0);
  await fake(page, {}, { rang: [], silenced: 2, unlocks: 4 });
  await away(page, 30);
  await choose(page, 'Just checking');
  await tap(page, 'I’m done');
  await expect(page.getByText('Nothing from Mom. 2 other calls stayed quiet. Check your calls and messages first.')).toBeVisible();
  await choose(page, 'No');
  await expect(page.getByText('You also unlocked your phone twice without coming here.')).toBeVisible();
  await expect(page.getByText('Your phone is back to how it was.')).toBeVisible();
  expect(await log(page)).toEqual(['start ["Mom"] Studying', 'stop']);
  expect((await stored(page)).sessions[0]).toMatchObject({ silenced: 2, unlocks: 4 });
});

test('android: says so when the phone is fully silent, or access is missing', async ({ page }) => {
  await android(page);
  await open(page, ANDROID);
  await tap(page, 'Put my phone away');
  await fake(page, { muted: true });
  await expect(page.getByText('Your phone is set to total silence')).toBeVisible();
  await fake(page, { muted: false, notifications: false });
  await expect(page.getByText('You’ll still hear phone calls from Mom.')).toBeVisible();
  await fake(page, { quiet: false });
  await expect(page.getByText('Turn on Do Not Disturb.')).toBeVisible();
});

test('android: deleting everything also forgets the picked contacts', async ({ page }) => {
  await android(page);
  await open(page, { ...ANDROID, sessions: [session('Work')] });
  await tab(page, 'History');
  await expect(page.getByText('Your history lives only on this phone.')).toBeVisible();
  await tap(page, 'Delete everything');
  await tap(page, 'Yes, delete it all');
  await tap(page, 'Try it now');
  await tap(page, 'Choose who can reach you');
  await expect(page.getByRole('button', { name: 'Mom' })).toHaveCount(0);
});

test('android: adds someone by username, and hears their message', async ({ page }) => {
  await android(page);
  await open(page, {});
  await tap(page, 'Choose who can reach you');
  await tap(page, 'Add by username');
  await page.getByLabel('Name or username, as it shows on their messages').fill('@ada.codes');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: '@ada.codes', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await tap(page, 'Done');
  await tap(page, 'Put my phone away');
  await tap(page, 'Start the test');
  await fake(page, {}, { wrote: ['@ada.codes'] });
  await expect(page.getByText('@ada.codes got through. Did you hear it?')).toBeVisible();
  await tap(page, 'I heard it');
  await fake(page, {}, { wrote: ['@ada.codes'] });
  await away(page, 30);
  await tap(page, 'I’m done');
  await expect(page.getByText('@ada.codes sent a message.')).toBeVisible();
});

test('android: helps when Android holds back notification access', async ({ page }) => {
  await android(page, { notifications: false });
  await open(page, { people: ['Mom'] });
  await tap(page, 'Put my phone away');
  await expect(page.getByText('Allow restricted settings')).toHaveCount(0);
  await page.evaluate(() => (window.JustInCase.allow = (what) => window.fake.log.push(what)));
  await tap(page, 'Allow: Recognize their messages');
  await expect(page.getByText('Allow restricted settings')).toBeVisible();
  await tap(page, 'Open app settings');
  expect((await log(page)).slice(-2)).toEqual(['notifications', 'unlock']);
});

test('android: shows a phone problem, and the buttons still work', async ({ page }) => {
  await android(page, { problem: 'rule: IllegalArgumentException' });
  await open(page, { people: ['Mom'] });
  await tap(page, 'Put my phone away');
  await expect(page.getByText('Your phone reported a problem: rule')).toBeVisible();
  await tap(page, 'Skip for now');
  await expect(heading(page, 'Now put your phone away')).toBeVisible();
});

test('android: every screen fits a small phone', async ({ page }) => {
  await android(page, { dnd: false, contacts: false, notifications: false });
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, { people: ['Mom'] });
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await tap(page, 'Put my phone away');
  await expect(heading(page, 'Make sure you hear Mom')).toBeVisible();
  await fits();
  await fake(page, { dnd: true, contacts: true, notifications: true });
  await fits();
  await tap(page, 'Start the test');
  await fits();
});

test('android: never leaves the phone silenced by accident', async ({ page }) => {
  await android(page, { active: true, quiet: true });
  await open(page, { people: ['Mom'] });
  await expect.poll(() => log(page)).toEqual(['stop']);
  await tap(page, 'Put my phone away');
  await tap(page, 'Start the test');
  await page.goBack();
  await expect(heading(page, 'What are you making time for?')).toBeVisible();
  await expect.poll(() => log(page)).toEqual(['stop', 'start ["Mom"] Test', 'stop']);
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
        const bottom = nav && getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect().top : innerHeight;
        const logo = document.querySelector('.brand').getBoundingClientRect().top;
        const answer = {
          sideways: document.documentElement.scrollWidth - innerWidth,
          endHidden: document.querySelector('main').lastElementChild.getBoundingClientRect().bottom > bottom,
          logoGone: logo < 0 || logo > 60,
          small: [...document.querySelectorAll('button, nav a, a.main, a.text')].filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 43).length,
        };
        scrollTo(0, 0);
        return answer;
      });
      expect(result, String(name)).toEqual({ sideways: 0, endHidden: false, logoGone: false, small: 0 });
    };

    await open(page, { activity: long, people: [long, 'Mom', 'Dad', 'Partner'] });
    await check('What are you making time for?');
    await tab(page, 'History');
    await check('How often can it wait?');
    await tab(page, 'Start');
    await page.getByRole('link', { name: 'How it works' }).click();
    await check('Answer now, or can it wait?');
    await tap(page, 'Try it now');
    await tap(page, 'Put my phone away');
    for (const phone of ['iPhone', 'Google Pixel', 'Samsung Galaxy']) {
      await tap(page, phone);
      await check(`Make sure you hear ${long}, Mom, Dad, and your partner`);
    }
    await tap(page, 'I heard each one');
    await check('Now put your phone away');
    await away(page, 200);
    await check('What brought you back?');
    await tap(page, 'I was done a while ago');
    await check(`Did ${long}, Mom, Dad, or your partner need you?`);
    await choose(page, 'Yes');
    await check('Someone needed you.');
    await tap(page, 'See your history');
    await check('Someone needed you 1 of 1 time.');
  });
}

test.describe('phone browsers', () => {
  const { defaultBrowserType, ...iPhone } = devices['iPhone 13'];
  test.use(iPhone);

  test('picks the phone it is running on', async ({ page }) => {
    await open(page, { people: ['Mom'] });
    await expect(page.getByText('Any phone')).toBeHidden();
    await tap(page, 'Put my phone away');
    await expect(page.getByRole('button', { name: 'iPhone' })).toHaveAttribute('aria-pressed', 'true');
    await page.goto('./#android');
    await expect(page.getByText('This one is for Android phones only.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download for Android' })).toHaveCount(0);
  });
});
