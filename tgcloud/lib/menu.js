import { api } from 'sdk';
import { url } from './config.js';

const title = 'Тренировки';

export async function ensureMenu(scope = {}, checkOnly = false) {
  const button = await api.getChatMenuButton(scope);
  if (button.type === 'web_app' && button.text === title &&
      button.web_app?.url?.replace(/\/$/, '') === url.slice(0, -1)) return true;
  if (checkOnly) {
    console.log('Menu check', button.type, 'title matches', button.text === title,
      'address matches', button.web_app?.url?.replace(/\/$/, '') === url.slice(0, -1));
    return false;
  }
  const menu = { type: 'web_app', text: title, web_app: { url } };
  try {
    await api.setChatMenuButton({ ...scope, menu_button: menu });
  } catch (error) {
    if (error.code !== 400) throw error;
    await api.setChatMenuButton({ ...scope, menu_button: JSON.stringify(menu) });
  }
  return true;
}
