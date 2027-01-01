import { api } from 'sdk';
import { approve } from '../lib/stars.js';

export default async function (query) {
  let ok = false;
  try { ok = await approve(query); } catch { /* Fail closed before Telegram charges the buyer. */ }
  await api.answerPreCheckoutQuery({
    pre_checkout_query_id: query.id, ok,
    ...(!ok ? { error_message: 'Покупка недоступна. Откройте гардероб и проверьте, есть ли у вас эта вещь.' } : {})
  });
}
