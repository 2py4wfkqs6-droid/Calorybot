import { api, kv } from 'sdk';
import { url } from '../lib/config.js';
import { ensureMenu } from '../lib/menu.js';

export default async function (message) {
  if (message.chat?.type !== 'private' || !message.text) return;
  const id = message.chat.id;
  if (message.from?.id !== id) return;
  const command = message.text.split(/[\s@]/, 1)[0].toLowerCase();
  let text = 'Атлас движений\n\nПоверни 3D-модель, рассмотри мышцы и кости. Во вкладке «Приседания» посмотри, как тело движется. Всё бесплатно.';
  if (command === '/help') {
    text = 'Открой атлас кнопкой ниже. Поверни модель, коснись мышцы или выбери область для увеличения. Во вкладке «Приседания» можно разобрать движение по шагам и проверить технику.\n\nЕсли что-то не открывается, напиши /support и опиши проблему одним сообщением.';
  } else if (command === '/support') {
    const detail = message.text.replace(/^\S+\s*/, '').trim();
    if (!detail) {
      text = 'Напиши /support и опиши проблему в том же сообщении. Например, «/support Не запускается анимация на iPhone».\n\nБот сохранит обращение вместе с твоим Telegram ID. Не отправляй пароли, коды и сведения о здоровье.';
    } else {
      const ticket = id + '-' + message.message_id;
      await kv.add('atlas:support:' + ticket, { id, date: message.date, detail: detail.slice(0, 2000) });
      text = 'Обращение №' + ticket + ' сохранено.';
    }
  }
  await api.sendMessage({ chat_id: id, text,
    reply_markup: { inline_keyboard: [[{ text: 'Открыть атлас', web_app: { url } }]] } });
  // An old per-chat button can override the bot's new default even at the same URL.
  if (command === '/start' || command === '/help') {
    try { await ensureMenu({ chat_id: id }); } catch { /* The inline launch button still works. */ }
  }
}
