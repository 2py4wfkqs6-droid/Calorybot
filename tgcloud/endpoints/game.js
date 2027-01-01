import { fail, read, save, profile } from '../lib/player.js';
import { invoice } from '../lib/stars.js';

export default async function (input, ctx) {
  const id = ctx.initData?.user?.id;
  if (!Number.isSafeInteger(id) || id < 1) fail('Откройте игру в Telegram.', 'LOGIN_REQUIRED');
  switch (input?.action) {
    case 'load': return profile(await read(id));
    case 'save': return profile(await save(id, input));
    case 'buy': return invoice(id, input);
    default: fail('Неизвестная команда.', 'UNKNOWN_ACTION');
  }
}
