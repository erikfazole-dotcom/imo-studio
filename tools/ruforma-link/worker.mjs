const token=()=>crypto.randomUUID().replaceAll('-','')
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('')
const fail=(status=403)=>new Response(null,{status})
const cleanup=(env,now)=>env.DB.prepare("DELETE FROM pairs WHERE expires<=?").bind(now).run()
export default {
 async scheduled(_,env){await cleanup(env,Date.now())},
 async fetch(req,env){
    const path=new URL(req.url).pathname
    if(req.method!=='POST'||!['/v2/send','/v2/pair','/v2/receive'].includes(path))return fail(404)
    const key=req.headers.get('cf-connecting-ip')||'local'
    if(!(await (path==='/v2/pair'?env.CREATE_LIMIT:env.LIMIT).limit({key})).success)return fail(429)
    const n=Number(req.headers.get('content-length'))
    if(!Number.isInteger(n)||n<1||n>(path==='/v2/send'?16777216:1024))return fail(413)
    const stmt=(sql,...args)=>env.DB.prepare(sql).bind(...args)
    const now=Date.now()
    if(path==='/v2/send'){
        const code=req.headers.get('authorization')||''
        if(!/^Bearer [0-9a-f]{32}$/.test(code))return fail()
        const sender=await digest(code.slice(7))
        const valid=await stmt('SELECT 1 FROM pairs WHERE sender=? AND expires>? AND upload IS NULL',sender,now).first()
        if(!valid)return fail()
        const b=new Uint8Array(await req.arrayBuffer()), v=new DataView(b.buffer)
        if(b.length!==n||n<20||v.getUint32(0)!==0x676c5446||v.getUint32(4,true)!==2||v.getUint32(8,true)!==n)return fail(400)
        const upload=token(), batch=[stmt('UPDATE pairs SET upload=? WHERE sender=? AND upload IS NULL AND expires>?',upload,sender,now)]
        for(let i=0;i<n;i+=524288){
            let str=''
            for(let j=i;j<Math.min(i+524288,n);j+=8192)str+=String.fromCharCode(...b.subarray(j,j+8192))
            batch.push(stmt('INSERT INTO pieces SELECT sender,upload,?,? FROM pairs WHERE sender=? AND upload=?',i,btoa(str),sender,upload))
        }
        const result=await env.DB.batch(batch)
        return fail(result[0].meta.changes===1?201:409)
    }
    const {account,secret}=await req.json().catch(()=>null)||{}
    if(!Number.isSafeInteger(account)||account<=0)return fail()
    if(path==='/v2/pair'){
        await cleanup(env,now)
        const send=token(),read=token()
        await stmt('INSERT INTO pairs(sender,reader,account,expires) VALUES(?,?,?,?)',await digest(send),await digest(read),account,now+900000).run()
        return Response.json({send,read},{headers:{'cache-control':'no-store'}})
    }
    if(typeof secret!=='string'||!/^[0-9a-f]{32}$/.test(secret))return fail()
    const hash=await digest(secret)
    const row=await stmt('SELECT sender,upload FROM pairs WHERE reader=? AND account=? AND expires>?',hash,account,now).first()
    if(!row)return fail()
    if(!row.upload)return fail(204)
    const data=await stmt('SELECT data FROM pieces WHERE sender=? AND upload=? ORDER BY n',row.sender,row.upload).all()
    const stream=new ReadableStream({start(c){
        for(const part of data.results){
            const bytes=atob(part.data),buf=new Uint8Array(bytes.length)
            for(let i=0;i<buf.length;i++)buf[i]=bytes.charCodeAt(i)
            c.enqueue(buf)
        }
        c.close()
    }})
    return new Response(stream,{headers:{'content-type':'model/gltf-binary','cache-control':'no-store'}})
 }
}
