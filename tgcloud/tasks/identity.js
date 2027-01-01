import { api } from 'sdk';

export default async function () {
  const me = await api.getMe({});
  if (!me.is_bot || me.username?.toLowerCase() !== 'calory_test_bot') {
    throw new Error('Wrong bot. No deployment permitted.');
  }
  return 'verified-calory';
}
