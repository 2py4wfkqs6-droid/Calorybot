import { api, kv } from 'sdk';
import checkIdentity from './identity.js';
import { url } from '../lib/config.js';

export default async function () {
  await checkIdentity();
  const old = await api.getChatMenuButton({});
  if(old.type !== "web_app" || old.web_app.url !== url || old.text !== "Играть") await api.setChatMenuButton({ menu_button: { type: 'web_app', text: 'Играть', web_app: { url } } });
  const button = await api.getChatMenuButton({});
  if (button.type !== 'web_app' || button.web_app.url !== url) throw new Error('Menu was not set');
  if (await kv.get("ball:setup") === "v1") return "menu-ready";
  await api.setMyCommands({ commands: [
    {command:'start', description:'Играть в «После бала»'},
    {command:'terms', description:'Условия игры и покупок'},
    {command:'support', description:'Помощь с игрой'},
    {command:'paysupport', description:'Помощь с покупкой'}
  ] });
  if ((await api.getMyName({})).name !== 'После бала • Новеллы') await api.setMyName({ name:'После бала • Новеллы' });
  await api.setMyShortDescription({ short_description:'Твой вальс. Его слава. Успеешь вернуть себе имя до последнего аккорда? Романтическая новелла с тремя финалами.' });
  await api.setMyDescription({ description:'В полночь оркестр играет твой вальс. Весь двор встаёт, чтобы поприветствовать автора. Почему кланяется принц, который вчера целовал тебя у фонтана?\n\nВыбери образ Миры и реши, кому достанется последний танец. Все три финала можно открыть бесплатно.' });
  await kv.set('ball:setup','v1');
  return 'menu-ready';
}
