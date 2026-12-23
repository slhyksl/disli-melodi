/* Şarkı çözümleyici. Nota tanıma modeli: Spotify Basic Pitch (Apache 2.0). Hepsi cihazda çalışır. */
const FPS=142*22050/36164,LO=48,HI=88;let mdl=null;
// Ortak: vokal/solo belirginliği (yan kanaldakileri bastırır), yarım ton çözünürlük, 86.13 kare/sn
function salience(M,S,sr,lo,hi,FPS,nf,progress){
  const N=2048,half=N/2,win=new Float32Array(N),cs=new Float32Array(half),sn=new Float32Array(half),rev=new Uint16Array(N);
  for(let i=0;i<N;i++){win[i]=.5-.5*Math.cos(2*Math.PI*i/N);let r=0;for(let b=0;b<11;b++)if(i>>b&1)r|=1<<10-b;rev[i]=r}
  for(let i=0;i<half;i++){cs[i]=Math.cos(2*Math.PI*i/N);sn[i]=-Math.sin(2*Math.PI*i/N)}
  const P=hi-lo+1,sal=new Float32Array(nf*P),flux=new Float32Array(nf),re=new Float32Array(N),im=new Float32Array(N),mag=new Float32Array(half),prev=new Float32Array(half),pk=[];
  const top=Math.floor(5000*N/sr),bot=Math.floor(70*N/sr);let tx=0,ty=0;
  for(let t=0;t<nf;t++){
    const o=Math.round(t/FPS*sr)-half;
    for(let i=0;i<N;i++){const j=rev[i];re[j]=(M[o+i]||0)*win[i];im[j]=S?(S[o+i]||0)*win[i]:0}
    for(let s=2;s<=N;s<<=1){const h=s>>1,st=N/s;for(let i=0;i<N;i+=s)for(let k=0;k<h;k++){const a=i+k,b=a+h,c=cs[k*st],d=sn[k*st],x=re[b]*c-im[b]*d,y=re[b]*d+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}
    let fl=0;for(let k=1;k<half;k++){const q=N-k,mr=(re[k]+re[q])/2,mi=(im[k]-im[q])/2,m=Math.sqrt(mr*mr+mi*mi);let v=m;if(S){const a=(im[k]+im[q])/2,b=(re[q]-re[k])/2,s2=Math.sqrt(a*a+b*b);v=m*m/(m+1.5*s2+1e-9)}const l=Math.log1p(m*20);if(l>prev[k])fl+=l-prev[k];prev[k]=l;mag[k]=v}
    flux[t]=fl;pk.push([]);
    for(let k=bot;k<top;k++){const b=mag[k];if(b<1e-3||b<=mag[k-1]||b<mag[k+1])continue;const a=mag[k-1],c=mag[k+1],d=.5*(a-c)/(a-2*b+c||1),p=69+12*Math.log2((k+d)*sr/N/440),amp=Math.pow(b,.6);pk[t].push(p,amp);if(k>30){tx+=amp*Math.cos(2*Math.PI*p);ty+=amp*Math.sin(2*Math.PI*p)}}
    if(progress&&t%200===0)progress(t/nf)}
  const tune=Math.atan2(ty,tx)/(2*Math.PI); // şarkının akort kayması (yarım ton)
  for(let t=0;t<nf;t++){const L=pk[t];for(let i=0;i<L.length;i+=2){let w=1;for(let h=1;h<=8;h++,w*=.8){const p=L[i]-12*Math.log2(h)-tune-lo;if(p<-1)break;const c=Math.round(p);for(let j=c-1;j<=c+1;j++)if(j>=0&&j<P){const e=(j-p)/.45;sal[t*P+j]+=L[i+1]*w*Math.exp(-e*e)}}}}
  const mx=[];for(let t=0;t<nf;t++){let m=0;for(let p=0;p<P;p++)m=Math.max(m,sal[t*P+p]);mx.push(m)}const ref=mx.sort((a,b)=>a-b)[Math.floor(nf*.9)]||1;for(let i=0;i<sal.length;i++)sal[i]/=ref;
  const loud=new Float32Array(nf);for(let t=0;t<nf;t++){let q=0,n=0;const o=Math.round(t/FPS*sr);for(let i=o-1600;i<o+1600;i+=4)if(i>=0&&i<M.length){q+=M[i]*M[i];n++}loud[t]=Math.sqrt(q/(n||1))}
  return{sal,flux,tune,pk,loud}
}
const K0={wS:1,wF:.5,wO:.5,hi:.01,jump:.8,step:.3,wide:7,far:1,gap:.7,off:.65,minD:.11,on:.12,dip:.6};
function melody(sl,fr,on,nf,lo,hi,FPS,o){
  o={...K0,...o};const P=hi-lo+1,e=new Float32Array(nf*P),{sal}=sl;
  for(let t=0;t<nf;t++)for(let p=0;p<P;p++){const q=p+lo-21;let f=fr[t*88+q]||0,n=0;for(let d=-1;d<=1;d++)n=Math.max(n,on[(t+d)*88+q]||0);e[t*P+p]=o.wS*sal[t*P+p]*(o.gate?(.35+.65*Math.min(1,f*2.5)):1)+o.wF*f+o.wO*n+o.hi*(p-P/2)-(p+lo<(o.lo||0)||p+lo>(o.hiP||199)?9:0)}
  // Durumlar: 0..P-1 sesli, P..2P-1 sessiz ama son sesi hatırlar. Böylece aradan sonra da aynı sese yakın devam eder.
  const Z=2*P;let c=new Float32Array(Z),x=new Float32Array(Z);const bk=new Int16Array(nf*Z),J=new Float32Array(P);for(let d=1;d<P;d++)J[d]=o.jump+o.step*d+Math.max(0,d-o.wide)*o.far;
  const srt=[];for(let t=0;t<nf;t+=3){let m=0;for(let p=0;p<P;p++)m=Math.max(m,e[t*P+p]);srt.push(m)}srt.sort((a,b)=>a-b);const off=srt[Math.floor(srt.length*.7)]*o.off;
  for(let t=0;t<nf;t++){
    for(let p=0;p<P;p++){const n=Math.max(on[t*88+p+lo-21]||0,on[(t+1)*88+p+lo-21]||0),ease=1-.45*Math.min(1,n*1.5);let v=c[p],b=p;const u=c[P+p]-.3*ease;if(u>v){v=u;b=P+p}
      for(let q=0;q<P;q++)if(q!==p){const k=J[q>p?q-p:p-q]*ease;let w=c[q]-k;if(w>v){v=w;b=q}w=c[P+q]-.3*ease-k*o.gap;if(w>v){v=w;b=P+q}}
      x[p]=v+e[t*P+p];bk[t*Z+p]=b;
      if(c[p]-.3>c[P+p]){x[P+p]=c[p]-.3+off;bk[t*Z+P+p]=p}else{x[P+p]=c[P+p]+off;bk[t*Z+P+p]=P+p}}
    [c,x]=[x,c];if(t%400===0){let m=-1e9;for(const v of c)m=Math.max(m,v);for(let p=0;p<Z;p++)c[p]-=m}}
  const path=new Int16Array(nf);let s=0;for(let p=1;p<Z;p++)if(c[p]>c[s])s=p;for(let t=nf-1;t>=0;t--){path[t]=s>=P?-1:s;s=bk[t*Z+s]}
  let N=[];for(let t=0;t<nf;){const p=path[t];let u=t;while(u<nf&&path[u]===p)u++;if(p>=0){ // aynı sesin yeniden vuruluşu
      const q=p+lo-21;let st=t;for(let i=t+6;i<u-4;i++){let v=0,mn=9,pr=0,af=0;for(let j=-2;j<=2;j++)v=Math.max(v,on[(i+j)*88+q]||0);const S=j=>sal[j*P+p]||0;for(let j=i-5;j<=i+1;j++)mn=Math.min(mn,S(j));for(let j=Math.max(st,i-22);j<i-3;j++)pr=Math.max(pr,S(j));for(let j=i;j<Math.min(u,i+9);j++)af=Math.max(af,S(j));if(v>o.on&&i-st>=8&&S(i-1)<=mn*1.02&&mn<o.dip*pr&&mn<o.dip*af){N.push({a:st,b:i,p:p+lo});st=i;i+=5}}N.push({a:st,b:u,p:p+lo})}t=u}
  // başlangıcı gerçek vuruşa çek
  for(const n of N){const q=n.p-21;let b=0,bi=n.a;for(let i=Math.max(0,n.a-5);i<=n.a+5&&i<nf;i++){const v=on[i*88+q];if(v>b){b=v;bi=i}}if(b>.2)n.a=Math.min(bi,n.b-3);let s=0;for(let i=n.a;i<n.b;i++)s+=e[i*P+n.p-lo];n.s=s/(n.b-n.a)}
  N=N.filter(n=>(n.b-n.a)/FPS>=o.minD);
  return N.map(n=>({t:n.a/FPS,d:(n.b-n.a)/FPS,p:n.p,s:n.s}))
}
// ---- Ton, vuruş, akor, bas: melodiyi şarkının kendi armonisine oturtur
const MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],MIN=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
const SCL=[[0,2,4,5,7,9,11],[0,2,3,5,7,8,10]];
function corr(a,b){let ma=0,mb=0;for(let i=0;i<12;i++){ma+=a[i]/12;mb+=b[i]/12}let x=0,y=0,z=0;for(let i=0;i<12;i++){x+=(a[i]-ma)*(b[i]-mb);y+=(a[i]-ma)**2;z+=(b[i]-mb)**2}return x/Math.sqrt(y*z||1)}
function keyOf(ch){let best=null;for(let r=0;r<12;r++)for(let m=0;m<2;m++){const P=m?MIN:MAJ,q=Array.from({length:12},(_,i)=>P[(i-r+12)%12]),c=corr(ch,q);if(!best||c>best.c)best={r,m,c}}return best}
function beatsOf(flux,nf,FPS){ // tempo: özilinti, vuruş: dinamik programlama
  const f=new Float32Array(nf),W=Math.round(FPS*.4);for(let t=0;t<nf;t++){let s=0,n=0;for(let i=Math.max(0,t-W);i<Math.min(nf,t+W);i++){s+=flux[i];n++}f[t]=Math.max(0,flux[t]-s/n)}let sd=0;for(const v of f)sd+=v*v;sd=Math.sqrt(sd/nf)||1;for(let t=0;t<nf;t++)f[t]/=sd;
  const g=f.map((_,t)=>.25*(f[t-1]||0)+.5*f[t]+.25*(f[t+1]||0)),ac=l=>{const a=Math.floor(l),w=l-a;let s=0;for(let t=a+1;t<nf;t++)s+=g[t]*(g[t-a]*(1-w)+g[t-a-1]*w);return s/(nf-l)};
  let bp=0,bv=-1;for(let b=62;b<=180;b+=.5){const l=60*FPS/b,z=Math.log2(b/108),v=(ac(l)+.5*ac(2*l)+.25*ac(4*l)+.3*ac(l/2))*Math.exp(-.9*z*z);if(v>bv){bv=v;bp=b}}
  const L=60*FPS/bp,C=new Float32Array(nf),B=new Int32Array(nf).fill(-1);for(let t=0;t<nf;t++){let v=0,b=-1;for(let p=Math.max(0,Math.round(t-1.6*L));p<=t-L*.6;p++){const x=C[p]-90*Math.log(Math.max(1,t-p)/L)**2/4;if(x>v){v=x;b=p}}C[t]=v+g[t];B[t]=b}
  let e=nf-1;for(let t=Math.max(0,Math.floor(nf-L*1.2));t<nf;t++)if(C[t]>C[e])e=t;const r=[];for(let t=e;t>=0;t=B[t])r.push(t/FPS);r.reverse();
  while(r[0]>60/bp*.9)r.unshift(r[0]-60/bp);while(r[r.length-1]<nf/FPS-60/bp*.5)r.push(r[r.length-1]+60/bp);return{bpm:bp,beats:r}}
function chroma(fr,a,b,lo,hi,skip){const c=new Float32Array(12);for(let t=a;t<b;t++)for(let p=lo;p<=hi;p++){const v=fr[t*88+p-21];if(v>.18)c[p%12]+=v*(skip&&skip[t]===p?.35:1)}return c}
function arrange(mel,sl,fr,on,nf,FPS,given,bare){
  const all=chroma(fr,0,nf,33,84),low=chroma(fr,0,nf,28,50);for(const n of mel)all[n.p%12]+=n.d*FPS*.5;for(let i=0;i<12;i++)all[i]+=.6*low[i];let key=keyOf(all);const inK=p=>SCL[key.m].includes(((p-key.r)%12+12)%12)||(key.m&&((p-key.r)%12+12)%12===11);
  const{bpm,beats}=given&&given.length>4?{beats:given,bpm:60*(given.length-1)/(given[given.length-1]-given[0])}:beatsOf(sl.flux,nf,FPS),line=new Int16Array(nf);for(const n of mel)for(let t=Math.floor(n.t*FPS);t<(n.t+n.d)*FPS&&t<nf;t++)line[t]=n.p;
  // akorlar: vuruş başına 24 aday, Viterbi
  const nb=beats.length-1,F=t=>Math.max(0,Math.min(nf,Math.round(t*FPS))),St=[];for(let r=0;r<12;r++)for(let m=0;m<2;m++)St.push([r,m]);
  const dia=St.map(([r,m])=>{const t=[r,r+(m?3:4),r+7].filter(inK).length;if(!bare)return t===3?.09:t===2?-.02:-.14;const g=((r-key.r)%12+12)%12;return t<3&&!(key.m&&g===7&&!m)?-.5:g===0?.16:g===5||g===7?.12:0});let c=new Float32Array(24);const bk=[];const cost=new Float32Array(24).fill(0);
  for(let i=0;i<nb;i++){const a=F(beats[i]),b=F(beats[i+1]),h=chroma(fr,a,b,45,84,line),l=chroma(fr,a,b,28,50);let nh=0,nl=0;for(let k=0;k<12;k++){h[k]=Math.sqrt(h[k]);nh+=h[k]*h[k];l[k]=l[k];nl+=l[k]*l[k]}nh=Math.sqrt(nh)||1;nl=Math.sqrt(nl)||1;const x=new Float32Array(24),B=new Int8Array(24);let bi=0;for(let k=1;k<24;k++)if(c[k]>c[bi])bi=k;
    for(let k=0;k<24;k++){const[r,m]=St[k],s=(h[r]+h[(r+(m?3:4))%12]+h[(r+7)%12])/nh/1.732,z=(h[(r+(m?4:3))%12])/nh,em=s-.35*z+.35*l[r]/nl+.08*l[(r+7)%12]/nl+dia[k];const sw=c[bi]-(bare?(i%2?.9:.2):.42);if(c[k]>=sw){x[k]=c[k]+em;B[k]=k}else{x[k]=sw+em;B[k]=bi}}
    bk.push(B);c=x}
  let k=0;for(let i=1;i<24;i++)if(c[i]>c[k])k=i;const seq=new Array(nb);for(let i=nb-1;i>=0;i--){seq[i]=k;k=bk[i][k]}
  const chords=[];for(let i=0;i<nb;i++){const[r,m]=St[seq[i]],q=chords[chords.length-1];if(q&&q.r===r&&q.m===m)q.d=beats[i+1]-q.t;else chords.push({t:beats[i],d:beats[i+1]-beats[i],r,m,b:i})}
  {const w=new Float32Array(12);let s=0;for(const v of all)s+=v;for(let i=0;i<12;i++)w[i]=all[i]/s;for(const q of chords){const v=q.d/(nb*60/bpm);w[q.r]+=v*.5;w[(q.r+(q.m?3:4))%12]+=v*.3;w[(q.r+7)%12]+=v*.3}const e=chords[chords.length-1];w[e.r]+=.05;w[chords[0].r]+=.05;key=keyOf(w)}
  const chordAt=t=>{let q=chords[0];for(const x of chords)if(x.t<=t+.03)q=x;return q},inC=(p,t)=>{const q=chordAt(t);return q&&[q.r,(q.r+(q.m?3:4))%12,(q.r+7)%12].includes(((p%12)+12)%12)};
  // melodiyi temizle
  const P=88-48+1,sal=(n,p)=>{let s=0;const a=F(n.t),b=F(n.t+n.d);for(let t=a;t<b;t++)s+=(sl.sal[t*P+p-48]||0)+.6*(fr[t*88+p-21]||0);return s/(b-a||1)};
  const reg=[];mel.forEach((n,i)=>{const w=[];for(let j=Math.max(0,i-7);j<Math.min(mel.length,i+8);j++)if(j!==i)for(let k=0;k<Math.min(6,Math.ceil(mel[j].d/.12));k++)w.push(mel[j].p);w.sort((x,y)=>x-y);reg.push(w.length?w[w.length>>1]:n.p)});
  const out=[];mel.forEach((n,i)=>{const o={...n},md=reg[i];
    // çevresindeki notalardan bir oktav kaçanları kendi bölgesine getir
    if(Math.abs(o.p-md)>=9){const q=o.p+12*Math.round((md-o.p)/12),pv=out.length?out[out.length-1].p:md;if(q!==o.p&&q>=48&&q<=88&&Math.abs(q-md)<=6&&Math.abs(q-pv)<Math.abs(o.p-pv))o.p=q}
    if(!inK(o.p)&&!inC(o.p,o.t)){const a=sal(o,o.p),u=sal(o,o.p+1),d=sal(o,o.p-1);const q=u>d?1:-1,e=Math.max(u,d);if(o.d<.14||e>a*.8)o.p+=inK(o.p+q)?q:-q;else if(o.d<.3&&a<.5)return}
    out.push(o)});
  // ritmi vuruşun dörtte birine yaklaştır
  for(const n of out){let i=0;while(i<nb-1&&beats[i+1]<=n.t)i++;const L=beats[i+1]-beats[i],u=(n.t-beats[i])/L,g4=Math.round(u*4)/4,g3=Math.round(u*3)/3,g=Math.abs(g4-u)<=Math.abs(g3-u)+.04?g4:g3,e=(g-u)*L;if(Math.abs(e)<.07){const k=Math.max(-.045,Math.min(.045,e*.75));n.t+=k;n.d=Math.max(.08,n.d-k)}}
  out.sort((a,b)=>a.t-b.t);const M=[];for(const n of out){const l=M[M.length-1];if(l&&n.t-l.t<.06){if(n.d>l.d){n.t=l.t;M[M.length-1]=n}continue}if(l&&l.t+l.d>n.t)l.d=n.t-l.t;if(l&&l.p===n.p&&n.t-l.t-l.d<.03&&l.d<.11){l.d=n.t+n.d-l.t;continue}M.push(n)}
  // komalı sesler: bir perde şarkı boyunca hep aynı yöne kayıksa yuvarlama, olduğu gibi çal
  let koma=0;if(sl.pk){const dv=Array.from({length:12},()=>[]),dev=n=>{const v=[];for(let t=F(n.t+.04);t<F(n.t+n.d-.03);t+=2){const L=sl.pk[t];if(!L)continue;let bs=-1,bx=0;
      for(let x=-.6;x<=.601;x+=.05){let s=0;for(let i=0;i<L.length;i+=2){const u=L[i]-sl.tune-n.p-x,h=Math.round(2**(u/12));if(h<1||h>10)continue;const e=u-12*Math.log2(h);if(e<.3&&e>-.3)s+=L[i+1]*Math.exp(-((e/.12)**2))}if(s>bs){bs=s;bx=x}}v.push(bx)}v.sort((a,b)=>a-b);return v.length>2?v[v.length>>1]:null};
    let tot=0;const al=[];for(const n of M){tot+=n.d;n.dv=n.d>.12?dev(n):null;if(n.dv!==null){dv[n.p%12].push(n);al.push(n.dv)}}al.sort((a,b)=>a-b);const z=al[al.length>>1]||0;
    dv.forEach((L,pc)=>{const w=L.reduce((s,n)=>s+n.d,0);if(L.length<5||w/tot<.04)return;const s=L.map(n=>n.dv-z).sort((a,b)=>a-b),md=s[s.length>>1];if(md>-.18)return;const sg=Math.sign(md),far=s.filter(x=>x*sg>.13);if(far.length<s.length*.6)return;
      const k=Math.max(-.5,Math.min(.5,far.reduce((a,b)=>a+b,0)/far.length*1.15));koma++;for(const n of M)if(n.p%12===pc)n.k=k;
      for(const n of M)if((n.p-sg)%12===pc%12&&n.dv!==null&&(n.dv-z)*-sg>.3){n.p-=sg;n.k=k}})}
  // bas: şarkının kendi bas notası, akora uymuyorsa akorun kökü
  const bass=[];for(let i=0;i<nb;i++){const a=F(beats[i]),b=F(beats[i+1]);let bp=0,bv=0,hit=0;for(let p=28;p<=52;p++){let s=0;for(let t=a;t<b;t++)s+=fr[t*88+p-21];s=s/(b-a||1)*(1-.012*(p-28));if(s>bv){bv=s;bp=p}for(let t=a-3;t<a+6;t++)if(t>=0)hit=Math.max(hit,on[t*88+p-21]||0)}
    const q=chordAt(beats[i]),nw=chords.some(x=>Math.abs(x.t-beats[i])<.02),pc=bv>.2&&inC(bp,beats[i])&&!(nw&&bv<.4)?bp%12:q.r;const p=28+((pc-28)%12+12)%12,l=bass[bass.length-1];if(l&&l.p===p&&!nw&&hit<.3&&l.n<2){l.d+=beats[i+1]-beats[i];l.n++}else bass.push({t:beats[i],d:beats[i+1]-beats[i],p,n:1,e:bv})}
  let lowE=0,hiE=0;for(let t=0;t<nf;t+=4)for(let p=28;p<=96;p++){const v=fr[t*88+p-21];if(v>.25){if(p<=50)lowE+=v;else hiE+=v}}
  let fm=0;for(let t=0;t<nf;t++)fm+=sl.flux[t]/nf;let pk=0;for(const b of beats){let m=0;for(let j=-3;j<=3;j++)m=Math.max(m,sl.flux[F(b)+j]||0);pk+=m/fm/beats.length}
  let lm=1e-6;for(const v of sl.loud||[])lm=Math.max(lm,v);const loud=beats.map(b=>sl.loud?sl.loud[Math.min(nf-1,F(b+.15))]/lm:1);
  return{koma,loud,notes:M,chords,bass,beats,bpm,key,tune:sl.tune,bassy:lowE/(hiE||1),punch:pk}
}

async function model(){if(mdl)return mdl;importScripts('model/tf-kucuk.js');const{tf,loadGraphModel,setWasmPaths}=self.TF;setWasmPaths(new URL('model/',self.location.href).href);await tf.setBackend('wasm');await tf.ready();mdl={tf,m:await loadGraphModel(new URL('model/model.json',self.location.href).href)};return mdl}
async function neural(x,prog){const{tf,m}=await model(),N=43844,H=N-7680,b=new Float32Array(x.length+3840);b.set(x,3840);const F=[],O=[],T=Math.ceil(b.length/H);
  for(let i=0;i<T;i++){const w=new Float32Array(N);w.set(b.subarray(i*H,i*H+N));const q=tf.tensor(w,[1,N,1]),r=m.execute(q,['Identity_1:0','Identity_2:0']);F.push(r[0].dataSync().slice(15*88,157*88));O.push(r[1].dataSync().slice(15*88,157*88));q.dispose();r.forEach(z=>z.dispose());prog((i+1)/T)}
  const cat=L=>{const z=new Float32Array(L.length*142*88);L.forEach((v,i)=>z.set(v,i*142*88));return z};return[cat(F),cat(O)]}
// Model yüklenemezse: belirginlikten yaklaşık değer
function rough(sl,nf){const fr=new Float32Array(nf*88),on=new Float32Array(nf*88),P=HI-LO+1;for(let t=0;t<nf;t++)for(let p=0;p<P;p++){const v=Math.min(1,sl.sal[t*P+p]*.6);fr[t*88+p+LO-21]=v>.2?v:0;if(t>2&&v>.35&&sl.sal[(t-3)*P+p]*.6<v*.55)on[t*88+p+LO-21]=v}return[fr,on]}
// Notası bilinen ezgi: aynı düzenleyici, sentetik girdiyle
function fromNotes(ns,beats){const end=ns[ns.length-1].t+ns[ns.length-1].d+1,nf=Math.ceil(end*FPS),P=HI-LO+1,fr=new Float32Array(nf*88),on=new Float32Array(nf*88),sal=new Float32Array(nf*P),flux=new Float32Array(nf);
  for(const n of ns){const a=Math.round(n.t*FPS),p=Math.round(n.p),b=Math.min(nf,Math.round((n.t+Math.max(.1,n.d))*FPS));if(p<21||p>108)continue;flux[a]+=1+n.d;for(let t=a;t<b;t++){fr[t*88+p-21]=.8;if(p>=LO&&p<=HI)sal[t*P+p-LO]=1}on[a*88+p-21]=.9}
  const r=arrange(ns.filter(n=>n.p>=LO&&n.p<=HI).map(n=>({...n,p:Math.round(n.p),s:1})),{sal,flux,tune:0},fr,on,nf,FPS,beats&&beats.filter(b=>b<end),true);r.notes=ns.map(n=>({...n,s:1}));r.punch=0;return r}
onmessage=async e=>{const d=e.data;try{if(d.notes)return postMessage({r:fromNotes(d.notes,d.beats)});
  const nf0=Math.floor(d.M.length/16000*FPS);let fr,on,sl;const say=p=>postMessage({p});
  try{[fr,on]=await neural(d.x,p=>say(.05+.7*p))}catch(q){postMessage({warn:String(q)})}
  const nf=fr?Math.min(nf0,fr.length/88):nf0;sl=salience(d.M,d.S,16000,LO,HI,FPS,nf,p=>say(.75+.2*p));if(!fr)[fr,on]=rough(sl,nf);
  const o={...d.o};if(d.sens)o.off=d.sens;if(d.rng){o.lo=d.rng[0];o.hiP=d.rng[1]}const m=melody(sl,fr,on,nf,LO,HI,FPS,o);if(m.length<3)return postMessage({r:{notes:[]}});postMessage({r:arrange(m,sl,fr,on,nf,FPS)})}catch(q){postMessage({err:String(q&&q.stack||q)})}}
