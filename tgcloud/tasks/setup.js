import { api, kv } from 'sdk';
import checkIdentity from './identity.js';
import { url } from '../lib/config.js';

export default async function (input) {
  await checkIdentity();
  const correct = button => button.type === 'web_app' && button.text === 'Играть' && (button.web_app?.url || '').replace(/\/$/,'') === url.slice(0,-1);
  let button = await api.getChatMenuButton({});
  if (!input?.check && !correct(button)) {
    const menu = { type:'web_app', text:'Играть', web_app:{url} };
    try {
      await api.setChatMenuButton({ menu_button:JSON.stringify(menu) });
    } catch (e) {
      if(e.code !== 400) throw e;
      await api.setChatMenuButton({menu_button:menu});
    }
  }
  if (input?.check) {
    const name = await api.getMyName({});
    const commands = await api.getMyCommands({});
    console.log('Menu type:',button.type,'Title:',name.name === 'После бала • Новеллы','Commands:',commands.some(x=>x.command==='start'));
    if (name.name !== 'После бала • Новеллы' || !commands.some(x=>x.command==='start')) throw new Error('Profile mismatch');
    return correct(button) ? 'menu-confirmed' : 'inline-launch';
  }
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
