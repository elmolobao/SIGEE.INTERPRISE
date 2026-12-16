const {randomBytes,randomUUID,createHash,createCipheriv,createDecipheriv,createPublicKey,verify}=require('node:crypto');
const {SUPABASE_URL:base,SUPABASE_ANON_KEY:anon,OCF_SECRET:secret,CAMPO_ORIGIN:origin}=process.env;
const hash=x=>createHash('sha256').update(x).digest();
const key=hash('campo-v1:'+secret);
function seal(obj){
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);
 const bytes=Buffer.concat([c.update(JSON.stringify(obj)),c.final()]);
 return Buffer.concat([iv,c.getAuthTag(),bytes]).toString('base64url');
}
function read(str){
 if(!str)return null;
 const b=Buffer.from(str,'base64url'),d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
 d.setAuthTag(b.subarray(12,28));
 const obj=JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]));
 return obj.exp>Date.now()?obj:null;
}
async function supa(path,data,token){
 const headers={apikey:anon,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const r=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(data),signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!r.ok)throw Error(r.status>=500||r.status===429?'temporario':'supabase');
 return r.status===204?null:r.json();
}
// Formatos aceitos no envio. O PDF é entregue como download, nunca renderizado pela API.
function attachmentOK(e){
 if(e?.acao!=='ANEXAR')return true;
 if(e.tipo==='GPS')return !e.arquivo&&[e.latitude,e.longitude,e.precisao].every(Number.isFinite);
 if(!['DOC','FOTO'].includes(e.tipo)||typeof e.arquivo!=='string'||e.arquivo.length>2796204)return false;
 const b=Buffer.from(e.arquivo,'base64');
 if(b.length<16||b.length>2097152||b.toString('base64')!==e.arquivo)return false;
 if(e.tipo==='DOC'){
  const pdf=b.toString('latin1');
  return /^%PDF-[12]\.\d/.test(pdf)&&/%%EOF\s*$/.test(pdf)&&!/\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|RichMedia)\b/i.test(pdf);
 }
 if(b.readUInt16BE(0)!==0xffd8||b.readUInt16BE(b.length-2)!==0xffd9)return false;
 let frame=false;
 for(let i=2;i+4<b.length;){
  if(b[i++]!==255)return false;
  const marker=b[i++],size=b.readUInt16BE(i);
  if(size<2||i+size>b.length||marker===0xe1||marker===0xed||marker===0xfe)return false;
  if(marker===0xc0||marker===0xc2){
   if(size<8)return false;
   const h=b.readUInt16BE(i+3),w=b.readUInt16BE(i+5);
   frame=h>0&&w>0&&h<=1920&&w<=1920;
  }
  if(marker===0xda)return frame;
  i+=size;
 }
 return false;
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 const deny=(status=403)=>res.status(status).json({ok:false});
 if(!origin||!base||!anon||!(/^[a-f0-9]{64}$/).test(secret||''))return deny(503);
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return deny();
 const cookies=Object.fromEntries((req.headers.cookie||'').split(/; */).map(s=>s.split('=')));
 const cookie=(v,age)=>res.setHeader('Set-Cookie','__Host-ocf='+v+'; Max-Age='+age+'; Path=/; Secure; HttpOnly; SameSite=Strict');
 try{
  const b=req.body;
  if(!b)return deny(400);
  if(Buffer.byteLength(JSON.stringify(b))>(b.evento?.acao==='ANEXAR'?2900000:1100000))return deny(413);
  if(b.action==='sair'){
   cookie('',0);
   const s=read(cookies['__Host-ocf']);
   if(s?.jwt)await supa('/auth/v1/logout?scope=local',{},s.jwt).catch(()=>{});
   return res.json({ok:true});
  }
  if(b.action==='desafio'){
   const id=randomUUID();
   return res.json({challenge:seal({id,exp:Date.now()+60000,scope:'proof',sid:hash(cookies['__Host-ocf']||'').toString('hex')})});
  }
  const proof=read(b.challenge);
  if(proof?.scope!=='proof'||proof.sid!==hash(cookies['__Host-ocf']||'').toString('hex'))return deny();
  const pub=createPublicKey({key:Buffer.from(b.pub,'base64url'),type:'spki',format:'der'});
  const fingerprint=hash(pub.export({type:'spki',format:'der'})).toString('hex');
  if(pub.asymmetricKeyType!=='ec'||pub.asymmetricKeyDetails.namedCurve!=='prime256v1'||
    !verify('sha256',Buffer.from(b.challenge+JSON.stringify(b.evento??null)),{key:pub,dsaEncoding:'ieee-p1363'},Buffer.from(b.sig,'base64url')))return deny();
  let session;
  if(b.action==='entrar'){
   if(typeof b.email!=='string'||typeof b.password!=='string'||!b.password)return deny();
   const auth=await supa('/auth/v1/token?grant_type=password',{email:b.email,password:b.password});
   if(!auth.access_token||auth.user?.factors?.some(f=>f.status==='verified'))return deny();
   session={jwt:auth.access_token,fp:fingerprint,exp:Date.now()+1000*Math.min(3600,auth.expires_in||3600)};
  }else if(b.action==='consultar'){
   session=read(cookies['__Host-ocf']);
   if(!session?.jwt||session.fp!==fingerprint)return deny();
  }else return deny();
  if(!attachmentOK(b.evento))return deny(422);
  const payload={p_evento:b.action==='consultar'?(b.evento??null):null,p_servidor:secret,p_desafio:proof.id,p_chave:fingerprint,p_codigo:b.action==='entrar'&&b.code?String(b.code):null};
  const result=await supa('/rest/v1/rpc/sigee_ocf07_acesso',payload,session.jwt);
  if(!result?.ok){cookie('',0);return deny();}
  if(b.action==='entrar'){
   const value=seal(session);
   if(value.length>3900)return deny(503);
   cookie(value,Math.floor((session.exp-Date.now())/1000));
  }
  return res.json(result);
 }catch(err){return deny(err.message==='temporario'||['TimeoutError','TypeError'].includes(err.name)?503:403);}
};
