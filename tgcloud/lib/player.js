import { kv, EndpointError } from 'sdk';
import { sales } from './config.js';
import { nodes } from './story.js';

export const prices = { hair1: 5, hair2: 5, dress1: 10, dress2: 10 };
export const titles = {
  hair1: 'Жемчужные локоны', hair2: 'Медный венок',
  dress1: 'Цвет платья «Гранат»', dress2: 'Цвет платья «Изумруд»'
};
const finals = ['dance', 'encore', 'commission'];
export const fail = (message, code) => { throw new EndpointError(message, { code }); };
export const read = id => kv.get('ball:v1:' + id, { consistent: true });
export const owns = (player, sku) => player?.receipts?.some(r => r.sku === sku && r.state === 'paid') || false;

// Keep the story and verified receipts together. A concurrent save must never
// overwrite a payment, a refund, or an ending discovered on another device.
export async function change(id, transform) {
  const key = 'ball:v1:' + id;
  let previous = await read(id);
  for (let attempt = 0; attempt < 6; attempt++) {
    const next = transform(previous || {});
    if (next === previous) return previous;
    const result = await kv.compareAndSwap(key, previous, next);
    if (result.ok) return next;
    previous = result.value;
  }
  throw new Error('Concurrent player updates');
}

export function save(id, { node, hair, dress }) {
  if ((node !== null && !nodes.includes(node)) ||
      ![0, 1, 2].includes(hair) || ![0, 1, 2].includes(dress)) {
    fail('Проверьте выбранную сцену и образ.', 'INVALID_SAVE');
  }
  return change(id, player => {
    if (sales && ((hair && !owns(player, 'hair' + hair)) ||
                  (dress && !owns(player, 'dress' + dress)))) {
      fail('Сначала разблокируйте образ.', 'NOT_OWNED');
    }
    const endings = player.endings || [];
    // The KV store rejects JSON null, even inside objects.
    return { ...player, node: node || '', hair, dress,
      endings: finals.includes(node) && !endings.includes(node) ? [...endings, node] : endings };
  });
}

export function profile(player) {
  const owned = Object.keys(prices).filter(sku => owns(player, sku));
  const equipped = kind => {
    const n = player?.[kind] || 0;
    return !sales || owned.includes(kind + n) ? n : 0;
  };
  return { node: player?.node || null, hair: equipped('hair'), dress: equipped('dress'),
    endings: player?.endings || [], owned, prices, sales };
}
