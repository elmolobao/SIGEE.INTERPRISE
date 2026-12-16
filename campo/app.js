'use strict';
const $=s=>document.querySelector(s);
const form=$('form'),notice=$('#msg'),team=$('select');
let profile=null,section=0,epoch=0,busy=false,install;
const tabs=['Minhas atividades','Agenda','Sincronização','Histórico','Meu perfil'];
const labels={REG:'Inspeção regulatória',FIS:'Inspeção fiscalizatória',ORI:'Visita de orientação',INV:'Inventário de acervo',SUS:'Suspeita de extinção'};
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
function requestDB(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function device(){
 const req=indexedDB.open('sigee-campo-chaves',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('local');
 const db=await requestDB(req);
 try{
  let pair=await requestDB(db.transaction('local').objectStore('local').get('device'));
  if(!pair){
   pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
   const tx=db.transaction('local','readwrite');
   await new Promise((resolve,reject)=>{
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    tx.objectStore('local').add(pair,'device');
   });
  }
  return pair;
 }finally{db.close();}
}
async function post(action,params={}){
 const r=await fetch('/api/campo',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params})});
 if(!r.ok)throw Error(String(r.status));
 return r.json();
}
function localExit(text=''){
 epoch++;profile=null;busy=false;section=0;
 $('#painel').hidden=true;$('#login').hidden=false;
 team.replaceChildren();for(const id of ['nome','area','nte','text'])$('#'+id).textContent='';
 form.reset();notice.textContent=text;form.querySelector('button').disabled=!navigator.onLine;
}
function draw(){
 if(!profile)return;
 const e=profile.equipes[team.selectedIndex]||profile.equipes[0];
 $('#area').textContent=e.area==='LEG'?'Legalização Escolar':'Escolas Extintas';
 $('h2').textContent=tabs[section];
 const rows=['A distribuição de atividades será habilitada na OCF-04.','A agenda será habilitada na OCF-04.',
 'Acesso confirmado. A sincronização de atividades ficará disponível na OCF-08.',
 'O histórico será exibido após a integração das atividades.',
 [profile.dispositivo,profile.id,e.coordenador?'Coordenador da equipe':'Técnico',...e.competencias.map(k=>labels[k])].join('\n')];
 $('#text').textContent=rows[section];
 [...$('nav').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===section)));
}
async function access(login=false){
 if(busy||!navigator.onLine)return;
 const token=++epoch;
 busy=true;form.querySelector('button').disabled=true;
 try{
  const pair=await device();
  const {challenge}=await post('desafio');
  const pub=b64(await crypto.subtle.exportKey('spki',pair.publicKey));
  const sig=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(challenge)));
  if(token!==epoch)return;
  const fields=login?Object.fromEntries(new FormData(form)):{};
  if(login){
   fields.code=fields.code.toUpperCase().replace(/[\s-]/g,'');
   form.elements.password.value='';form.elements.code.value='';
  }
  const data=await post(login?'entrar':'consultar',{...fields,pub,sig,challenge});
  if(token!==epoch)return;
  const old=team.value;
  profile=data;
  team.replaceChildren(...data.equipes.map(e=>new Option(e.nome,e.id)));
  if(data.equipes.some(e=>e.id===old))team.value=old;
  $('#nome').textContent=data.nome;$('#nte').textContent='NTE '+String(data.nte).padStart(2,'0');
  $('#login').hidden=true;$('#painel').hidden=false;notice.textContent='';draw();
 }catch(err){
  if(token!==epoch)return;
  const message=err.message==='503'?'Serviço indisponível. Verifique a configuração da aplicação.':
   err.message==='403'?(login?'Acesso recusado. Confira credenciais, código e autorização com o NTE.':profile?'Sessão encerrada. Confira a autorização do aparelho.':''):
   'Verifique a conexão e o armazenamento do navegador. Use uma janela normal em HTTPS.';
  localExit(message);
 }finally{if(token===epoch){busy=false;form.querySelector('button').disabled=false;}}
}
tabs.forEach((label,i)=>{
 const b=document.createElement('button');b.textContent=label;
 b.onclick=()=>{section=i;draw();};$('nav').append(b);
});
team.onchange=draw;
form.onsubmit=ev=>{
 ev.preventDefault();
 if(form.elements.code.value&&!/^[0-9A-F]{12}$/i.test(form.elements.code.value.replace(/[\s-]/g,''))){
  notice.textContent='Confira os 12 caracteres do código.';return;
 }
 notice.textContent='Verificando acesso…';access(true);
};
$('#sair').onclick=async()=>{
 localExit();form.querySelector('button').disabled=true;
 try{await post('sair');notice.textContent='Sessão encerrada.';}
 catch{notice.textContent='Não foi possível confirmar a saída. Limpe os dados deste site antes de compartilhar o aparelho.';}
 finally{form.querySelector('button').disabled=!navigator.onLine;}
};
function network(){
 $('#net').textContent=navigator.onLine?'Online':'Offline';
 if(!navigator.onLine)localExit('Conecte-se para validar o acesso. Apenas a tela inicial está disponível offline.');
 else{notice.textContent='';form.querySelector('button').disabled=busy;}
}
window.addEventListener('online',network);window.addEventListener('offline',network);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e;$('#install').hidden=false;});
$('#install').onclick=async()=>{await install.prompt();$('#install').hidden=true;install=null;};
document.addEventListener('visibilitychange',()=>{if(profile&&!document.hidden)access();});
setInterval(()=>{if(profile&&!document.hidden)access();},60000);
window.addEventListener('pagehide',()=>localExit());
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{notice.textContent='Instalação indisponível neste navegador.';});
network();
