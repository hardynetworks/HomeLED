// HomeLED effect library, shared by the server (which renders frames for the
// lights) and the browser (which only needs the catalog for thumbnails).
// Each effect is fn(i, n, t, P) => [r, g, b], where i is the LED's position in
// its group (0..n-1), t is effect time in seconds and P = {a, b, c, z}: three
// colours as [r,g,b] and a 0..1 "size" control.

const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const toHex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
const sc=(a,f)=>[a[0]*f,a[1]*f,a[2]*f];
const hash=x=>{const s=Math.sin(x*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const noise=x=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return hash(i)*(1-u)+hash(i+1)*u};
const hsv=(h,s=1,v=1)=>{h=((h%1)+1)%1;const i=Math.floor(h*6),f=h*6-i,p=v*(1-s),q=v*(1-f*s),t=v*(1-(1-f)*s);const r=[[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6];return sc(r,255)};
const W=[255,255,255],K=[0,0,0];
const heat=h=>h<.33?mix(K,[200,20,0],h*3):h<.66?mix([200,20,0],[255,130,0],(h-.33)*3):mix([255,130,0],[255,230,140],Math.min(1,(h-.66)*3));
const slots=(t,rate,i,n,fn)=>{let c=[0,0,0];const s=Math.floor(t*rate);for(let k=0;k<4;k++){const r=fn(s-k,t*rate-(s-k),i,n);c=[Math.max(c[0],r[0]),Math.max(c[1],r[1]),Math.max(c[2],r[2])]}return c};

const LIST=[
 ['Solid','Everyday',['#ffc98a','#ffffff','#ffffff'],(i,n,t,P)=>P.a],
 ['Warm White','Everyday',['#ffb46b','#ffd9a8','#ffffff'],(i,n,t,P)=>mix(P.a,P.b,.3)],
 ['Every Other','Everyday',['#ffffff','#2a6cff','#ffffff'],(i,n,t,P)=>Math.floor(i/Math.max(1,Math.round(P.z*6)))%2?P.b:P.a],
 ['Breathe','Everyday',['#7aa8ff','#000000','#ffffff'],(i,n,t,P)=>sc(P.a,.2+.8*(Math.sin(t*1.5)*.5+.5))],
 ['Gradient','Everyday',['#ff5e7e','#5b7bff','#ffffff'],(i,n,t,P)=>mix(P.a,P.b,Math.sin(i/n*6.28*(1+P.z*3)+t*.6)*.5+.5)],
 ['Pastel Drift','Everyday',['#ffffff','#ffffff','#ffffff'],(i,n,t,P)=>hsv(i/n*.6+t*.03,.35,1)],
 ['Sunrise','Everyday',['#ff3d00','#ffd27a','#ffffff'],(i,n,t,P)=>{const k=(Math.sin(t*.25)*.5+.5);return mix(P.a,P.b,Math.min(1,k+.4*Math.sin(i/n*3.14)))}],
 ['Candy Cane','Holiday',['#ff1a1a','#ffffff','#ffffff'],(i,n,t,P)=>Math.floor((i+t*12)/(2+P.z*10))%2?P.b:P.a],
 ['Christmas Chase','Holiday',['#ff1a1a','#14c44a','#ffffff'],(i,n,t,P)=>{const g=Math.max(1,Math.round(1+P.z*6)),k=Math.floor(i/g+t*6)%3;return[P.a,P.b,sc(P.c,.8)][k]}],
 ['Twinkle Stars','Holiday',['#ffe2a8','#9cc4ff','#ffffff'],(i,n,t,P)=>{const v=Math.max(0,Math.sin(t*1.6+hash(i)*40))**6;return sc(hash(i*3)>.5?P.a:P.b,.08+.92*v)}],
 ['Snowfall','Holiday',['#ffffff','#1846a8','#ffffff'],(i,n,t,P)=>{const v=Math.max(0,Math.sin(i*.9-t*3+hash(i)*9))**30;return mix(sc(P.b,.35),P.a,v)}],
 ['Halloween','Holiday',['#ff6a00','#7a1cff','#ffffff'],(i,n,t,P)=>sc(noise(i*.15+t*.8)>.5?P.a:P.b,.35+.65*noise(i*.6+t*7))],
 ['Fourth of July','Holiday',['#ff1a1a','#ffffff','#1f4bff'],(i,n,t,P)=>[P.a,P.b,P.c][Math.floor((i-t*10)/(3+P.z*12)%3+3)%3]],
 ['Valentine','Holiday',['#ff2d6f','#ff9ac0','#ffffff'],(i,n,t,P)=>mix(P.a,P.b,Math.sin(i*.2+t*2)*.5+.5)],
 ["St. Patrick's",'Holiday',['#0fbf3a','#9dff6a','#ffffff'],(i,n,t,P)=>sc(mix(P.a,P.b,noise(i*.2+t)),.4+.6*noise(i*.5-t*2))],
 ['Color Wipe','Motion',['#00d1ff','#ff3df2','#ffffff'],(i,n,t,P)=>{const p=(t*.25)%2;return p<1?(i/n<p?P.a:P.b):(i/n<p-1?P.b:P.a)}],
 ['Theater Chase','Motion',['#ffc98a','#000000','#ffffff'],(i,n,t,P)=>(i+Math.floor(t*8))%3?sc(P.b,.3):P.a],
 ['Comet','Motion',['#7af7ff','#000000','#ffffff'],(i,n,t,P)=>{const h=(t*.2%1)*n,d=(h-i+n)%n,L=10+P.z*80;return d<L?sc(P.a,(1-d/L)**2):sc(P.b,.2)}],
 ['Meteor Rain','Motion',['#ffffff','#5b2bff','#ffffff'],(i,n,t,P)=>{const h=(t*.25%1)*n,d=(h-i+n)%n,L=20+P.z*60;return d<2?P.a:d<L?sc(P.b,(1-d/L)*hash(i+Math.floor(t*10))):K}],
 ['Scanner','Motion',['#ff1010','#000000','#ffffff'],(i,n,t,P)=>{const p=(1-Math.cos(t*1.2))/2*n,d=Math.abs(i-p),L=4+P.z*30;return d<L?sc(P.a,1-d/L):K}],
 ['Dual Scan','Motion',['#00ffa8','#ff4bd8','#ffffff'],(i,n,t,P)=>{const p=(1-Math.cos(t))/2*n,L=4+P.z*25,a=Math.max(0,1-Math.abs(i-p)/L),b=Math.max(0,1-Math.abs(i-(n-p))/L);return[P.a[0]*a+P.b[0]*b,P.a[1]*a+P.b[1]*b,P.a[2]*a+P.b[2]*b]}],
 ['Running Lights','Motion',['#ffb000','#000000','#ffffff'],(i,n,t,P)=>sc(P.a,Math.sin(i*(.05+.3*(1-P.z))-t*4)*.5+.5)],
 ['Bouncing Balls','Motion',['#ff3b3b','#3bff7a','#3b8bff'],(i,n,t,P)=>{let c=K;[P.a,P.b,P.c].forEach((col,k)=>{const p=Math.abs(Math.sin(t*(.6+k*.23)))*n;if(Math.abs(i-p)<3+P.z*6)c=col});return c}],
 ['Ripple','Motion',['#22c3ff','#001b3d','#ffffff'],(i,n,t,P)=>{const d=Math.abs(i-n/2);return mix(P.b,P.a,Math.max(0,Math.sin(d*(.05+.2*(1-P.z))-t*4))**3)}],
 ['Game Day','Motion',['#0050ff','#ff7a00','#ffffff'],(i,n,t,P)=>Math.floor((i+t*15)/(4+P.z*20))%2?P.b:P.a],
 ['Fire','Nature',['#ff4000','#ffb000','#ffffff'],(i,n,t,P)=>heat(Math.min(1,noise(i*.25+t*3)*.7+noise(i*.07-t)*.5))],
 ['Ocean','Nature',['#003cff','#00f0d0','#ffffff'],(i,n,t,P)=>mix(P.a,P.b,(Math.sin(i*.08+t)+Math.sin(i*.031-t*.7))/4+.5)],
 ['Aurora','Nature',['#18ff8c','#8a2bff','#ffffff'],(i,n,t,P)=>sc(mix(P.a,P.b,noise(i*.02+t*.3)),.3+.7*noise(i*.05-t*.5))],
 ['Lava','Nature',['#ff1e00','#ff8a00','#ffffff'],(i,n,t,P)=>mix(P.a,P.b,noise(i*.04+t*.4)**2)],
 ['Lightning','Nature',['#e8f0ff','#0a0f30','#ffffff'],(i,n,t,P)=>{const s=Math.floor(t*3);return hash(s)>.8&&hash(s*7+Math.floor(i/40))>.4&&(t*3-s)<.25?P.a:sc(P.b,.5)}],
 ['Rainbow','Party',['#ffffff','#ffffff','#ffffff'],(i,n,t,P)=>hsv(i/n*(1+P.z*4)+t*.1)],
 ['Rainbow Cycle','Party',['#ffffff','#ffffff','#ffffff'],(i,n,t,P)=>hsv(t*.08)],
 ['Plasma','Party',['#ffffff','#ffffff','#ffffff'],(i,n,t,P)=>hsv(Math.sin(i*.05+t)*.3+Math.sin(i*.013-t*.6)*.3)],
 ['Sparkle','Party',['#ffffff','#1c2a6b','#ffffff'],(i,n,t,P)=>hash(i+Math.floor(t*20)*977)>.97-P.z*.08?P.a:sc(P.b,.6)],
 ['Confetti','Party',['#ffffff','#ffffff','#ffffff'],(i,n,t,P)=>slots(t,6,i,n,(s,a,i,n)=>{const p=Math.floor(hash(s)*n);return Math.abs(i-p)<2?sc(hsv(hash(s*3)),Math.max(0,1-a/4)):K})],
 ['Fireworks','Party',['#ffffff','#ffffff','#ffffff'],(i,n,t,P)=>slots(t,1.2,i,n,(s,a,i,n)=>{const p=hash(s)*n,r=a*(15+P.z*40),d=Math.abs(i-p);return d<r&&d>r-6?sc(hsv(hash(s*5)),Math.max(0,1-a/2.5)):K})],
 ['Strobe','Party',['#ffffff','#000000','#ffffff'],(i,n,t,P)=>Math.floor(t*12)%2?P.a:P.b],
 ['Police','Party',['#ff0000','#0030ff','#ffffff'],(i,n,t,P)=>{const s=Math.floor(t*8)%4,l=i<n/2;return s<2?(l&&s==0?P.a:K):(!l&&s==2?P.b:K)}],
 ['Matrix','Party',['#00ff46','#000000','#ffffff'],(i,n,t,P)=>{const d=(i*.37+t*20+hash(Math.floor(i/15))*50)%30;return d<1?mix(P.a,W,.6):sc(P.a,Math.max(0,1-d/10)*.8)}],
 ['Heartbeat','Party',['#ff1040','#000000','#ffffff'],(i,n,t,P)=>{const p=t%1.2,v=Math.max(0,1-Math.abs(p-.1)*12)+Math.max(0,1-Math.abs(p-.35)*12)*.7;return sc(P.a,.08+.92*Math.min(1,v))}],
];

export const CATS=['All','Everyday','Holiday','Motion','Nature','Party'];
export const FX=LIST.map(([id,cat,cols,fn])=>({id,cat,cols,fn}));
export const FX_BY_ID=Object.fromEntries(FX.map(f=>[f.id,f]));
export {hex,toHex,mix,sc,hsv};
