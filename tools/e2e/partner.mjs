// Headless end-to-end walk through the delivery-partner-only LiveRoute flow.
// Usage: CHROME_PATH=/path/to/chrome node partner.mjs [screenshotDir]
// Needs the Expo web server running (npx expo start --web) on BASE_URL (default http://localhost:8081).
import { chromium } from 'playwright-core';

const OUT = process.argv[2] ?? '.';
const BASE = process.env.BASE_URL ?? 'http://localhost:8081';
const CHROME = process.env.CHROME_PATH;
if (!CHROME) {
  console.error('Set CHROME_PATH to a Chrome/Edge executable.');
  process.exit(2);
}
const errors = [];
const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  geolocation: { latitude: 12.92985, longitude: 77.58275, accuracy: 10 },
  permissions: ['geolocation', 'microphone'],
});
const page = await ctx.newPage();
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text().slice(0, 300)}`);
});
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));

let n = 0;
const shot = async (name) => {
  n++;
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${String(n).padStart(2, '0')}-${name}.png` });
  console.log('shot', name);
};
const vis = (l) => l.locator('visible=true').first();
const btn = (name) => vis(page.getByRole('button', { name, exact: true }));
const click = async (name, timeout = 15000) => {
  await btn(name).waitFor({ state: 'visible', timeout });
  await btn(name).click();
};
const text = (t) => vis(page.getByText(t, { exact: false }));
const tab = (name) => vis(page.getByRole('tab', { name, exact: true })).click();

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await shot('splash');
  await text('Every call,').waitFor({ timeout: 40000 });
  await shot('onboarding-1');
  await click('Continue');
  await page.waitForTimeout(600);
  await click('Continue');
  await page.waitForTimeout(600);
  await shot('onboarding-3');
  await click('Get Started');
  await text('Which platform are').waitFor();
  await page.waitForTimeout(800);
  await shot('platform');
  await vis(page.getByRole('radio', { name: 'Select Swiggy' })).click();
  await text('Find customer').waitFor();
  await page.waitForTimeout(2000);
  await shot('home');

  // Tabs
  await tab('Orders');
  await text('Active orders').waitFor();
  await page.waitForTimeout(800);
  await shot('orders');
  await tab('History');
  await text('Delivery history').waitFor();
  await shot('history');
  await tab('Profile');
  await text('Delivery platform').waitFor();
  await shot('profile');

  // Find customer
  await tab('Find Customer');
  await text('Before you capture').waitFor();
  await page.waitForTimeout(600);
  await shot('find');
  await vis(page.getByRole('switch', { name: 'Customer consent' })).click();
  await click('Start recording');
  await page.waitForTimeout(2200);
  await shot('find-recording');
  await click('Stop recording');
  await page.waitForTimeout(600);
  await click('Confirm recording');
  await text('Speech-to-text not configured').waitFor({ timeout: 15000 });
  await shot('find-stt-not-configured');
  await vis(page.getByRole('button', { name: /Use simulated call: Hinglish · medical shop/ })).click();
  await page.waitForTimeout(2500);
  await shot('find-review');
  await click('Find matching order');
  await page.waitForTimeout(900);
  await shot('find-processing');
  await text('Who is calling?').waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  await shot('match');
  await page.locator('text=Ranked customers').locator('visible=true').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await shot('match-candidates');
  await vis(page.getByRole('radio', { name: /Candidate 1/ })).click();
  await page.waitForTimeout(400);
  await shot('match-selected');
  await click('Confirm customer & navigate');
  await page.waitForTimeout(6000);
  await shot('navigation');
  await click('Agla turn kidhar hai?');
  await page.waitForTimeout(600);
  await click('Start ride');
  await page.waitForTimeout(2000);
  await click('Expand panel');
  await page.waitForTimeout(600);
  await shot('navigation-expanded');
  await click('Skip to arrival zone');
  await text('You’re almost there').waitFor({ timeout: 40000 });
  await page.waitForTimeout(2000);
  await shot('arrival');
  await click('Confirm delivery');
  await text('Delivery completed').waitFor();
  await page.waitForTimeout(1200);
  await shot('complete');

  // Correction → memory
  await click('Record feedback for next agent');
  await text('What was different?').waitFor();
  await tab('Type instead');
  await click('Insert demo sample');
  await click('Continue');
  await text('Updated directions').waitFor({ timeout: 20000 });
  await page.waitForTimeout(600);
  await shot('correction-review');
  await click('Save correction');
  await text('Correction saved').waitFor();
  await shot('correction-saved');
  await click('Open address memory');
  await text('Correction history').waitFor({ timeout: 20000 });
  await page.waitForTimeout(1200);
  await shot('memory-detail');

  // Memory used in the next match: same caller again
  await page.goto(`${BASE}/find`);
  await text('Before you capture').waitFor({ timeout: 30000 });
  await vis(page.getByRole('button', { name: /Use simulated call: Telugu/ })).click();
  await page.waitForTimeout(2500);
  await click('Find matching order');
  await text('Who is calling?').waitFor({ timeout: 20000 });
  await page.locator('text=Ranked customers').locator('visible=true').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await shot('match-memory');

  // Switch platform
  await page.goto(`${BASE}/profile`);
  await text('Delivery platform').waitFor({ timeout: 30000 });
  await vis(page.getByRole('button', { name: 'Delivery platform' })).click();
  await text('Switch platform').waitFor();
  await shot('platform-switch');
  await vis(page.getByRole('radio', { name: 'Select Zomato' })).click();
  await text('Delivering for Zomato').waitFor({ timeout: 15000 });
  await page.waitForTimeout(1000);
  await shot('home-zomato');

  // Old customer portal routes must not exist
  for (const path of ['/customer/home', '/agent/dashboard', '/role']) {
    await page.goto(`${BASE}${path}`);
    await page.waitForTimeout(2500);
    const body = await page.evaluate(() => document.body.innerText);
    const unmatched = /unmatched|not found|doesn't exist|does not exist/i.test(body);
    console.log(`route ${path}: ${unmatched ? 'NOT FOUND (ok)' : 'STILL EXISTS?'}`);
  }
  console.log('FLOW_OK');
  process.exitCode = errors.length ? 1 : 0;
} catch (e) {
  console.log('FLOW_FAIL', e.message.split('\n')[0]);
  await page.screenshot({ path: `${OUT}/zz-failure.png` });
} finally {
  console.log('--- console errors/warnings ---');
  for (const e of [...new Set(errors)].slice(0, 30)) console.log(e);
  await browser.close();
}
