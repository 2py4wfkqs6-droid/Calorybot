import { api } from 'sdk';
import checkIdentity from './identity.js';
import { ensureMenu } from '../lib/menu.js';

const name = 'Атлас движений';
const short = 'Тренировки и анатомия в 3D. Узнай, как работают мышцы во время приседаний.';
const description = 'Как работают мышцы во время приседаний? Открой 3D-атлас, посмотри движение по этапам и проверь свою технику.\n\nВнутри есть подсказки для начала, разбор частых ошибок и облегчённый вариант. Всё бесплатно.';
const commands = [
  { command: 'start', description: 'Открыть атлас движений' },
  { command: 'help', description: 'Как пользоваться атласом' },
  { command: 'support', description: 'Сообщить о проблеме' }
];

export default async function (input) {
  await checkIdentity();
  const currentName = (await api.getMyName({})).name;
  const currentCommands = await api.getMyCommands({});
  const sameCommands = currentCommands.length === commands.length &&
    commands.every((item, i) => item.command === currentCommands[i].command &&
      item.description === currentCommands[i].description);
  if (input?.check) {
    if (currentName !== name || !sameCommands) throw new Error('Profile mismatch');
    return await ensureMenu({}, true) ? 'menu-confirmed' : 'inline-launch';
  }
  if (!sameCommands) await api.setMyCommands({ commands });
  if (currentName !== name) await api.setMyName({ name });
  if ((await api.getMyShortDescription({})).short_description !== short)
    await api.setMyShortDescription({ short_description: short });
  if ((await api.getMyDescription({})).description !== description)
    await api.setMyDescription({ description });
  await ensureMenu();
  return 'menu-ready';
}
