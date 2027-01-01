import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { surface } from '../web/surface.js';

const read = file => readFileSync(new URL('../web/' + file, import.meta.url));
const json = file => JSON.parse(read(file));
const db = json('movement.json');
const exercises = json('exercises.json');
assert.deepEqual(exercises.map(x => x.id), ['squat']);
const buf = Buffer.concat(['figure.bin', 'detail.bin'].map(f => gunzipSync(read(f))));
const [pairs, indices, extra, detail] = [0,4,8,12].map(i => buf.readUInt32LE(i));
const poses = 16 + (pairs + extra) * 24 + (indices + detail) * 2;
assert.equal(buf.length, poses + 115 * 118 * 48 + pairs * 6);
const labels = new Set(), groups = new Set();
const corrections = new Set();
// Head, hands and feet are also visible on their own. Verify that every
// shared vertex meets the outer shell in both the base pose and animation.
const shell = new Map(), rims = new Map([[452, new Map()], [500, new Map()], [502, new Map()]]);
const correctionStart = poses + 115*118*48;
function sampleSeam(k, a, i, mirrored) {
  const x = buf.readInt16LE(a);
  const position = [k===452?Math.abs(x):x,buf.readInt16LE(a+2),buf.readInt16LE(a+4)].join(',');
  const normal = [buf.readInt8(a+6)*(k===452&&x<0?-1:1),buf.readInt8(a+7),buf.readInt8(a+8)];
  const weights = new Map();
  for(let j=0;j<4;j++) {
    const index=buf[a+16+j], w=buf[a+20+j];
    if(w) weights.set(index,(weights.get(index)||0)+w);
  }
  const motion = Array.from(weights).sort(([a],[b])=>a-b);
  const delta = mirrored ? buf.readIntLE(correctionStart+6*i,6) : 0;
  const item={normal,motion,delta};
  if(k===700) shell.set(position,item);
  else {
    const rim=rims.get(k);
    if(!rim.has(position)) rim.set(position,[]);
    rim.get(position).push(item);
  }
}
let pos = 16;
for (const [verts, count, mirrored] of [[pairs,indices,true],[extra,detail,false]]) {
  const part = i => (buf.readUInt16LE(pos + 24*i + 14) & 1023) - 1;
  for (let i=0; i<verts; i++) {
    const k=part(i);
    if (mirrored) {
      assert.equal(k % 2, 0);
      if (buf.readIntLE(poses+115*118*48+6*i,3)) corrections.add(k);
    }
    const a=pos+24*i;
    if(k===700||rims.has(k)) sampleSeam(k,a,i,mirrored);
    assert.equal(buf[a+20]+buf[a+21]+buf[a+22]+buf[a+23],255);
    assert.ok(Math.max(buf[a+16],buf[a+17],buf[a+18],buf[a+19])<59);
  }
  let index=0, last=-1;
  const start = pos + 24*verts;
  assert.equal(count%3,0);
  for (let j=0;j<count;j++) {
    index+=buf.readInt16LE(start+2*j);
    assert.ok(index>=0 && index<verts);
    const k=part(index);
    if (k!==last) {
      assert.equal(j%3,0);
      assert.ok(!groups.has(k));
      groups.add(k);
      if (mirrored) groups.add(k+1);
      last=k;
    }
  }
  pos=start+count*2;
}
for(const [id,rim] of rims) {
  let matches=0;
  for(const [position,items] of rim){
    const skin=shell.get(position);
    if(!skin) continue;
    for(const joint of items) {
      assert.deepEqual(joint.motion,skin.motion,'Skinning discontinuity at '+id+' / '+position);
      assert.equal(joint.delta,skin.delta,'Corrective discontinuity at '+id+' / '+position);
      assert.ok(joint.normal.every((x,j)=>Math.abs(x-skin.normal[j])<=1),'Split normal at '+id+' / '+position);
      matches++;
    }
  }
  assert.equal(matches,({452:116,500:237,502:252})[id], 'Incomplete exterior seam on '+id);
  console.log('Shared seam vertices',id,matches);
}
for (const item of db.items) for (const k of item.cells) {
  assert.ok(groups.has(k),item.ru);
  assert.ok(!labels.has(k),item.ru);
  labels.add(k);
}
for (const k of [166,168,202,232,234,560,700]) assert.ok(corrections.has(k));
for (const k of [...db.head,500,502,504,506,600,602,604,606,700]) assert.ok(groups.has(k));
for (let depth=0;depth<3;depth++) {
  const visible = surface(db,'muscles',null,true,false,'main',exercises[0],depth);
  assert.ok(visible(601) && visible(602) && visible(241));
  for (const [i,k] of [188,602,604].entries()) {
    assert.equal(Boolean(visible(k+1)),i===depth);
    assert.equal(Boolean(visible(k+2)),i===depth);
  }
  assert.ok(!visible(701) && !visible(702));
}
for (let i=poses;i<poses+115*118*48;i+=4) assert.ok(Number.isFinite(buf.readFloatLE(i)));
console.log('Verified',pairs*2+extra,'vertices,',(2*indices+detail)/3,'triangles,',groups.size,'parts,',corrections.size,'corrective pairs and 115 frames');
