import { api, kv } from 'sdk';
import { url, sales } from '../lib/config.js';
import { settle } from '../lib/stars.js';

export default async function (message) {
  if (message.chat?.type !== 'private') return;
  const id = message.chat.id;
  if (message.successful_payment) {
    await settle(id, message.successful_payment, false);
    return;
  }
  if (message.refunded_payment) {
    await settle(id, message.refunded_payment, true);
    return;
  }
  if (!message.text || message.from?.id !== id) return;
  const command = message.text.split(/[\s@]/, 1)[0].toLowerCase();
  let text = 'После бала\n\nТы стоишь босиком у фонтана. Из зала доносится вальс, который ты написала вчера. Через минуту принц поклонится за тебя.\n\nДва решения. Три финала. Все пути бесплатны.';
  if (command === '/terms') {
    text = 'Все финалы бесплатны. ' + (sales
      ? 'Дополнительная вещь открывается для этого аккаунта Telegram в «После бала» после разового платежа в звёздах. Стоимость указана до оплаты. При возврате доступ к покупке закрывается.'
      : 'Сейчас все образы доступны бесплатно.') +
      '\n\nTelegram ID нужен для сохранения прогресса, гардероба и учёта покупок. По вопросам оплаты и возврата напишите /paysupport и опишите ситуацию в том же сообщении.';
  } else if (command === '/support' || command === '/paysupport') {
    const detail = message.text.replace(/^\S+\s*/, '').trim();
    if (!detail) {
      text = 'Пришлите команду ' + command + ' и описание проблемы одним сообщением. Для оплаты укажите вещь и дату. Пароли и коды не нужны.';
    } else {
      const ticket = id + '-' + message.message_id;
      await kv.add('ball:support:' + ticket, { id, command, date: message.date, detail: detail.slice(0, 2000) });
      text = 'Обращение №' + ticket + ' сохранено.';
    }
  }
  await api.sendMessage({ chat_id: id, text,
    reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url } }]] } });
}
