/* Ortak müzik motoru: şarkıyı çözer, enstrüman seçer, eşlik yazar, gerçek enstrüman örnekleriyle çalar.
   Örnekler: FluidR3 GM (Frank Wen, CC BY 3.0), midi-js-soundfonts üzerinden. */
const Muzik=(()=>{
const BASE=new URL('.',document.currentScript.src).href,VER=new URL(document.currentScript.src).search,AD={piyano:'Piyano',gitar:'Gitar',celik:'Çelik telli gitar',flut:'Flüt',keman:'Keman',klarnet:'Klarnet',vibrafon:'Vibrafon',marimba:'Marimba',kutu:'Müzik kutusu',kalimba:'Kalimba',epiyano:'Elektrikli piyano',yaylilar:'Yaylılar',basgitar:'Bas gitar',kontrbas:'Kontrbas',arp:'Arp',davul:'Davul'};
const SUS={flut:1,keman:1,klarnet:1,yaylilar:1},HOME={piyano:72,gitar:67,celik:67,flut:78,keman:74,klarnet:70,vibrafon:72,marimba:72,kutu:79,kalimba:74,epiyano:70,arp:72};
const GAIN={piyano:1.2,gitar:1.3,celik:1.3,flut:1.05,keman:.85,klarnet:1.05,vibrafon:1.25,marimba:1.35,kutu:1.25,kalimba:1.35,epiyano:1.1,arp:1.35};
let ctx=null,idx=null,wk=null;const bank={},wait={};
const LEAD=['piyano','gitar','flut','keman','klarnet','vibrafon','marimba','kutu','kalimba','epiyano','arp'];
async function load(names){idx??=fetch(BASE+'ses/dizin.json').then(r=>{if(!r.ok)throw 0;return r.json()});let D;try{D=await idx}catch{idx=null;throw Error('ses')}
  await Promise.all([...new Set(names)].filter(n=>n!=='davul').map(n=>wait[n]??=(async()=>{const r=await fetch(BASE+'ses/'+n+'.bin');if(!r.ok)throw Error('ses');const b=await r.arrayBuffer();
    bank[n]=await Promise.all(D[n].map(async([p,o,l])=>{const a=await ctx.decodeAudioData(b.slice(o,o+l)),c=a.getChannelData(0);let m=0;for(let i=0;i<c.length;i+=4)m=Math.max(m,Math.abs(c[i]));let s=0;while(s<c.length&&Math.abs(c[s])<m*.02)s++;return{p,a,o:Math.max(0,s/a.sampleRate-.002)}}))})().catch(e=>{delete wait[n];throw e})))}
let live=[];
function play(n,p,at,d,v,dest,fade){const L=bank[n];if(!L)return;if(SUS[n]&&d>2.3){play(n,p,at+1.9,d-1.9,v,dest,.3);d=2;var far=.16}let b=L[0];for(const s of L)if(Math.abs(s.p-p)<Math.abs(b.p-p))b=s;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b.a;s.playbackRate.value=2**((p-b.p)/12);s.connect(g);g.connect(dest);
  const sus=SUS[n],end=at+(sus?Math.max(d,.12):Math.max(d*1.15,.3)),rl=far||(sus?.07:n==='basgitar'||n==='kontrbas'?.06:.22);if(fade){g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(v,at+fade)}else g.gain.setValueAtTime(v,at);g.gain.setValueAtTime(v,end);g.gain.setTargetAtTime(0,end,rl);s.start(at,b.o);s.stop(end+rl*6);live.push({s,g,e:end+rl*6})}
let dr=null;function drums(){const sr=ctx.sampleRate,mk=(d,f)=>{const b=ctx.createBuffer(1,sr*d,sr),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=f(i/sr);return b};let ph=0,z=0,y=0;return{k:mk(.3,t=>{ph+=2*Math.PI*(48+90*Math.exp(-t*38))/sr;return Math.sin(ph)*Math.exp(-t*13)*Math.min(1,t*900)}),s:mk(.18,t=>{const n=Math.random()*2-1;y+=.45*(n-y);return(y*.8+Math.sin(2*Math.PI*185*t)*.3)*Math.exp(-t*26)}),h:mk(.05,t=>{const n=Math.random()*2-1,v=n-z;z=n;return v*.3*Math.exp(-t*95)})}}
function drum(k,at,v,dest){dr??=drums();const s=ctx.createBufferSource(),g=ctx.createGain();g.gain.value=v;s.buffer=dr[k];s.connect(g);g.connect(dest);s.start(at);live.push({s,g,e:at+.4})}
function hush(){const t=ctx?ctx.currentTime:0;for(const l of live)try{l.g.gain.cancelScheduledValues(t);l.g.gain.setTargetAtTime(0,t,.015);l.s.stop(t+.1)}catch{}live=[]}
function fire(e,at,dest,k=1){if(live.length>400)live=live.filter(l=>l.e>ctx.currentTime);if(e.k==='davul')drum(e.i,at,e.v*k,dest);else play(e.i,e.p,at,e.d,e.v*k,dest)}
/* ---- Çözümleme ---- */
let run=0;
function ask(msg,prog){const id=++run;if(wk){wk.terminate();wk.no?.(Error('iptal'))}return new Promise((ok,no)=>{wk=new Worker(BASE+'muzik-worker.js'+VER);const w=wk;w.no=no;const end=()=>{w.terminate();if(wk===w)wk=null};w.onerror=e=>{end();no(Error(e.message||'worker'))};w.onmessage=e=>{const d=e.data;if(id!==run)return;if(d.p!==undefined)prog?.(d.p);else if(d.warn)console.warn(d.warn);else{end();d.err?no(Error(d.err)):ok(d.r)}};w.postMessage(msg)})}
async function analyze(b,prog,sens,max=90,rng,o){const D=Math.min(b.duration,max),R=(sr,ch)=>{const o=new OfflineAudioContext(ch,Math.ceil(D*sr),sr),s=o.createBufferSource();s.buffer=b;s.connect(o.destination);s.start();return o.startRendering()};
  const r=await R(16000,2),q=(await R(22050,1)).getChannelData(0),l=r.getChannelData(0),h=r.getChannelData(1),M=new Float32Array(l.length);let S=new Float32Array(l.length),e=0,m=1e-6;for(let i=0;i<l.length;i++){M[i]=(l[i]+h[i])/2;S[i]=(l[i]-h[i])/2;e+=S[i]*S[i];m=Math.max(m,Math.abs(M[i]))}for(let i=0;i<M.length;i++){M[i]/=m;S[i]/=m}if(e/M.length<1e-7)S=null;
  const x=Float32Array.from(q);let y=1e-6;for(const v of x)y=Math.max(y,Math.abs(v));for(let i=0;i<x.length;i++)x[i]*=.9/y;return ask({M,S,x,sens,rng,o},prog)}
const koma=N=>N.some(n=>Math.abs(n.p-Math.round(n.p))>.08);
const plain=N=>({notes:N.map(n=>({...n,s:1})),chords:null,bass:[],beats:[],bpm:Math.min(160,Math.max(60,60*N.length/(N[N.length-1].t-N[0].t+1)/2)),key:{r:((Math.round(N[N.length-1].p)%12)+12)%12,m:1},punch:0,tune:0,dem:koma(N)?N[N.length-1].p:null});
/* ---- Düzenleme: enstrümanlar ve eşlik şarkının hızına, tonuna, yoğunluğuna göre ---- */
function plan(a,o={}){const N=a.notes,B=a.beats,L=N[N.length-1].t+N[N.length-1].d-N[0].t,beat=60/a.bpm,slow=a.bpm<88||N.length/L<1.6,fast=a.bpm>116&&N.length/L>2.2,minor=a.key.m,len=N.reduce((s,n)=>s+n.d,0)/N.length;
  const h=(a.key.r*7+a.key.m*5+(a.chords?a.chords.length:0)*3+Math.round(a.bpm))%97,pick=l=>l[h%l.length];
  const lead=o.lead&&o.lead!=='oto'?o.lead:slow?pick(minor?['keman','piyano','klarnet','flut']:['piyano','flut','vibrafon','arp']):fast?pick(minor?['klarnet','marimba','gitar','epiyano']:['marimba','kutu','flut','kalimba']):pick(minor?['gitar','piyano','klarnet','keman']:['piyano','gitar','vibrafon','flut']);
  let lead2=lead;if(a.dem!=null&&(!o.lead||o.lead==='oto'))lead2=pick(['klarnet','keman','flut','arp','gitar']);
  const soft=['piyano','epiyano'].includes(lead),chd=slow?(soft?'gitar':pick(['piyano','arp','gitar'].filter(x=>x!==lead))):fast?(soft?'celik':pick(['epiyano','celik','piyano'].filter(x=>x!==lead))):(lead==='gitar'?'epiyano':pick(['gitar','celik','piyano'].filter(x=>x!==lead)));
  const parts=[{k:'melodi',i:lead2}];if(a.dem!=null&&o.eslik!==false)parts.push({k:'yayli',i:'yaylilar'});const ok=o.eslik!==false&&a.chords&&a.chords.length;if(ok){parts.push({k:'akor',i:chd});parts.push({k:'bas',i:slow||minor?'kontrbas':'basgitar'});if(slow||(minor&&len>.3))parts.push({k:'yayli',i:'yaylilar'});if(!slow&&a.punch>3.2)parts.push({k:'davul',i:'davul'})}
  const u=N.map(n=>n.p).sort((x,y)=>x-y),md=u[u.length>>1],T=a.tune||0,home=HOME[lead2]??72;let oc=12*Math.round((home-md)/12);
  const s=N.map(n=>n.s||1).sort((x,y)=>x-y),s0=s[Math.floor(s.length*.1)],s1=Math.max(s0+.01,s[Math.floor(s.length*.9)]);
  const notes=N.map((n,j)=>{const nx=N[j+1],gap=nx?nx.t-n.t:9;return{t:n.t,d:SUS[lead2]?Math.min(gap+.02,n.d+.04):Math.min(gap+.12,n.d+.12),q:n.p,p:n.p+oc+T+(n.k||0),v:(GAIN[lead2]||1)*(.72+.28*Math.max(0,Math.min(1,((n.s||1)-s0)/(s1-s0)))),i:lead2,k:'melodi'}});
  const ev=[];let chordNotes=[],bassNotes=[];
  if(a.dem!=null&&o.eslik!==false){const q=a.dem+oc,b=q-12*Math.round((q-50)/12),t=N[0].t,e=N[N.length-1].t+N[N.length-1].d-t+1.2;ev.push({t,d:e,p:b,v:.2,i:'yaylilar',k:'yayli'},{t,d:e,p:b+12,v:.1,i:'yaylilar',k:'yayli'})}
  if(ok){let v=null;const mid=Math.min(59,md+oc-13);for(const c of a.chords){const pc=[c.r,(c.r+(c.m?3:4))%12,(c.r+7)%12];let best=null,bs=1e9;for(let i=0;i<3;i++)for(let k=-1;k<2;k++){const b=mid-5+((pc[i]-(mid-5))%12+12)%12+12*k,w=[b,b+((pc[(i+1)%3]-b)%12+12)%12];w.push(w[1]+((pc[(i+2)%3]-w[1])%12+12)%12);const m=(w[0]+w[1]+w[2])/3;let z=Math.abs(m-mid)*1.2;if(v)for(let j=0;j<3;j++)z+=Math.abs(w[j]-v[j]);if(z<bs){bs=z;best=w}}v=c.v=best}
    // ölçü: akor değişimleri en çok hangi vuruşa denk geliyorsa orası birinci vuruş
    const nb=B.length-1,W=(m,f)=>{let x=0,y=0;for(const c of a.chords){y++;if((c.b-f+m*9)%m===0)x++}return x/(y||1)};let M=4,F=0,z=-1;for(const m of[4,3])for(let f=0;f<m;f++){const q=W(m,f)*(m===3?.78:1);if(q>z){z=q;M=m;F=f}}
    const at=t=>{let q=a.chords[0];for(const c of a.chords)if(c.t<=t+.03)q=c;return q},end=N[N.length-1].t+N[N.length-1].d+.1,quick=a.bpm>150;
    for(let i=0;i<nb;i++){const t=B[i],D=B[i+1]-t,c=at(t),w=c.v,m=((i-F)%M+M)%M;if(t>end||t<N[0].t-.6)continue;const E=(x,d,p,g)=>ev.push({t:t+x*D,d:d*D,p:p+T,v:g,i:chd,k:'akor'});
      if(slow){const o=[w[0],w[2],w[1]+(m%2?12:0),w[2]];E(0,1.6,o[m%2?2:0],.34);E(.5,1.3,o[m%2?3:1],.26)}
      else if(fast||quick){if(!quick||m%2){w.forEach((p,j)=>ev.push({t:t+(quick?0:.5)*D+j*.006,d:.34*D,p:p+T,v:.23,i:chd,k:'akor'}))}}
      else{w.forEach((p,j)=>ev.push({t:t+j*.014,d:(m===0?1.5:.8)*D,p:p+T,v:m===0?.27:m===2?.23:.17,i:chd,k:'akor'}));if(m%2)E(.5,.5,w[2],.18)}
      if(parts.some(p=>p.k==='davul')){const X=(i2,x,g)=>ev.push({t:t+x*D,d:.1,i:i2,v:g,k:'davul'});if(m===0||(M===4&&m===2))X('k',0,m?.34:.42);if(M===4?m%2:m===2)X('s',0,.2);X('h',0,.13);if(!quick)X('h',.5,.09)}}
    for(const b of a.bass)if(b.t<end&&b.t>N[0].t-.6){const e={t:b.t,d:b.d*.92,p:b.p+(b.p<33?12:0)+T,v:.5,i:slow||minor?'kontrbas':'basgitar',k:'bas'};ev.push(e);bassNotes.push(e)}
    for(const c of a.chords)if(c.t<end&&c.t+c.d>N[0].t-.6){chordNotes.push({t:Math.max(c.t,N[0].t-.6),d:c.d,p:c.v[0],n:1,m:c.m,r:c.r,k:'akor'});if(parts.some(p=>p.k==='yayli'))c.v.forEach((p,j)=>ev.push({t:Math.max(c.t,N[0].t-.6),d:c.d*.98,p:p+T+(j===0?0:0),v:.13,i:'yaylilar',k:'yayli'}))}
    const f=a.chords.filter(c=>c.t<=end).pop();if(f){f.v.forEach((p,j)=>ev.push({t:end+.15+j*.05,d:2.4,p:p+T,v:.3,i:chd,k:'akor'}));ev.push({t:end+.15,d:2.4,p:36+((f.r)%12+(0))%12+T,v:.5,i:slow||minor?'kontrbas':'basgitar',k:'bas'})}}
  for(const e of ev)e.v*=e.k==='yayli'?1:.78;
  // şarkının yükselip alçalmasını izle
  if(a.loud&&a.loud.length===B.length&&B.length>8){const s=[...a.loud].sort((x,y)=>x-y),md=s[s.length>>1]||1,sm=a.loud.map((_,i)=>{let q=0,n=0;for(let j=Math.max(0,i-3);j<Math.min(B.length,i+4);j++){q+=a.loud[j];n++}return Math.max(.72,Math.min(1.2,Math.sqrt(q/n/md)))});const at=t=>{let i=0,j=B.length-1;while(i<j){const m=i+j+1>>1;B[m]<=t?i=m:j=m-1}return sm[i]};for(const e of ev)e.v*=at(e.t);for(const e of notes)e.v*=.35+.65*at(e.t)}
  ev.sort((x,y)=>x.t-y.t);const names=['Do','Do♯','Re','Mi♭','Mi','Fa','Fa♯','Sol','La♭','La','Si♭','Si'];
  return{notes,ev,parts,chordNotes,bassNotes,beats:B,bpm:a.bpm,insts:[...new Set(parts.map(p=>p.i))],info:(a.dem!=null?'Karar sesi '+names[a.key.r]:a.chords?names[a.key.r]+(a.key.m?' minör':' majör')+(a.koma?', komalı':'')+', '+Math.round(a.bpm)+' vuruş':''),who:parts.map(p=>AD[p.i]).join(', ')}}
return{AD,LEAD,init:c=>{ctx=c},load,play,fire,hush,analyze,fromNotes:(n,b)=>koma(n)?Promise.resolve(plain(n)):ask({notes:n,beats:b}),plain,koma,plan,cancel:()=>{run++;if(wk){wk.terminate();wk.no?.(Error('iptal'));wk=null}}}
})();
