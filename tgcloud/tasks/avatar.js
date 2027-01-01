import { api, fetch, InputFile, kv } from 'sdk';
import checkIdentity from './identity.js';
import { url } from '../lib/config.js';

export default async function () {
  await checkIdentity();
  if (await kv.get('ball:avatar') === 'mira-v1') return 'portrait-ready';
  const res = await fetch(url+'mira.jpg');
  if (!res.ok) throw new Error('Portrait unavailable ' + res.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    chunks.push(chunk);
    size += chunk.length;
    if (size > 512000) throw new Error('Image too large');
  }
  const bytes = new Uint8Array(size);
  let p = 0;
  for (const chunk of chunks) { bytes.set(chunk,p); p += chunk.length; }
  if (bytes[0] !== 255 || bytes[1] !== 216) throw new Error('Invalid portrait');
  await api.setMyProfilePhoto({photo:{type:'static',photo:new InputFile(bytes,'mira.jpg',{type:'image/jpeg'})}});
  await kv.set('ball:avatar','mira-v1');
  return 'portrait-ready';
}
