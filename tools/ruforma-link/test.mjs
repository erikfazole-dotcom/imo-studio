import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
const limit=()=>({success:true})
const env={LIMIT:{limit},CREATE_LIMIT:{limit},DB:{prepare(sql){
 const q=db.prepare(sql)
 return {bind(...v){return {run:()=>({meta:q.run(...v)}),first:()=>q.get(...v),all:()=>({results:q.all(...v)})}}}
},batch:qs=>qs.map(q=>q.run())}}
function post(endpoint,secret,account=12,blob){
 const body=blob||JSON.stringify({account,secret})
 return worker.fetch(new Request('https://example.org/v2/'+endpoint,{method:'POST',headers:{authorization:'Bearer '+secret,'content-length':String(body.length)},body}),env)
}
assert.equal((await post('pair',undefined,0)).status,403)
const {read,send}=await (await post('pair')).json()
assert.equal((await post('pair',undefined,13)).status,200)
assert.equal(db.prepare('select count(*) n from licenses').get().n,0)
assert.equal((await post('receive',read)).status,204)
const b=Buffer.alloc(1148579,23)
b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8)
assert.equal((await post('send',read,12,b)).status,403)
assert.equal((await post('send',send,12,Buffer.alloc(30))).status,400)
assert.equal((await post('send',send,12,b)).status,201)
assert.equal((await post('send',send,12,b)).status,403)
assert.equal((await post('receive',read,13)).status,403)
assert.equal((await post('receive',send)).status,403)
assert.deepEqual(Buffer.from(await (await post('receive',read)).arrayBuffer()),b)
db.exec('UPDATE pairs SET expires=0')
assert.equal((await post('receive',read)).status,403)
await worker.scheduled(null,env)
assert.equal(db.prepare('select count(*) n from pieces').get().n,0)
console.log('Free pairing, isolation, expiry, malformed header, replay and chunk round-trip passed.')
