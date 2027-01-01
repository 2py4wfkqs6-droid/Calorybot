import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from 'node:child_process';
const token = process.env.TGCLOUD_TOKEN?.trim();
if (!token || !/^app\d+:[\w-]+$/.test(token)) throw new Error('Missing or invalid TGCLOUD_TOKEN. Use the Serverless CLI Access token for @Calory_test_bot.');
process.env.TGCLOUD_TOKEN = token;

function cloud(...args) {
  return attempt(2, args);
}
function attempt(retries,args) {
  const res = spawnSync('node_modules/.bin/tgcloud', args, {encoding:'utf8', timeout:90000});
  const out = (res.stdout + '\n' + res.stderr).replace(/app\d+:[\w-]+/g,'[redacted]').replace(/https?:\/\/[^\s]+/g,'[url]');
  if (res.status !== 0) {
    const slow = out.match(/retry after (\d+)/i);
    if (slow && retries > 0 && +slow[1] < 30) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,(Number(slow[1])+1)*1000);
      return attempt(retries-1,args);
    }
    console.error(out.replace(/[A-Za-z0-9+\/]{150,}/g,'[file]').slice(-1700));
    throw new Error('Telegram CLI failed at ' + args[0]);
  }
  return out;
}
const url = 'https://' + token.split(':')[0] + '.tgcloud.ai/';
const story = JSON.parse(readFileSync('web/pilot.json','utf8'));
const nodes = Object.keys(story);
const visited = new Set();
function visit(id) {
  if (!nodes.includes(id)) throw new Error('Missing story scene: ' + id);
  if (visited.has(id)) return;
  visited.add(id);
  const target = story[id][3];
  if (Array.isArray(target)) target.forEach(([,dest])=>visit(dest));
  else if (target !== null) visit(target);
}
visit('start');
if (visited.size !== nodes.length) throw new Error('Unreachable story scene');
writeFileSync('tgcloud/lib/config.js','export const url = '+JSON.stringify(url)+';\nexport const sales = false;\n');
writeFileSync('tgcloud/lib/story.js','export const nodes = '+JSON.stringify(nodes)+';\n');
if (!cloud('run','tasks/identity').includes('< verified-calory')) throw new Error('Bot identity not confirmed. No upload.');
console.log('Confirmed @Calory_test_bot.');
cloud('fetch');
console.log(cloud('push'));
let wh = cloud('webhook');
if (!wh.includes('in sync with your deployed handlers')) wh = cloud('webhook','sync');
if (!wh.includes('in sync with your deployed handlers')) throw new Error('Check webhook sync');
console.log('Webhook synced.');
const setup = cloud('run','tasks/setup');
console.log(setup);
if (!setup.includes('< menu-ready')) throw new Error('Bot setup incomplete');
console.log('Bot configured. ' + url);
const smoke = cloud('run','endpoints/game','{action:"load"}','--ctx','{initData:{user:{id:1}}}');
if (!smoke.includes('endings') || !smoke.includes('prices')) throw new Error('Profile endpoint not ready');
console.log('Serverless profile is ready.');
for(let retry=0;retry<5;retry++){
  const result = await fetch(url,{signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.text():'').catch(()=>'');
  if (result.includes('data-edition="bows"')) {
    const film=await fetch(url+'bows.mp4',{signal:AbortSignal.timeout(12000)});
    const bytes=Buffer.from(await film.arrayBuffer());
    if(!film.ok || !bytes.equals(readFileSync('web/bows.mp4'))) throw new Error('Public film unavailable');
    console.log('Verified public film, bytes:',bytes.length);
    console.log('Mini App available.');
    const menu = cloud('run','tasks/setup','{check:true}');
    console.log(menu);
    const image = readFileSync('web/mira.jpg');
    if (!cloud('run','tasks/avatar',JSON.stringify({photo:image.toString('base64'),length:image.length})).includes('< portrait-ready')) throw new Error('Portrait setup failed');
    console.log('Bot portrait ready.');
    if(!menu.includes('< menu-confirmed')) console.log('Use the private chat launch button in /start.');
    process.exit(0);
  }
  await new Promise(resolve=>setTimeout(resolve,2000));
}
throw new Error('Check public Mini App.');
