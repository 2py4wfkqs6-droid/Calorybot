import { api, kv } from 'sdk';
import { sales } from './config.js';
import { change, read, owns, prices, titles, fail } from './player.js';

const payload = (id, sku) => 'ball1:' + id + ':' + sku + ':' + prices[sku];
function match(id, payment) {
  if (payment?.currency !== 'XTR') return;
  return Object.keys(prices).find(sku => payment.invoice_payload === payload(id, sku)
    && payment.total_amount === prices[sku]);
}

export async function invoice(id, { sku, consent }) {
  if (!sales) fail('Продажи выключены.', 'SALES_OFF');
  if (consent !== true || !Object.keys(prices).includes(sku)) {
    fail('Выберите вещь и примите условия покупки.', 'INVALID_ORDER');
  }
  if (owns(await read(id), sku)) fail('Вещь уже в гардеробе.', 'OWNED');
  const link = await api.createInvoiceLink({
    title: titles[sku], description: 'Одна вещь для Миры в новелле «После бала». Разовая покупка для этого аккаунта.',
    payload: payload(id, sku), provider_token: '', currency: 'XTR',
    prices: [{ label: titles[sku], amount: prices[sku] }]
  });
  return { invoice: link };
}

export async function approve(query) {
  const id = query.from.id;
  const sku = match(id, query);
  if (!sales || !sku || owns(await read(id), sku)) return false;
  const key = 'ball:checkout:' + id + ':' + sku;
  // A retried Telegram update may repeat its own reservation.
  return await kv.add(key, query.id, { ttl: 180 }) ||
    (await kv.get(key, { consistent: true })) === query.id;
}

// Only Telegram service messages reach this code. Never unlock from an
// invoice callback in the browser. Preserve refunds arriving before a retry.
export async function settle(id, payment, refunded) {
  const sku = match(id, payment);
  const charge = payment.telegram_payment_charge_id;
  if (!sku || !charge) return;
  const player = await change(id, p => {
    const receipts = p.receipts || [];
    const old = receipts.find(r => r.charge === charge);
    if (old && (!refunded || old.state === 'refunded')) return p;
    const state = refunded ? 'refunded' : owns(p, sku) ? 'duplicate' : 'paid';
    const receipt = { sku, charge, amount: payment.total_amount, state };
    return { ...p, receipts: [...receipts.filter(r => r.charge !== charge), receipt] };
  });
  if (player.receipts.find(r => r.charge === charge)?.state === 'duplicate') {
    await api.refundStarPayment({ user_id: id, telegram_payment_charge_id: charge });
    await settle(id, payment, true);
  }
}
