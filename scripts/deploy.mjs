import './check-figure.mjs';
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const token = process.env.TGCLOUD_TOKEN?.trim();
if (!token || !/^app\d+:[\w-]+$/.test(token)) throw new Error('Missing or invalid TGCLOUD_TOKEN. Use the Serverless CLI Access token for @Calory_test_bot.');
process.env.TGCLOUD_TOKEN = token;

function cloud(...args) {
  return attempt(2, args);
}
function attempt(retries,args) {
  const res = spawnSync('node_modules/.bin/tgcloud', args, {encoding:'utf8', timeout:args[0]==="push"?175000:90000});
  const out = (res.stdout + '\n' + res.stderr).replaceAll(token,'[redacted]').replace(/app\d+:[\w-]+/g,'[redacted]').replace(/https?:\/\/[^\s]+/g,'[url]');
  if (res.status !== 0) {
    const slow = out.match(/retry after (\d+)/i);
    if (slow && retries > 0 && +slow[1] < 30) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,(Number(slow[1])+1)*1000);
      return attempt(retries-1,args);
    }
    if (/HTTP 50[0234]\b/.test(out) && retries > 0 && args[0] !== 'push') {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,3500);
      return attempt(retries-1,args);
    }
    console.error(out.replace(/[A-Za-z0-9+\/]{150,}/g,'[file]').slice(-1700));
    throw new Error('Telegram CLI failed at ' + args[0]);
  }
  return out;
}
const url = 'https://' + token.split(':')[0] + '.tgcloud.ai/';
const edition = 'data-edition="figure-04"';
const body = readFileSync('web/figure.bin');
const detail = readFileSync('web/detail.bin');
const image = readFileSync('scripts/avatar.jpg');
const avatar = JSON.stringify({
  photo: image.toString('base64'), length: image.length,
  version: createHash('sha256').update(image).digest('hex')
});
if (avatar.length >= 131072 || image[0] !== 255 || image[1] !== 216)
  throw new Error('Provide a JPEG profile picture below 95 KiB.');
if (!readFileSync('web/index.html', 'utf8').includes(edition) || !body.length)
  throw new Error('Missing local atlas build.');
const exercises = JSON.parse(readFileSync('web/exercises.json', 'utf8'));
if (exercises.length !== 1 || exercises[0].id !== 'squat')
  throw new Error('The atlas requires the squat exercise.');

// A complete push is necessary to retire obsolete modules. Only permit removals
// from the previous release, leaving unrelated cloud content and KV untouched.
const oldModules = new Set([
  'endpoints/game.js', 'handlers/pre_checkout_query.js',
  'lib/stars.js', 'lib/story.js', 'lib/player.js'
]);
const oldAssets = new Set([
  "body.bin",
  'game.js', 'game.css', 'pilot.json', 'bows.mp4', 'mira.jpg', 'mira.webp',
  'copper.webp', 'court.webp', 'details.webp', 'palace.webp', 'pearl.webp', 'waltz.webp',
  'Cormorant-LICENSE.txt', 'Lora-LICENSE.txt',
  'cormorant-cyrillic.woff2', 'cormorant-latin.woff2', 'italic-cyrillic.woff2',
  'italic-latin.woff2', 'lora-cyrillic.woff2', 'lora-latin.woff2'
]);
for (const name of oldModules) {
  if (existsSync('tgcloud/' + name)) throw new Error('Retired module present locally: ' + name);
}
for (const name of ['game.js', 'game.css', 'pilot.json', 'bows.mp4']) {
  if (existsSync('web/' + name)) throw new Error('Retired asset present locally: ' + name);
}
writeFileSync('tgcloud/lib/config.js', 'export const url = ' + JSON.stringify(url) + ';\n');
if (!cloud('run','tasks/identity').includes('< verified-calory')) throw new Error('Bot identity not confirmed. No upload.');
console.log('Confirmed @Calory_test_bot.');
cloud('fetch');
for (const path of readdirSync('.tgcloud/remote', { recursive: true, withFileTypes: true })) {
  if (!path.isFile()) continue;
  const name = relative('.tgcloud/remote', join(path.parentPath, path.name)).replaceAll('\\', '/');
  if (!existsSync('tgcloud/' + name) && !oldModules.has(name))
    throw new Error('Unexpected cloud module would be deleted: ' + name);
}
if (existsSync('.tgcloud/static.json')) {
  const snapshot = JSON.parse(readFileSync('.tgcloud/static.json','utf8'));
  for (const name of Object.keys(snapshot.manifest || {})) {
    if (!existsSync('web/' + name) && !oldAssets.has(name))
      throw new Error('Unexpected static file would be deleted: ' + name);
  }
}
console.log(cloud('push'));
let wh = cloud('webhook');
if (!wh.includes('in sync with your deployed handlers')) wh = cloud('webhook','sync');
if (!wh.includes('in sync with your deployed handlers')) throw new Error('Check webhook sync');
console.log('Webhook synced.');

async function verifyPublicApp() {
  const request = path => fetch(url + path, { signal: AbortSignal.timeout(14000), cache: 'no-store' });
  const page = await request('');
  if (!page.ok || !(await page.text()).includes(edition)) throw new Error('Atlas page not current');
  await Promise.all([['figure.bin',body],['detail.bin',detail]].map(async ([name,expected]) => {
    const model = await request(name + '?v=4');
    if (!model.ok || !Buffer.from(await model.arrayBuffer()).equals(expected))
      throw new Error('Public model differs from build at ' + name);
  }));
  const removed = await request('game.js');
  if (removed.ok) {
    const text = await removed.text();
    // Some hosts serve the new HTML document for all unknown routes.
    if (text.trim() && !text.includes(edition)) throw new Error('Obsolete game asset still served');
  } else if (removed.status !== 404 && removed.status !== 410 && removed.status !== 403) {
    throw new Error('Could not verify retired asset');
  }
}
for (let retry = 0; ; retry++) {
  try {
    await verifyPublicApp();
    break;
  } catch (error) {
    if (retry >= 4) throw error;
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
}
console.log('Verified public atlas, bytes:',body.length+detail.length);
console.log('Mini App available at ' + url);
if (!cloud('run','tasks/setup').includes('< menu-ready')) throw new Error('Bot setup incomplete');
if (!cloud('run','tasks/avatar',avatar).includes('< portrait-ready')) throw new Error('Portrait setup failed');
// The Bot API can return the previous menu briefly after a successful update.
for (const delay of [0, 2500, 5000, 10000]) {
  if (delay) await new Promise(resolve => setTimeout(resolve, delay));
  const menu = cloud('run','tasks/setup','{check:true}');
  if (menu.includes('< menu-confirmed')) {
    console.log('Menu and profile confirmed.');
    break;
  }
  console.log(menu);
  if (delay === 10000) throw new Error('Persistent menu not confirmed. Open the app with /start.');
}
