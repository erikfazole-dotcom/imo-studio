import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {Relay} from './worker.mjs';
const token = 'a'.repeat(32), session = 'a'.repeat(16), origin = 'https://studio.example';
const request = (key=token, sid=session) => new Request(origin+'/__mcp/'+sid, {
  method:'POST', headers:{Authorization:'Bearer '+key},
  body: JSON.stringify({jsonrpc:'2.0', method:'tools/list', id:5})
});
test('private relay validates both sides and correlates replies', async () => {
  const relay = new Relay({}, {STUDIO_TOKEN:token});
  const env = {STUDIO_TOKEN:token, RELAY:{idFromName:x=>x, get:()=>relay}};
  const sent = [];
  const ws = {send:s=>sent.push(JSON.parse(s)), close(){}};
  const frame = m=>relay.receive(ws,origin,JSON.stringify(m));
  assert.equal((await worker.fetch(request('bad'),env)).status,401);
  frame({type:'register',session,token:'bad'});
  assert.equal((await worker.fetch(request(),env)).status,503);
  frame({type:'register',session,token});
  assert.equal(sent.at(-1).mcp_url,request().url);
  assert.equal((await worker.fetch(request(token,'b'.repeat(16)),env)).status,503);
  frame({type:'ping'});
  assert.equal(sent.at(-1).type,'pong');
  const result = worker.fetch(request(),env);
  await new Promise(r=>setImmediate(r));
  const rpc = sent.at(-1);
  assert.equal(rpc.message.method,'tools/list');
  frame({type:'response',id:rpc.id,response:{id:5,result:{tools:[]}}});
  assert.equal((await (await result).json()).id,5);
  assert.equal(relay.pending.size,0);
  frame({type:'settings',token:'rotated'});
  assert.equal((await worker.fetch(request(),env)).status,503);
});
