import { api, InputFile, kv } from 'sdk';
import checkIdentity from './identity.js';

function imageBytes(payload) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(payload);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const data = payload.replace(/=+$/,'');
  const bytes = new Uint8Array(Math.floor(data.length*6/8));
  let value = 0, bits = 0, written = 0;
  for (const c of data) {
    value = (value << 6) | alphabet.indexOf(c);
    bits += 6;
    if (bits >= 8) { bits -= 8; bytes[written++] = (value >> bits) & 255; }
  }
  return bytes;
}
export default async function (input) {
  await checkIdentity();
  if (!/^[0-9a-f]{64}$/.test(input.version)) throw new Error('Missing image version');
  if (await kv.get('atlas:avatar') === input.version) return 'portrait-ready';
  const bytes = imageBytes(input.photo);
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes.length !== input.length) throw new Error('Invalid portrait');
  await api.setMyProfilePhoto({photo:{type:'static',photo:new InputFile(bytes,'avatar.jpg',{type:'image/jpeg'})}});
  await kv.set('atlas:avatar',input.version);
  return 'portrait-ready';
}
