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
  await expect(heading(page, 'No more “just in case.”')).toBeVisible();
  await tap(page, 'Get started');
  await expect(heading(page, 'What are you making time for?')).toBeFocused();
  await tap(page, 'Pick your people');
  await tap(page, 'Mom');
  await tap(page, 'Done');
  await tap(page, 'Start session');
  await expect(heading(page, 'Let Mom')).toBeFocused();
  await tap(page, 'Samsung Galaxy');
  await tap(page, 'Start session');
  await expect(heading(page, 'Your phone can be put down now.')).toBeFocused();
  await expect(page.getByText('If Mom calls or messages you, you’ll be notified.')).toBeVisible();
  await page.reload();
  await expect(heading(page, 'Your phone can be put down now.')).toBeVisible();
});

test('after setup it takes one tap', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Start session');
  await expect(heading(page, 'Your phone can be put down now.')).toBeVisible();
});

test('a different person asks for setup again, and it can be skipped', async ({ page }) => {
  await open(page, READY);
  await choose(page, 'Can always reach you');
  await tap(page, 'Someone else');
  await page.getByLabel('Name', { exact: true }).fill('Ada');
  await tap(page, 'Add');
  await tap(page, 'Mom');
  await tap(page, 'Done');
  await tap(page, 'Start session');
  await expect(heading(page, 'Let Ada')).toBeVisible();
  await tap(page, 'Start without this');
  await tap(page, 'End session');
  await expect(heading(page, 'Did Ada need you?')).toBeVisible();
});

test('several people can get through', async ({ page }) => {
  await open(page, READY);
  await choose(page, 'Can always reach you');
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
  await tap(page, 'Start session');
  await expect(heading(page, 'Let Mom, Dad, and your partner')).toBeVisible();
  await tap(page, 'iPhone');
  await expect(page.locator('.steps')).toContainText('and add Mom, Dad, and your partner.');
  await tap(page, 'Start session');
  await expect(page.getByText('If Mom, Dad, or your partner calls or messages you, you’ll be notified.')).toBeVisible();
  await away(page, 20);
  await choose(page, 'Just checking');
  await tap(page, 'End session');
  await expect(heading(page, 'Did Mom, Dad, or your partner need you?')).toBeVisible();
  await choose(page, 'It couldn’t wait');
  await expect(heading(page, 'Someone needed you.')).toBeVisible();
});

test('choosing the same people in another order does not ask for setup again', async ({ page }) => {
  await open(page, { ...READY, people: ['Mom', 'Dad'], tested: JSON.stringify(['galaxy', 'messages', 'Dad', 'Mom']) });
  await choose(page, 'Can always reach you');
  await tap(page, 'Mom');
  await tap(page, 'Mom');
  await tap(page, 'Done');
  await tap(page, 'Start session');
  await expect(heading(page, 'Your phone can be put down now.')).toBeVisible();
});

test('keeps the person and history saved by the last version', async ({ page }) => {
  const old = { ...session('Work', [], true), person: 'Mom', people: undefined };
  await open(page, { ...READY, version: 2, people: undefined, person: 'Mom', sessions: [old, { ...old, start: old.start + 1, person: '' }] });
  await tab(page, 'History');
  await expect(heading(page, 'Someone needed you 2 of 2 times.')).toBeVisible();
  await expect(page.getByText('Mom needed you.')).toBeVisible();
  await tab(page, 'Start');
  await tap(page, 'Start session');
  await expect(page.getByText('If Mom calls or messages you, you’ll be notified.')).toBeVisible();
});

test('asks for setup again when the last test covered calls but not messages', async ({ page }) => {
  await open(page, { ...READY, tested: JSON.stringify(['galaxy', 'Mom']) });
  await tap(page, 'Start session');
  await expect(heading(page, 'Let Mom')).toBeVisible();
});

test('no one: nothing to set up', async ({ page }) => {
  await open(page, {});
  await tap(page, 'Pick your people');
  await tap(page, 'No one');
  await tap(page, 'Done');
  await tap(page, 'Start session');
  await expect(heading(page, 'Your phone can be put down now.')).toBeVisible();
  await expect(page.getByText('sound up')).toHaveCount(0);
  await tap(page, 'End session');
  await expect(heading(page, 'Did anyone need you?')).toBeVisible();
  await choose(page, 'It couldn’t wait');
  await expect(heading(page, 'Someone needed you.')).toBeVisible();
});

test('asks what brought them back, and answers the question at the end', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Start session');
  await away(page, 20);
  await expect(heading(page, 'What brought you back?')).toBeFocused();
  await expect(page.getByText('You were away from your phone for 20 minutes.')).toBeVisible();
  await choose(page, 'Just checking');
  await expect(heading(page, 'Put it back down.')).toBeFocused();
  await away(page, 10);
  await choose(page, 'Something else');
  await away(page, 35);
  await tap(page, 'End session');
  await expect(heading(page, 'Did Mom need you?')).toBeFocused();
  await choose(page, 'It could wait');
  await expect(heading(page, 'It could wait.')).toBeFocused();
  await expect(page.getByText('Studying, 1 hour 5 minutes')).toBeVisible();
  await expect(page.getByText('You picked up your phone twice, once just to check.')).toBeVisible();
  await tap(page, 'View history');
  await expect(heading(page, 'Mom needed you 0 of 1 time.')).toBeVisible();
});

test('does not ask again when they already said someone needed them', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Start session');
  await away(page, 5);
  await choose(page, 'Mom needed you');
  await tap(page, 'End session');
  await expect(heading(page, 'Mom needed you.')).toBeVisible();
});

test('still asks when the phone closed the page', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Start session');
  await show(page, 'hidden');
  await page.clock.fastForward(30 * MINUTE);
  await page.reload();
  await expect(heading(page, 'What brought you back?')).toBeVisible();
  await expect(page.getByText('away from your phone for 30 minutes')).toBeVisible();
});

test('ignores a screen that goes dark for a moment', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Start session');
  await show(page, 'hidden');
  await page.clock.fastForward(2000);
  await show(page, 'visible');
  await expect(heading(page, 'Your phone can be put down now.')).toBeVisible();
  await expect.poll(async () => (await stored(page)).active.leftAt).toBeUndefined();
});

test('leaves the length out when a session was forgotten', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Start session');
  await away(page, 600);
  await tap(page, 'I finished a while ago');
  await choose(page, 'It could wait');
  await expect(page.getByText('You didn’t pick up your phone once.')).toBeVisible();
  expect((await stored(page)).sessions[0].end).toBeUndefined();
});

test('remembers an activity of their own', async ({ page }) => {
  await open(page, READY);
  await tap(page, 'Other');
  await page.getByLabel('Name', { exact: true }).fill('Church');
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
  await expect(page.getByText('You picked up your phone just to check 2 of 3 times while studying, and 1 of 3 times at work.')).toBeVisible();
  await expect(page.locator('.dots i[data-needed="true"]')).toHaveCount(1);
  await page.getByRole('button', { name: /^Remove Studying/ }).first().click();
  await expect(heading(page, 'Mom needed you 0 of 5 times.')).toBeVisible();
  await tap(page, 'Undo');
  await expect(heading(page, 'Mom needed you 1 of 6 times.')).toBeVisible();
  await page.getByRole('button', { name: /^Remove Studying/ }).first().click();
  await expect(page.getByText('You picked up your phone just to check')).toHaveCount(0);
});

test('a long history opens with the latest sessions', async ({ page }) => {
  await open(page, { sessions: Array.from({ length: 40 }, () => session('Work')) });
  await tab(page, 'History');
  await expect(page.locator('.rows li')).toHaveCount(30);
  await tap(page, 'Show older sessions');
  await expect(page.locator('.rows li')).toHaveCount(40);
  await expect(page.getByRole('button', { name: 'Show older sessions' })).toHaveCount(0);
});

test('history with more than one person names no one', async ({ page }) => {
  await open(page, { sessions: [session('Work', [], true), session('Work', [], false, ['Dad'])] });
  await tab(page, 'History');
  await expect(heading(page, 'Someone needed you 1 of 2 times.')).toBeVisible();
});

test('saves a copy and deletes everything', async ({ page }) => {
  await open(page, { sessions: [session('Work')] });
  await tab(page, 'History');
  const [download] = await Promise.all([page.waitForEvent('download'), tap(page, 'Export')]);
  expect(download.suggestedFilename()).toBe('just-in-case.json');
  await tap(page, 'Delete history');
  await tap(page, 'Cancel');
  expect((await stored(page)).sessions).toHaveLength(1);
  await tap(page, 'Delete history');
  await tap(page, 'Delete');
  await expect(heading(page, 'No more “just in case.”')).toBeVisible();
  expect(await stored(page)).toBeNull();
});

test('the person sheet takes focus, closes without changing anything, and links to setup', async ({ page }) => {
  await open(page, READY);
  const row = page.getByRole('button', { name: /^Can always reach you/ });
  for (const close of [() => page.keyboard.press('Escape'), () => tap(page, 'Close'), () => page.mouse.click(20, 20)]) {
    await row.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.evaluate(() => !!document.activeElement.closest('dialog'))).toBe(true);
    await close();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(row).toBeFocused();
  }
  await row.click();
  await page.getByRole('link', { name: 'See the setup steps' }).click();
  await expect(heading(page, 'Let Mom')).toBeVisible();
});

test('a session is saved the moment it starts, before the screen finishes moving', async ({ page }) => {
  await open(page, READY);
  const active = await page.evaluate(() => {
    [...document.querySelectorAll('button')].find((button) => button.textContent === 'Start session').click();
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
  await expect(heading(page, 'No more “just in case.”')).toBeVisible();
});

test('the phone’s back button moves between screens', async ({ page }) => {
  await open(page, { people: ['Mom'] });
  await tap(page, 'Start session');
  await expect(heading(page, 'Let Mom')).toBeVisible();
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
    await tap(page, 'Start session');
    await tap(page, phone);
    for (const text of expected) await expect(page.locator('.steps')).toContainText(text);
  });
}

test('android download: offered during setup, and the file is a real app', async ({ page }) => {
  await open(page, { people: ['Mom'] });
  await tap(page, 'Start session');
  await tap(page, 'iPhone');
  await expect(page.getByRole('link', { name: /Skip the setup/ })).toHaveCount(0);
  await tap(page, 'Samsung Galaxy');
  await page.getByRole('link', { name: /Skip the setup/ }).click();
  await expect(heading(page, 'Just in Case for Android')).toBeVisible();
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
  await expect(heading(page, 'Just in Case for Android')).toBeVisible();
  for (const width of [320, 390, 834, 1280]) {
    await page.setViewportSize({ width, height: 780 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(heading(page, 'No more “just in case.”')).toBeVisible();
});

test('says so when nothing can be saved', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full');
    };
  });
  await open(page);
  await tap(page, 'Get started');
  await expect(page.getByRole('alert')).toContainText('isn’t saving your history');
  await tap(page, 'Pick your people');
  await tap(page, 'No one');
  await tap(page, 'Done');
  await tap(page, 'Start session');
  await expect(heading(page, 'Your phone can be put down now.')).toBeVisible();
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
      hear: () => fake.log.push('hear'),
      start: (people, activity) => {
        fake.log.push(`start ${people} ${activity}`);
        fake.report = fresh;
        fake.set({ active: true, quiet: status.dnd && !status.problem });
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
const down = (page) => expect(heading(page, 'Your phone can be put down now.')).toBeVisible();

test('android: allows once, then every session is one tap', async ({ page }) => {
  await android(page, { dnd: false, contacts: false, notifications: false, people: [] });
  await open(page, {});
  await tap(page, 'Pick your people');
  await expect(page.getByRole('button', { name: 'Mom' })).toHaveCount(0);
  await tap(page, 'Choose from contacts');
  await expect(page.getByRole('button', { name: 'Ada', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await tap(page, 'Done');
  await tap(page, 'Start session');
  await expect(heading(page, 'Let Ada through')).toBeVisible();
  for (const what of ['Contacts and calls', 'Notifications', 'Do Not Disturb']) await tap(page, `Allow ${what}`);
  await expect(heading(page, 'You’re all set')).toBeVisible();
  await tap(page, 'Play the alert sound');
  await tap(page, 'Start session');
  await down(page);
  await expect(page.getByText('If Ada calls or messages you, you’ll be notified.')).toBeVisible();
  await expect(page.getByText('Turn on')).toHaveCount(0);
  await tap(page, 'End session');
  await tap(page, 'Done');
  await tap(page, 'Start session');
  await down(page);
  expect(await log(page)).toEqual(['hear', 'start ["Ada"] Studying', 'stop', 'start ["Ada"] Studying']);
});

test('android: asks nothing at the end when no one reached out', async ({ page }) => {
  await android(page);
  await open(page, { people: ['Mom'] });
  await tap(page, 'Start session');
  await fake(page, {}, { silenced: 2, unlocks: 4 });
  await away(page, 30);
  await choose(page, 'Just checking');
  await tap(page, 'End session');
  await expect(heading(page, 'It could wait.')).toBeVisible();
  await expect(page.getByText('Nothing from Mom. 2 other calls stayed quiet.')).toBeVisible();
  await expect(page.getByText('You also unlocked your phone twice without opening Just in Case.')).toBeVisible();
  await expect(page.getByText('Just in Case is off. Your notifications are back to normal.')).toBeVisible();
  expect((await stored(page)).sessions[0]).toMatchObject({ needed: false, silenced: 2, unlocks: 4 });
});

test('android: adds someone by username, and asks about their message', async ({ page }) => {
  await android(page);
  await open(page, {});
  await tap(page, 'Pick your people');
  await tap(page, 'Add by name or username');
  await page.getByLabel('Name or username').fill('@ada.codes');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: '@ada.codes', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await tap(page, 'Done');
  await tap(page, 'Start session');
  await fake(page, {}, { wrote: ['@ada.codes'] });
  await tap(page, 'End session');
  await expect(heading(page, 'Did @ada.codes need you?')).toBeVisible();
  await expect(page.getByText('@ada.codes messaged you.')).toBeVisible();
});

test('android: says so when the phone is fully silent, or access is missing', async ({ page }) => {
  await android(page);
  await open(page, { people: ['Mom'] });
  await tap(page, 'Start session');
  await fake(page, { muted: true });
  await expect(page.getByText('Your phone is on total silence')).toBeVisible();
  await fake(page, { muted: false, notifications: false });
  await expect(page.getByText('If Mom calls, you’ll be notified.')).toBeVisible();
  await tap(page, 'End session');
  await expect(heading(page, 'Did Mom need you?')).toBeVisible();
});

test('android: says so when the phone refuses, and still starts', async ({ page }) => {
  await android(page, { problem: 'rule: SecurityException' });
  await open(page, { people: ['Mom'] });
  await tap(page, 'Start session');
  await down(page);
  await expect(page.getByText('It couldn’t turn on by itself (rule: SecurityException).')).toBeVisible();
});

test('android: helps when Android holds back notification access', async ({ page }) => {
  await android(page, { notifications: false });
  await open(page, { people: ['Mom'] });
  await tap(page, 'Start session');
  await expect(page.getByText('Allow restricted settings')).toHaveCount(0);
  await page.evaluate(() => (window.JustInCase.allow = (what) => window.fake.log.push(what)));
  await tap(page, 'Allow Notifications');
  await expect(page.getByText('Allow restricted settings')).toBeVisible();
  await tap(page, 'Open app settings');
  expect(await log(page)).toEqual(['notifications', 'unlock']);
});

test('android: coming back later finds the same session', async ({ page }) => {
  await android(page, { active: true, quiet: true });
  await open(page, { people: ['Mom'], active: { activity: 'Work', people: ['Mom'], start: START - 20 * MINUTE, trips: [], leftAt: START - 15 * MINUTE } });
  await expect(heading(page, 'What brought you back?')).toBeVisible();
  await expect(page.getByText('You were away from your phone for 15 minutes.')).toBeVisible();
  expect(await log(page)).toEqual([]);
});

test('android: never leaves the phone silenced by accident', async ({ page }) => {
  await android(page, { active: true, quiet: true });
  await open(page, { people: ['Mom'] });
  await expect.poll(() => log(page)).toEqual(['stop']);
});

test('android: deleting everything also forgets the picked contacts', async ({ page }) => {
  await android(page);
  await open(page, { people: ['Mom'], sessions: [session('Work')] });
  await tab(page, 'History');
  await expect(page.getByText('Saved only on this phone.')).toBeVisible();
  await tap(page, 'Delete history');
  await tap(page, 'Delete');
  await tap(page, 'Get started');
  await tap(page, 'Pick your people');
  await expect(page.getByRole('button', { name: 'Mom' })).toHaveCount(0);
});

test('android: every screen fits a small phone', async ({ page }) => {
  await android(page, { dnd: false, contacts: false, notifications: false });
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, { people: ['Mom'] });
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await tap(page, 'Start session');
  await expect(heading(page, 'Let Mom through')).toBeVisible();
  await fits();
  await fake(page, { dnd: true, contacts: true, notifications: true });
  await expect(heading(page, 'You’re all set')).toBeVisible();
  await fits();
  await tap(page, 'Start session');
  await down(page);
  await fits();
});

test('the name at the top is not a button', async ({ page }) => {
  await open(page, READY);
  await expect(page.locator('header .brand')).not.toHaveAttribute('href');
  await expect(page.getByRole('link', { name: 'Just in Case' })).toHaveCount(0);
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
    await check('No more “just in case.”');
    await tap(page, 'Get started');
    await tap(page, 'Start session');
    for (const phone of ['iPhone', 'Google Pixel', 'Samsung Galaxy']) {
      await tap(page, phone);
      await check(`Let ${long}, Mom, Dad, and your partner through`);
    }
    await tap(page, 'Start session');
    await check('Your phone can be put down now.');
    await away(page, 200);
    await check('What brought you back?');
    await tap(page, 'I finished a while ago');
    await check(`Did ${long}, Mom, Dad, or your partner need you?`);
    await choose(page, 'It couldn’t wait');
    await check('Someone needed you.');
    await tap(page, 'View history');
    await check('Someone needed you 1 of 1 time.');
  });
}

test.describe('phone browsers', () => {
  const { defaultBrowserType, ...iPhone } = devices['iPhone 13'];
  test.use(iPhone);

  test('picks the phone it is running on', async ({ page }) => {
    await open(page, { people: ['Mom'] });
    await expect(page.getByText('Any phone')).toBeHidden();
    await tap(page, 'Start session');
    await expect(page.getByRole('button', { name: 'iPhone' })).toHaveAttribute('aria-pressed', 'true');
    await page.goto('./#android');
    await expect(page.getByText('Made for Android.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download for Android' })).toHaveCount(0);
  });
});
