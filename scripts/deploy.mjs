import { spawnSync } from 'node:child_process';
const token = process.env.TGCLOUD_TOKEN?.trim();
if (!token || !/^app\d+:[\w-]+$/.test(token)) throw new Error('Missing or invalid TGCLOUD_TOKEN. Use the Serverless CLI Access token for @Calory_test_bot.');
process.env.TGCLOUD_TOKEN = token;

function cloud(...args) {
  const res = spawnSync('node_modules/.bin/tgcloud', args, {encoding:'utf8', timeout:90000});
  const out = (res.stdout + '\n' + res.stderr).replace(/app\d+:[\w-]+/g,'[redacted]').replace(/https?:\/\/[^\s]+/g,'[url]');
  if (res.status !== 0) {
    console.error(out.slice(-1700));
    throw new Error('Telegram CLI failed at ' + args[0]);
  }
  return out;
}
if (!cloud('run','tasks/identity').includes('< verified-calory')) throw new Error('Bot identity not confirmed. No upload.');
console.log('Confirmed @Calory_test_bot.');
