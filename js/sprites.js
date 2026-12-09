/* Biostorm · Pixel-Sprites: eingebaute Erzeugung (Rückfall, falls eine PNG in assets/ fehlt) */
/* ---------- Pixel-Renderer: Welt in 240x320, Sprites mit Höhenfeld-Licht (2,5D), Text darüber scharf ---------- */
const LW=240,LH=320,lc=document.getElementById('lo'),L=lc.getContext('2d');lc.width=LW;lc.height=LH;L.imageSmoothingEnabled=false;
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>v/16-.47);
const rgbOf=c=>{const n=parseInt(c.slice(1),16);return[n>>16,(n>>8)&255,n&255]};
const RAMP={steel:['#0e1219','#1d2430','#323d4f','#56647a','#8a99b0','#c9d4e2'],steel2:['#120f0e','#29201c','#43362f','#6a5749','#9b8471','#d5c2ab'],
 glass1:['#03161e','#073344','#0f6680','#2fb4d6','#9cf0ff'],glass2:['#1e0e02','#45230a','#80460f','#d6861f','#ffd98a'],
 flesh:['#12070b','#2c0e18','#521a2b','#83304a','#b85a6f','#e29a9f'],chitin:['#07100c','#0f2219','#1d3a2a','#33583f','#5c8560','#9cbf8f'],
 bone:['#14120e','#2a261e','#4a4334','#756a52','#a99a7a','#ddd0b0'],purple:['#0c0714','#1d1030','#342052','#55367d','#8461b0','#bda2e0'],
 metal:['#080a0e','#141921','#252d3a','#3d4859','#62718a','#9aaac0'],rust:['#100905','#25140b','#432514','#6a3d22','#9a6038','#cf9462'],
 hazard:['#151004','#3a2b06','#6e520c','#b38a18','#e8bf3a','#fff08a'],fire:['#2a0d0a','#6b1d10','#b3401a','#f07a24','#ffc24a','#fff4c8'],
 red:['#1a0303','#4a0808','#8a1010','#d42a1a','#ff6a3a','#ffd0a0']};
const RGB={};for(const k in RAMP)RGB[k]=RAMP[k].map(rgbOf);
const hash=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
const vnoise=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),u=x-xi,v=y-yi,s=t=>t*t*(3-2*t),a=hash(xi,yi),b=hash(xi+1,yi),c=hash(xi,yi+1),d=hash(xi+1,yi+1),su=s(u),sv=s(v);return a+(b-a)*su+(c-a)*sv+(a-b-c+d)*su*sv};
function fx(c){const mk=col=>{const n=document.createElement('canvas');n.width=c.width;n.height=c.height;const g=n.getContext('2d');g.drawImage(c,0,0);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,n.width,n.height);return n};
 return{img:c,w:c.width,h:c.height,wh:mk('#ffffff'),sh:mk('rgba(0,0,0,.45)')}}
/* fn(u,v,x,y) -> null | {h: Höhe in Pixeln, m: Farbrampe, t: Tonversatz, c: Leuchtfarbe} */
function mkSpr(w,h,fn,outline='#06070a'){const cell=new Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)cell[y*w+x]=fn((x+.5)/w*2-1,(y+.5)/h*2-1,x,y)||null;
 const Hh=(x,y)=>x<0||y<0||x>=w||y>=h||!cell[y*w+x]?0:cell[y*w+x].h,oc=outline&&rgbOf(outline);
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),id=g.createImageData(w,h),d=id.data;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=(y*w+x)*4,k=cell[y*w+x];
  if(!k){if(oc&&(Hh(x-1,y)||Hh(x+1,y)||Hh(x,y-1)||Hh(x,y+1))){d[o]=oc[0];d[o+1]=oc[1];d[o+2]=oc[2];d[o+3]=255}continue}
  let col;if(k.c)col=rgbOf(k.c);else{const nx=(Hh(x-1,y)-Hh(x+1,y))*.5,ny=(Hh(x,y-1)-Hh(x,y+1))*.5,dl=(nx*-.5+ny*-.62+.6)/Math.hypot(nx,ny,1);
   const r=k.m,v=clamp(.1+.95*Math.max(0,dl),0,1);col=rgbOf(r[clamp(Math.round(v*(r.length-1)+BAY[(y&3)*4+(x&3)]*.9+(k.t||0)),0,r.length-1)])}
  d[o]=col[0];d[o+1]=col[1];d[o+2]=col[2];d[o+3]=k.a||255}
 g.putImageData(id,0,0);return fx(c)}
const ell=(u,v,cx,cy,rx,ry,hh)=>{const q=1-((u-cx)/rx)**2-((v-cy)/ry)**2;return q>0?Math.sqrt(q)*hh:0};
const Pt=(h,m,x)=>h>0?Object.assign({h,m},x):null;
const Un=(...ps)=>{let b=null;for(const p of ps)if(p&&(!b||p.h>=b.h))b=p;return b};
const rot=(u,v,a)=>[u*Math.cos(a)+v*Math.sin(a),-u*Math.sin(a)+v*Math.cos(a)];
const GLYPH={P:['111','101','111','100','100'],E:['111','100','110','100','111'],R:['110','101','110','101','101']};

const SP={};
function shipSpr(i,tilt){const hull=i?RAMP.steel2:RAMP.steel,acc=i?'#ffb02e':'#38e8ff',sx=1-Math.abs(tilt)*.2;
 return mkSpr(18,20,(u0,v)=>{const u=u0/sx,tl0=tilt*u*2.4,ps=[],T=(h,k=1)=>h>0?Math.max(.5,h+tl0*k):0;
  ps.push(Pt(T(ell(u,v,0,.02,.3,.98,7),.3),hull));
  if(!i){if(v>-.25&&v<.74&&Math.abs(u)<(v+.25)*1.05)ps.push(Pt(T(2.6-Math.abs(u)*1.3),hull,{t:v>.55?-1:0}))}
  else{if(v>-.1&&v<.78&&Math.abs(u)<.55+.45*(v+.1)/.88)ps.push(Pt(T(2.3-Math.abs(u)*.9),hull,{t:Math.abs(u)>.72?-1:0}));for(const s of[-1,1])ps.push(Pt(T(ell(u,v,s*.55,-.25,.14,.62,4)),hull))}
  for(const s of[-1,1])ps.push(Pt(T(ell(u,v,s*(i?.55:.42),.72,.14,.26,4.2)),RAMP.metal));
  ps.push(Pt(ell(u,v,0,-.3,.13,.28,8.6),i?RAMP.glass2:RAMP.glass1));
  if(Math.abs(Math.abs(u)-.88)<.09&&Math.abs(v-.62)<.07)return{h:3,c:acc};
  return Un(...ps)})}
function buildSprites(){
 for(const i of[0,1])SP['ship'+i]=[-1,-.5,0,.5,1].map(t=>shipSpr(i,t));
 // Bio
 SP.segB=mkSpr(10,10,(u,v)=>Un(Pt(ell(u,v,0,0,.95,.95,5),RAMP.flesh),v<-.05?Pt(ell(u,v,0,-.1,.85,.75,5.4),RAMP.chitin,{t:Math.abs(u)<.1?-1:0}):null));
 SP.headB=mkSpr(12,12,(u,v)=>{if(Math.hypot(Math.abs(u)-.38,v-.3)<.16)return{h:6,c:'#c6ff5e'};return Un(Pt(ell(u,v,0,0,.95,.95,6),RAMP.flesh),v<.1?Pt(ell(u,v,0,-.15,.9,.75,6.6),RAMP.chitin):null,Pt(ell(u,v,0,.85,.35,.3,3),RAMP.bone))});
 SP.sporeB=mkSpr(12,12,(u,v)=>{const r=Math.hypot(u,v),a=Math.atan2(v,u),da=Math.abs(((a*8/TAU)%1+1.5)%1-.5);if(r<.18)return{h:6,c:'#c6ff5e'};
  return Un(Pt(ell(u,v,0,0,.62,.62,4.5),RAMP.chitin),r<1&&da<.2*(1-r)+.04?Pt((1-r)*6,RAMP.bone):null)});
 SP.jellyB=mkSpr(18,14,(u,v)=>{if(v>.45)return null;if(Math.hypot(u,v+.05)<.2)return{h:7,c:'#e7b8ff'};return Pt(ell(u,v,0,.45,.98,1.35,7),RAMP.purple,{t:Math.sin(u*9)>.75?-1:0})});
 SP.dartB=Array.from({length:16},(_,k)=>mkSpr(12,12,(u0,v0)=>{const[u,v]=rot(u0,v0,k/16*TAU);if(Math.hypot(u-.62,v)<.13)return{h:5,c:'#ff3b30'};
  return Un(Pt(ell(u,v,.05,0,.75,.27,4),RAMP.bone),Pt(ell(u,v,-.25,.45,.38,.28,1.6),RAMP.purple),Pt(ell(u,v,-.25,-.45,.38,.28,1.6),RAMP.purple))}));
 SP.barnB=mkSpr(12,12,(u,v)=>{const a=Math.atan2(v,u+1);return Pt(ell(u,v,-1,0,1.55,.95,6),RAMP.bone,{t:Math.abs(Math.sin(a*5))<.25?-1:0})});
 SP.splitB=mkSpr(22,22,(u,v)=>{for(let k=0;k<6;k++){const a=k/6*TAU+.4;if(Math.hypot(u-Math.cos(a)*.55,v-Math.sin(a)*.55)<.11)return{h:9,c:'#ff6a3d'}}
  return Pt(ell(u,v,0,0,.92,.92,10),RAMP.flesh,{t:Math.abs(Math.sin(u*7+Math.sin(v*5)*2))<.18?-1.4:0})});
 SP.miniB=mkSpr(8,8,(u,v)=>Math.hypot(u,v)<.25?{h:4,c:'#ff6a3d'}:Pt(ell(u,v,0,0,.9,.9,4),RAMP.flesh));
 // Militär
 const box=(u,v,rx,ry,hh)=>{const q=1-Math.abs(u/rx)**4-Math.abs(v/ry)**4;return q>0?Math.min(1,q*3)*hh:0};
 SP.segM=mkSpr(10,10,(u,v)=>Pt(box(u,v,.92,.92,4),Math.abs(v)<.22?RAMP.hazard:RAMP.metal,{t:Math.abs(v)<.22&&(Math.floor((u+1)*3)%2)?-2:0}));
 SP.headM=mkSpr(12,12,(u,v)=>{if(Math.abs(u)<.42&&Math.abs(v-.5)<.13)return{h:5,c:'#ff3b30'};return Un(Pt(box(u,v,.95,.95,5),RAMP.metal),Pt(ell(u,v,0,-.2,.5,.45,6),RAMP.steel))});
 SP.sporeM=mkSpr(12,12,(u,v)=>{const r=Math.hypot(u,v);if(r<.15)return{h:6,c:'#ff3b30'};
  return Un(Pt(ell(u,v,0,0,.45,.45,5),RAMP.metal),r<.92&&(Math.abs(u-v)<.24||Math.abs(u+v)<.24)?Pt(2.2,RAMP.metal):null,...[[1,1],[1,-1],[-1,1],[-1,-1]].map(([a,b])=>Pt(ell(u,v,a*.66,b*.66,.26,.26,3),RAMP.rust)))});
 SP.jellyM=mkSpr(18,14,(u,v)=>{const wd=.32+.62*(1-(v+1)/2);if(Math.hypot(u,v-.05)<.16)return{h:6,c:'#ff4a2a'};
  const can=Math.abs(Math.abs(u)-.52)<.1&&v>.1?Pt(4,RAMP.steel):null;
  return Un(Math.abs(u)<wd&&v>-.95&&v<.85?Pt(2+Math.min(1,(wd-Math.abs(u))*6)*2.5,RAMP.metal,{t:v<-.6&&((Math.floor((u+1)*6))%2)?-2:0}):null,can)});
 SP.dartM=Array.from({length:16},(_,k)=>mkSpr(12,12,(u0,v0)=>{const[u,v]=rot(u0,v0,k/16*TAU);
  return Un(u>-.8&&u<.6&&Math.abs(v)<.2?Pt(3,RAMP.steel):null,Pt(ell(u,v,.6,0,.28,.2,3.5),RAMP.red),u<-.5&&u>-.85&&Math.abs(v)<.48?Pt(1.4,RAMP.metal):null)}));
 SP.barnM=mkSpr(12,12,(u,v)=>Un(u<-.35?Pt(box(u+.7,v,.4,.95,3),RAMP.hazard,{t:(Math.floor((v+1)*4)%2)?-2:0}):null,Pt(ell(u,v,-.5,0,.85,.72,5.5),RAMP.metal)));
 SP.splitM=mkSpr(22,22,(u,v)=>{const a=Math.atan2(v,u),r=Math.hypot(u,v);for(let k=0;k<4;k++){const b=k/4*TAU+.8;if(Math.hypot(u-Math.cos(b)*.45,v-Math.sin(b)*.45)<.09)return{h:11,c:'#ff3b30'}}
  return Un(Pt(ell(u,v,0,0,.8,.8,10),RAMP.metal,{t:(Math.abs(u)<.05||Math.abs(v)<.05)?-2:0}),r<1&&Math.abs(((a*8/TAU)%1+1.5)%1-.5)<.12&&r>.7?Pt(4,RAMP.rust):null)});
 SP.miniM=mkSpr(8,8,(u,v)=>Math.hypot(u,v)<.25?{h:4,c:'#ff3b30'}:Pt(ell(u,v,0,0,.9,.9,4),RAMP.metal));
 // Bosse
 SP.bossB=mkSpr(84,70,(u,v)=>{const r=Math.hypot(u,v*1.05),a=Math.atan2(v,u);if(ell(u,v,0,.05,.42,.36,1))return{h:.6,m:RAMP.flesh,t:-6};
  return Un(Pt(ell(u,v,0,0,.97,.97,24),RAMP.flesh,{t:Math.abs(Math.sin(u*9+Math.sin(v*7)*2))<.14?-1.5:0}),r>.5&&Math.sin(a*9)>.5?Pt(ell(u,v,0,0,.99,.99,25.5),RAMP.chitin):null)});
 SP.bossM=mkSpr(64,50,(u,v,x,y)=>{const oc=Math.max(Math.abs(u),Math.abs(v),(Math.abs(u)+Math.abs(v))/1.35);if(oc>.96)return null;if(ell(u,v,0,0,.34,.42,1))return{h:.5,m:RAMP.metal,t:-6};
  for(const s of[-1,1])if(Math.hypot(u-s*.62,v-.5)<.17)return Pt(ell(u,v,s*.62,.5,.17,.17,9)+6,RAMP.steel);
  return Pt(Math.min((.96-oc)*40,6),v>.68?RAMP.hazard:RAMP.metal,{t:(v>.68&&((x+y)%6<3))?-2:(x%8==0||y%8==0)?-1:0})});
 SP.shellB=mkSpr(30,24,(u,v)=>{const a=Math.atan2(v,u);return Pt(ell(u,v,0,0,.98,.98,9),RAMP.chitin,{t:Math.abs(Math.sin(a*3))<.12||Math.abs(u)<.06?-2:0})});
 SP.nodeB=mkSpr(16,16,(u,v)=>{const r=Math.hypot(u,v);if(r<.28)return{h:7,c:r<.14?'#fff8c0':'#c6ff5e'};return Pt(ell(u,v,0,0,.95,.95,7),RAMP.flesh,{t:Math.abs(Math.sin(Math.atan2(v,u)*4))<.2?-1:0})});
 SP.pylon=mkSpr(14,20,(u,v)=>{if(Math.abs(u)<.3&&Math.abs(v)<.25)return{h:5,c:Math.abs(v)<.1?'#e0fbff':'#38e8ff'};return Un(Pt(box(u,v,.75,.98,4),RAMP.metal,{t:Math.abs(v)>.75?-1:0}),Math.abs(v)>.6?Pt(box(u,v,.98,.98,3),RAMP.hazard,{t:((u*4+v*4+8)|0)%2?-2:0}):null)});
 SP.reactor=mkSpr(84,84,(u,v)=>{const r=Math.hypot(u,v),a=Math.atan2(v,u),n=vnoise(u*4+3,v*4+7);if(r>.97)return null;if(r<.28)return{h:1,m:RAMP.metal,t:-6};
  if(n>.6&&r>.45)return Pt(ell(u,v,0,0,1,1,26)+3,RAMP.flesh,{t:Math.abs(Math.sin(n*14))<.2?-1.5:0});
  return Pt(ell(u,v,0,0,1,1,26),r<.5?RAMP.steel:RAMP.metal,{t:Math.abs(Math.sin(a*8))<.08||Math.abs(r-.5)<.03?-2:r>.86&&((a*12|0)%2)?1:0})});
 SP.hoseSeg=mkSpr(9,9,(u,v)=>Pt(ell(u,v,0,0,.95,.95,4),RAMP.rust,{t:Math.abs(v)<.15?-1:0}));
 SP.valve=mkSpr(16,16,(u,v)=>{const r=Math.hypot(u,v);if(r<.25)return{h:6,c:(r<.12)?'#ffd0a0':'#ff3b30'};return Pt(ell(u,v,0,0,.95,.95,6),r>.6?RAMP.hazard:RAMP.metal,{t:r>.6&&((Math.atan2(v,u)*4/Math.PI+8|0)%2)?-2:0})});
 SP.armB=mkSpr(10,10,(u,v)=>Un(Pt(ell(u,v,0,0,.95,.95,5),RAMP.flesh),v<0?Pt(ell(u,v,0,-.1,.8,.7,5.4),RAMP.chitin):null));
 SP.armM=mkSpr(10,10,(u,v)=>Pt(box(u,v,.9,.9,4),Math.abs(u)<.25?RAMP.hazard:RAMP.metal));
 SP.sclera=mkSpr(24,18,(u,v)=>Pt(ell(u,v,0,0,.98,.98,7),RAMP.bone,{t:1}));
 SP.iris=mkSpr(10,10,(u,v)=>{const r=Math.hypot(u,v);return r<.95?{h:3,c:r<.4?'#fff08a':r<.75?'#e8bf3a':'#8a5a0c'}:null},null);
 SP.lens=mkSpr(12,14,(u,v)=>{const r=Math.hypot(u,v*.85);return r<.95?{h:3,c:r<.3?'#ffd0a0':r<.6?'#ff3b30':'#8a1010'}:null},null);
 // Pickups, Kugeln, Händler, Planet
 SP.gem=[1,.6,.22,.6].map(sc=>mkSpr(6,8,(u,v)=>Math.abs(u/sc)+Math.abs(v)<1?Pt(3-Math.abs(v)*2,RAMP.hazard,{t:1}):null));
 for(const g in GLYPH){const col={P:'#ff3b6b',E:'#38e8ff',R:'#ffd25e'}[g];SP['cap'+g]=mkSpr(11,11,(u,v,x,y)=>{const gx=x-4,gy=y-3;if(gx>=0&&gx<3&&gy>=0&&gy<5&&GLYPH[g][gy][gx]=='1')return{h:4,c:col};return Pt(box(u,v,.95,.95,4),RAMP.steel)})}
 SP.merchant=mkSpr(40,44,(u,v)=>{for(const[ex,ey]of[[-.2,-.22],[.18,-.26],[0,-.06]])if(Math.hypot(u-ex,v-ey)<.07)return{h:9,c:'#c6ff5e'};
  if(ell(u,v,0,-.15,.38,.32,1))return{h:.5,m:RAMP.purple,t:-6};
  return Un(Pt(ell(u,v,0,-.2,.62,.62,12),RAMP.purple),Pt(ell(u,v,0,.75,.98,.55,10),RAMP.purple,{t:Math.abs(u)<.06?-1:0}),Pt(ell(u,v,.55,.45,.18,.18,13),RAMP.hazard))});
 SP.planet=mkSpr(150,150,(u,v)=>{const q=ell(u,v,0,0,1,1,70);if(!q)return null;const n=vnoise(u*5+9,v*5+3)+vnoise(u*11,v*11)*.5;
  return Pt(q,n>.95?RAMP.chitin:RAMP.flesh,{t:-1.5+(n>1.1?1:0)+(Math.abs(Math.sin(n*9))<.15?-1:0)})},null);
 SP.expl=Array.from({length:7},(_,f)=>{const c=document.createElement('canvas');c.width=c.height=24;const g=c.getContext('2d'),id=g.createImageData(24,24),d=id.data,p=(f+1)/7;
  for(let y=0;y<24;y++)for(let x=0;x<24;x++){const u=(x+.5)/12-1,v=(y+.5)/12-1,r=Math.hypot(u,v),n=hash(x+f*31,y);let I=(1-Math.abs(r-p*.85)/(.25+p*.25))*(1.15-p*.7)+(p<.3?(1-r/.5)*.8:0);
   I+=(n-.5)*.35;if(I<.15)continue;const k=clamp(Math.round(I*5+BAY[(y&3)*4+(x&3)]),0,5),col=RGB.fire[k],o=(y*24+x)*4;d[o]=col[0];d[o+1]=col[1];d[o+2]=col[2];d[o+3]=255}
  g.putImageData(id,0,0);return c})}
buildSprites();
const EBUL={};function ebul(c){if(!EBUL[c])EBUL[c]=[0,1].map(f=>mkSpr(5,5,(u,v)=>{const r=Math.hypot(u,v);return r<1?{h:2,c:r<(f?.6:.4)?'#ffffff':c}:null},null));return EBUL[c]}
