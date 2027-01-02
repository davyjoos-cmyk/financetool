const U3H='#version 300 es\nprecision highp float;\nprecision highp int;\n';
const U3G={
NOISE:`float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return .55*noise(p)+.3*noise(p*2.1+7.)+.15*noise(p*4.3+3.); }
`,
ENV:`float strip(float x,float c,float w,float s){ return smoothstep(w+s,w-s*.5,abs(x-c)); }
vec3 env(vec3 d,float rough){
float s=.05+rough*.9; float az=atan(d.x,d.z);
vec3 c=mix(vec3(.010,.016,.020),vec3(.045,.070,.085),smoothstep(-.5,.8,d.y));
float el=smoothstep(-.75,-.45+s,d.y)*smoothstep(.95,.6-s*.4,d.y);
float k=1./(1.+rough*3.);
c+=vec3(.62,.90,1.)*2.3*k*strip(az,-1.05,.20,s)*el;
c+=vec3(.55,.80,.95)*1.1*k*strip(az,1.25,.12,s)*el;
c+=vec3(1.,.55,.25)*1.5*k*strip(abs(az),2.55,.18,s)*el;
c+=vec3(.75,.92,1.)*1.4*k*smoothstep(.80-s*.4,.92+s*.3,d.y);
return c;
}
vec3 shade(vec3 n,vec3 v,vec3 albedo,float metal,float rough,vec3 glow,vec3 toGlow){
float nv=clamp(dot(n,v),0.,1.);
vec3 f0=mix(vec3(.045),albedo,metal);
vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
vec3 c=env(reflect(-v,n),rough)*F;
vec3 amb=mix(vec3(.02,.03,.035),vec3(.16,.21,.24),n.y*.5+.5);
c+=albedo*(1.-metal)*amb;
float d2=dot(toGlow,toGlow); vec3 l=toGlow/sqrt(d2+.001);
c+=glow*(albedo*.5+.04)*max(dot(n,l)*.7+.3,0.)/(.6+d2);
return c;
}
`,
RAY:`in vec2 vUv; out vec4 o;
uniform vec4 uProj; uniform vec2 uPitch; uniform vec3 uEye; uniform float uTime; uniform vec2 uTilt;
uniform vec3 uGlow; uniform float uPower; uniform float uFlash; uniform float uFloor;
vec3 ray(){ vec2 n=(vUv*2.-1.-uProj.zw)/uProj.xy; vec3 d=normalize(vec3(n,-1.));
return vec3(d.x,d.y*uPitch.x+d.z*uPitch.y,-d.y*uPitch.y+d.z*uPitch.x); }
`,
FULL_VS:`out vec2 vUv;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,1.,1.); }`,
SKY_FS:`@NOISE@@RAY@uniform vec3 uB1,uB2,uFo; uniform float uNa; void main(){
vec3 d=ray(); vec2 q=d.xy/max(-d.z,.25); q+=uTilt*.10; q.x+=uEye.x*.045;
vec3 c=mix(vec3(.010,.020,.026),vec3(.004,.007,.010),smoothstep(-.1,1.1,q.y));
float fog=fbm(q*vec2(1.6,2.6)+vec2(uTime*.022,-uTime*.010));
float low=exp(-abs(q.y+.16)*3.2);
c+=uFo*fog*low*.85+uGlow*.045*fog*low*uPower;
for(int i=0;i<3;i++){
float f=float(i); vec2 src=vec2(-1.3+f*1.35+uTilt.x*.25,1.75);
vec2 r=q-src; float a=atan(r.x+.10*(f-1.),-r.y); float w=.085+.03*f;
float beam=exp(-a*a/(w*w))*exp(-length(r)*.62);
beam*=.55+.45*noise(vec2(a*26.+f*9.,uTime*.13+f)); beam*=.5+.8*fbm(q*3.+uTime*.03+f*5.);
c+=mix(uB1,uB2,f*.33)*beam*.26;
}
for(int i=-2;i<3;i++){
float x=float(i)*1.02-fract(uEye.x*.10)*1.02+.5-uTilt.x*.05; float e=abs(q.x-x);
c*=1.-.45*smoothstep(.10,.07,e)*smoothstep(-.35,-.1,q.y);
c+=vec3(.05,.15,.15)*smoothstep(.012,.0,abs(e-.085))*exp(-abs(q.y-.25)*1.6);
}
c+=uGlow*uFlash*.10*exp(-dot(q,q)*1.3);
if(uNa>0.){ vec2 sg=q*vec2(15.,15.); vec2 sc=floor(sg); float sh=hash(sc); vec2 sp=fract(sg)-.5-.34*(vec2(hash(sc+7.),hash(sc+19.))*2.-1.);
c+=vec3(.75,.88,1.)*uNa*step(.72,sh)*exp(-dot(sp,sp)*(260.+500.*hash(sc+3.)))*(.35+.65*(.5+.5*sin(uTime*(.6+sh*1.7)+sh*40.)))*smoothstep(-.12,.35,q.y); }
o=vec4(c,1.);
}`,
FLOOR_FS:`@NOISE@@RAY@void main(){
vec3 d=ray(); if(d.y>-.002) discard;
float t=(uFloor-uEye.y)/d.y; vec3 p=uEye+d*t; float dist=length(p.xz-uEye.xz);
vec2 g=p.xz*.9; vec2 f=abs(fract(g)-.5); vec2 w=fwidth(g)+.0008;
float seam=max(smoothstep(.5-.016-w.x,.5,f.x),smoothstep(.5-.016-w.y,.5,f.y));
seam*=1.-smoothstep(.25,.8,max(w.x,w.y));
float wet=fbm(p.xz*1.1+3.); float tile=hash(floor(g+.5));
vec3 c=vec3(.010,.015,.018)*(.6+.7*tile)+vec3(.008)*noise(p.xz*9.);
vec2 h=p.xz-vec2(uEye.x,0.); float r=length(h);
c+=uGlow*uPower*.22*exp(-r*r*.42)*(.6+.5*wet);
c+=vec3(.05,.085,.10)*exp(-dot(h-vec2(-1.5,-1.),h-vec2(-1.5,-1.))*.25)*.55;
vec3 line=mix(vec3(.03,.10,.10),uGlow,.55)*(.10+uPower*.9*exp(-r*.75));
c=mix(c,c*.3,seam)+line*seam*.8;
c+=uGlow*uFlash*1.6*exp(-pow((r-(1.-uFlash)*5.)*3.2,2.));
float fres=pow(1.-clamp(-d.y,0.,1.),3.);
float a=clamp(.90-.46*smoothstep(.25,.75,wet)-.30*fres,.25,.95);
float far=exp(-max(dist-6.,0.)*.16);
o=vec4(c,a*far);
}`,
SOLID_VS:`layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
uniform mat4 uVP,uModel; out vec3 vPos,vNor; out vec2 vUv; out vec3 vObj;
void main(){ vec4 p=uModel*vec4(aPos,1.); vPos=p.xyz; vNor=mat3(uModel)*aNor; vUv=aUv; vObj=aPos; gl_Position=uVP*p; }`,
SOLID_FS:`@NOISE@@ENV@in vec3 vPos,vNor; in vec2 vUv; in vec3 vObj; out vec4 o;
uniform vec3 uEye,uAlbedo,uEmis,uGlow,uGlowPos; uniform vec2 uMR; uniform int uKind; uniform vec4 uP; uniform float uDim;

void main(){
vec3 v=normalize(uEye-vPos); vec3 n=normalize(vNor); if(dot(n,v)<0.) n=-n;
vec3 al=uAlbedo; float rough=uMR.y; vec3 em=uEmis;
if(uKind==1){ float b=noise(vec2(vUv.x*3.,vObj.y*120.)); rough=clamp(rough+(b-.5)*.22,.04,1.); al*=.86+.25*b; }
if(uKind==2){
vec2 g=vec2(vUv.x*26.,vUv.y*9.); vec2 c=floor(g); vec2 f=abs(fract(g)-.5);
float gap=smoothstep(.5,.40,max(f.x,f.y)); float worn=step(uP.x,fract(hash(c+.5)*.97+.003*c.x));
float wrap=.5+.5*sin(vUv.y*6.283*14.);
al=mix(al*.28,al,gap)*(.75+.25*wrap); al=mix(al,vec3(.045,.038,.034),worn*.86); rough=mix(rough,.85,worn);
em=uEmis*gap*(1.-worn)*(.16+.55*hash(c+9.)*(.7+.3*sin(uP.y*1.3+hash(c)*20.)));
em+=vec3(1.,.22,.04)*uP.z*gap*(1.-worn)*.5*noise(g*.35+uP.y*.1);
}
if(uKind==3){ float x=fract(vUv.y*5.-uP.y); em=uEmis*(.10+1.6*pow(x,7.)*smoothstep(1.,.93,x)); }
if(uKind==4){ em=uEmis*smoothstep(.0,.25,vUv.x)*smoothstep(1.,.75,vUv.x); }
if(uKind==7){
vec3 s=uP.xyz; vec3 q=vObj*s; vec3 an=abs(vObj); vec2 w=an.x>an.z?vec2(q.z,q.y):vec2(q.x,q.y); float side=step(max(an.y,0.),max(an.x,an.z));
vec2 g=w*vec2(9.,8.); vec2 c=floor(g); vec2 f=abs(fract(g)-.5); float win=smoothstep(.42,.34,f.x)*smoothstep(.36,.28,f.y)*side;
float lit=step(.42,hash(c+uP.w*7.+an.x)); al*=mix(1.,.35,win); rough=mix(rough,.08,win);
em=uEmis*win*(.10+lit*(.55+.5*hash(c+3.)))+uEmis*.9*(1.-side)*step(0.,vObj.y)+uEmis*.5*exp(-(s.y-q.y)*6.)*side;
}
if(uKind==8){ float r=length(vObj.xz); float flat_=step(.9,abs(normalize(vObj+vec3(0.,sign(vObj.y)*9.,0.)).y)); float groove=smoothstep(.02,.0,abs(r-.78))+smoothstep(.02,.0,abs(r-.55));
al*=1.-.5*groove*flat_; float rim=step(.97,r); al*=1.-.35*rim*step(.5,fract(vUv.x*60.)); em=uEmis*(.10+.35*groove*flat_); }
if(uKind==9){ float lo=smoothstep(uP.x+.03,uP.x-.03,vPos.y); float x=fract(vUv.y*4.-uP.y); vec3 k=mix(uEmis,vec3(1.,.10,.06),lo); em=k*(.45+1.5*pow(x,6.)*smoothstep(1.,.93,x))*mix(uP.w,1.,step(0.,uP.z)); }
if(uKind==10){ float a=vUv.x*6.283; float b=fbm(vec2(a*1.3+uP.y*.05,vObj.y*3.)+fbm(vec2(a,vObj.y*5.))); al*=.45+1.1*b; em=uEmis*(.06+.22*b*b); }
if(uKind==11){ float b=fbm(vObj.xy*3.+uP.y*.25)+.35*noise(vObj.yz*7.-uP.y*.5); em=uEmis*(.7+1.5*b*b); }
vec3 c=shade(n,v,al,uMR.x,rough,uGlow,uGlowPos-vPos)+em;
o=vec4(c*uDim,1.);
}`,
GLASS_FS:`@NOISE@@ENV@in vec3 vPos,vNor; in vec2 vUv; in vec3 vObj; out vec4 o;
uniform vec3 uEye,uGlow; uniform float uBack;
void main(){
vec3 v=normalize(uEye-vPos); vec3 n=normalize(vNor); float s=dot(n,v); if(s<0.) n=-n; float nv=abs(s);
float f=.04+.96*pow(1.-nv,4.); vec3 r=env(reflect(-v,n),.03);
float mark=smoothstep(.006,.002,abs(fract(vUv.y*10.)-.5)*.1)*step(.5,fract(vUv.x*4.+.22))*step(fract(vUv.x*4.+.22),.62);
vec3 c=r*(.16+f)*mix(1.,.35,uBack)+uGlow*.10*pow(1.-nv,2.)+vec3(.5,.9,.85)*mark*.16*(1.-uBack);
o=vec4(c,clamp(f*.55+.03+mark*.1,0.,.8)*mix(1.,.5,uBack));
}`,
LIQUID_VS:`layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
uniform mat4 uVP,uModel; uniform vec4 uLiquid; uniform vec2 uSlosh; uniform float uTime,uCap,uRough;
out vec3 vPos,vNor; out vec2 vUv; out float vTop;
float h(vec2 p){ return dot(p,uSlosh)+uRough*(sin(p.x*7.+uTime*2.3)*.5+sin(p.y*9.-uTime*1.9+1.)*.35+sin((p.x+p.y)*13.+uTime*3.7)*.15); }
void main(){
vec3 p=aPos; vec2 x=p.xz*uLiquid.z; float top=clamp(uLiquid.y+h(x),uLiquid.x+.004,uLiquid.w);
vec3 n=aNor; float y=top;
if(uCap>.5){ float e=.02; n=normalize(vec3(h(x-vec2(e,0))-h(x+vec2(e,0)),2.*e,h(x-vec2(0,e))-h(x+vec2(0,e)))); }
else y=mix(uLiquid.x,top,aUv.y);
vTop=top-y; vec4 w=uModel*vec4(x.x,y,x.y,1.); vPos=w.xyz; vNor=mat3(uModel)*n; vUv=aUv; gl_Position=uVP*w;
}`,
LIQUID_FS:`@NOISE@@ENV@in vec3 vPos,vNor; in vec2 vUv; in float vTop; out vec4 o;
uniform vec3 uEye,uGlow; uniform float uTime,uCap,uPower,uDim,uFlow;
void main(){
vec3 v=normalize(uEye-vPos); vec3 n=normalize(vNor); float nv=abs(dot(n,v));
float a=vUv.x*6.283; vec2 q=vec2(sin(a)*1.4+cos(a),vPos.y*1.7);
float sw=fbm(q+vec2(0.,-uTime*.25*uFlow)+fbm(q*1.7+uTime*.12)*1.3);
float veins=pow(1.-abs(sw*2.-1.),5.);
vec3 deep=uGlow*.06; vec3 c=mix(deep,uGlow*.34,nv*(.25+.9*sw))+uGlow*veins*(.22+.45*uPower);
c+=uGlow*.8*exp(-vTop*16.)*(1.-uCap);
if(uCap>.5){ c=uGlow*(.34+.30*sw)+env(reflect(-v,n),.06)*.55; }
c+=env(reflect(-v,n),.10)*.06;
o=vec4(c*uDim,uCap>.5?.92:.94);
}`,
PARTICLE_VS:`uniform mat4 uVP; uniform float uPhase,uScale,uAmount,uTop,uBase; uniform int uMode; uniform vec3 uOrigin; uniform float uTime;
out float vA; out float vHot;
float h1(float n){ return fract(sin(n*91.345)*47453.5453); }
void main(){
float i=float(gl_VertexID); float a=h1(i+1.),b=h1(i+31.),c=h1(i+77.); vec3 p; float size=.03; vA=step(c,uAmount); vHot=b;
if(uMode==0){
float t=fract(a+uPhase*(.75+.5*b)); float ang=i*2.399+t*5.; float u;
if(t<.62){ u=t/.62; vec3 s=vec3(-4.6,uBase-.05,1.6),m=vec3(-1.6,uBase-.05,1.9),e=vec3(0.,uBase+.05,.0);
p=mix(mix(s,m,u),mix(m,e,u),u); p+=vec3(0.,cos(ang),sin(ang))*(.02+.10*(1.-u)*b)+vec3(0.,.16*sin(u*3.14),0.); size=.022+.030*b; }
else { u=(t-.62)/.38; float r=.10+.42*b; p=vec3(cos(ang*1.6)*r,mix(uBase+.1,uTop,u),sin(ang*1.6)*r); size=.018+.02*c; vA*=smoothstep(1.,.8,u)*.8; }
vA*=smoothstep(0.,.10,t);
} else if(uMode==1){
float t=fract(a+uTime*(.05+.07*b)); float r=.50*sqrt(c); p=vec3(cos(i*2.4+t*2.)*r,mix(uBase+.05,uTop-.02,t),sin(i*2.4+t*2.)*r);
size=.010+.014*b; vA=.55*smoothstep(1.,.9,t)*smoothstep(0.,.1,t);
} else if(uMode==3){
float t=fract(b+uTime*uTop*(.6+.8*c)); p=vec3((a-.5)*9.,mix(3.1,-1.42,t),(c-.5)*5.5-.4); p.xz+=vec2(sin(uTime*.5*(a+.5)+i),cos(uTime*.4*(b+.5)+i*1.7))*(.12+.3*uBase*8.);
size=uBase*(.5+.9*a); vA=uAmount*smoothstep(0.,.08,t)*smoothstep(1.,.93,t)*(.55+.45*sin(uTime*(1.+c*2.)+i));
} else {
p=vec3((a-.5)*9.,mix(-1.4,2.6,fract(b+uTime*.008*(c+.3))),(c-.5)*5.-.5); p.xz+=.25*sin(uTime*.2*(b+.4)+i); size=.011+.014*b; vA=.16+.22*a*(.5+.5*sin(uTime*(.5+c)+i));
}
vec4 q=uVP*vec4(p+uOrigin,1.); gl_Position=q; if(uMode==3) vA*=smoothstep(5.2,7.4,q.w); gl_PointSize=clamp(size*uScale/max(q.w,.1),1.,90.);
}`,
PARTICLE_FS:`in float vA; in float vHot; out vec4 o; uniform vec3 uColor;
void main(){ vec2 p=gl_PointCoord*2.-1.; float d=dot(p,p); if(d>1.||vA<=0.) discard; float g=exp(-d*5.)*(1.-d);
o=vec4(mix(uColor,vec3(1.),g*.6*vHot)*g*vA*2.4,0.); }`,
DOWN_FS:`in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uCut;
void main(){ vec3 c=texture(uTex,vUv).rgb*4.; c+=texture(uTex,vUv+uPx).rgb; c+=texture(uTex,vUv-uPx).rgb;
c+=texture(uTex,vUv+vec2(uPx.x,-uPx.y)).rgb; c+=texture(uTex,vUv+vec2(-uPx.x,uPx.y)).rgb; c/=8.;
float l=max(c.r,max(c.g,c.b)); c*=uCut>0.?smoothstep(uCut*.5,uCut*1.6,l):1.; o=vec4(min(c,vec3(12.)),1.); }`,
UP_FS:`in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx;
void main(){ vec3 c=texture(uTex,vUv+vec2(-2.*uPx.x,0.)).rgb+texture(uTex,vUv+vec2(2.*uPx.x,0.)).rgb
+texture(uTex,vUv+vec2(0.,2.*uPx.y)).rgb+texture(uTex,vUv-vec2(0.,2.*uPx.y)).rgb;
c+=2.*(texture(uTex,vUv+uPx).rgb+texture(uTex,vUv-uPx).rgb+texture(uTex,vUv+vec2(uPx.x,-uPx.y)).rgb+texture(uTex,vUv+vec2(-uPx.x,uPx.y)).rgb);
o=vec4(c/12.,1.); }`,
FINAL_FS:`@NOISE@in vec2 vUv; out vec4 o; uniform sampler2D uTex,uBloom; uniform float uTime;
vec3 aces(vec3 x){ return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
vec3 c=texture(uTex,vUv).rgb+texture(uBloom,vUv).rgb*.34; vec2 q=vUv-.5; c*=1.-dot(q,q)*.75;
c=pow(aces(c*1.15),vec3(1./2.2)); c+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.018; o=vec4(c,1.);
}`,
};/* ---------- Unreal-stijl: een 3D-ruimte met een eigen beeld per scherm ----------
   Leest alleen wat de app al berekent en verandert geen gegevens. Shaders en opbouw komen uit de app ChargerCheck Local.
   Eén tekenvlak voor de hele app; het beweegt na een aanraking of wijziging en staat daarna stil. De keuze geldt per toestel. */
const U3={cv:null,gl:null,P:{},M:{},on:false,t:0,yaw:0,vy:0,pa:0,zm:1,pn:0,feest:null,sl:0,vs:0,sel:'',E:new Map(),run:0,until:0,q:1,slow:0,lost:0,view:'',sc:null,D:null,hit:[],vis:true};
const u3Get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},u3Set=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const U3Q=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
/* --- rekenen met matrices, kolom per kolom --- */
const u3R=(...r)=>{const m=new Float32Array(16);for(let i=0;i<16;i++)m[i]=r[(i%4)*4+(i>>2)];return m};
const u3X=(...A)=>A.reduce((a,b)=>{const r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+i]*b[c*4+k];r[c*4+i]=s}return r});
const u3T=(x,y,z)=>u3R(1,0,0,x,0,1,0,y,0,0,1,z,0,0,0,1),u3S=(x,y,z)=>u3R(x,0,0,0,0,y??x,0,0,0,0,z??x,0,0,0,0,1);
const u3Rx=a=>{const c=Math.cos(a),s=Math.sin(a);return u3R(1,0,0,0,0,c,-s,0,0,s,c,0,0,0,0,1)},u3Ry=a=>{const c=Math.cos(a),s=Math.sin(a);return u3R(c,0,s,0,0,1,0,0,-s,0,c,0,0,0,0,1)},u3Rz=a=>{const c=Math.cos(a),s=Math.sin(a);return u3R(c,-s,0,0,s,c,0,0,0,0,1,0,0,0,0,1)};
const u3At=(m,p)=>[0,1,2,3].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);
/* --- vormen: plaats, normaal en uv per punt --- */
function u3Bld(){const v=[],i=[];return{v,i,n:()=>v.length/8,add:(...a)=>v.push(...a),grid(b,r,c){for(let y=0;y<r-1;y++)for(let x=0;x<c-1;x++){const a=b+y*c+x;i.push(a,a+1,a+c,a+1,a+c+1,a+c)}}}}
function u3Lathe(P,seg=64){const b=u3Bld();let L=0,d=0;for(let k=1;k<P.length;k++)L+=Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1]);for(let k=1;k<P.length;k++){const p=P[k-1],q=P[k],dr=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dr,dy)||1e-6,B=b.n();[[p,d],[q,d+l]].forEach(([w,t])=>{for(let s=0;s<=seg;s++){const a=s*2*Math.PI/seg;b.add(w[0]*Math.sin(a),w[1],w[0]*Math.cos(a),dy/l*Math.sin(a),-dr/l,dy/l*Math.cos(a),s/seg,t/L)}});b.grid(B,2,seg+1);d+=l}return b}
function u3Disc(R=12,seg=56){const b=u3Bld();for(let r=0;r<=R;r++)for(let s=0;s<=seg;s++){const a=s*2*Math.PI/seg,x=r/R;b.add(x*Math.sin(a),0,x*Math.cos(a),0,1,0,s/seg,x)}b.grid(0,R+1,seg+1);return b}
function u3Box(hx,hy,hz,ra){const b=u3Bld(),N=3,L=[];for(let i=0;i<=N;i++)L.push([-1+i/N,-1]);for(let i=0;i<=N;i++)L.push([i/N,1]);const H=[hx,hy,hz];for(let ax=0;ax<3;ax++)for(const sd of[-1,1]){const B=b.n();for(const[p,sp]of L)for(const[q,sq]of L){const d=[0,0,0],s=[0,0,0];d[ax]=s[ax]=sd;d[(ax+1)%3]=p;s[(ax+1)%3]=sp;d[(ax+2)%3]=q;s[(ax+2)%3]=sq;const l=Math.hypot(...d),X=[0,1,2].map(k=>s[k]*(H[k]-ra)+d[k]/l*ra);b.add(...X,...d.map(v=>v/l),X[0]/hx*.5+.5,X[1]/hy*.5+.5)}b.grid(B,L.length,L.length)}return b}
/* buis langs een rij punten */
function u3Tube(Q,ra,C=10){const b=u3Bld(),n=Q.length;for(let r=0;r<n;r++){const p=Q[r],a=Q[Math.max(0,r-1)],e=Q[Math.min(n-1,r+1)];let d=[0,1,2].map(k=>e[k]-a[k]);const l=Math.hypot(...d)||1;d=d.map(x=>x/l);let sx=[d[1],-d[0],0];const sl=Math.hypot(...sx)||1;sx=sx.map(x=>x/sl);const sy=[d[1]*sx[2]-d[2]*sx[1],d[2]*sx[0]-d[0]*sx[2],d[0]*sx[1]-d[1]*sx[0]];for(let c=0;c<=C;c++){const g=c*2*Math.PI/C,N=[0,1,2].map(k=>sx[k]*Math.cos(g)+sy[k]*Math.sin(g));b.add(...[0,1,2].map(k=>p[k]+N[k]*ra),...N,c/C,r/(n-1))}}b.grid(0,n,C+1);return b}
/* stuk van een ring, van hoek a0 over da */
function u3Seg(ri,ro,h,a0,da){const b=u3Bld(),n=Math.max(3,Math.ceil(da*14)),F=(A,N)=>{const B=b.n();A.forEach(([r,y],k)=>{for(let s=0;s<=n;s++){const a=a0+da*s/n;b.add(r*Math.sin(a),y,r*Math.cos(a),N[0]*Math.sin(a),N[1],N[0]*Math.cos(a),s/n,k)}});b.grid(B,2,n+1)};F([[ri,h],[ro,h]],[0,1]);F([[ro,0],[ro,h]],[1,0]);F([[ri,0],[ri,h]],[-1,0]);[[a0,-1],[a0+da,1]].forEach(([a,s])=>{const B=b.n(),nx=Math.cos(a)*s,nz=-Math.sin(a)*s;[[ri,0],[ro,0],[ri,h],[ro,h]].forEach(([r,y],k)=>b.add(r*Math.sin(a),y,r*Math.cos(a),nx,0,nz,k%2,k>>1));b.grid(B,2,2)});return b}
function u3Up(name,b){const g=U3.gl,o=U3.M[name];if(o){g.deleteVertexArray(o.a);o.b.forEach(x=>g.deleteBuffer(x))}const a=g.createVertexArray(),v=g.createBuffer(),i=g.createBuffer();g.bindVertexArray(a);g.bindBuffer(g.ARRAY_BUFFER,v);g.bufferData(g.ARRAY_BUFFER,new Float32Array(b.v),g.STATIC_DRAW);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,i);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(b.i),g.STATIC_DRAW);[[0,3,0],[1,3,12],[2,2,24]].forEach(([p,s,f])=>{g.enableVertexAttribArray(p);g.vertexAttribPointer(p,s,g.FLOAT,false,32,f)});g.bindVertexArray(null);U3.M[name]={a,b:[v,i],n:b.i.length}}
/* --- voorbereiden --- */
function u3Prog(v,f){const g=U3.gl,p=g.createProgram(),K={RAY:U3G.RAY,ENV:U3G.ENV,NOISE:U3G.NOISE},x=s=>U3H+s.replace(/@(\w+)@/g,(_,k)=>K[k]||'');[[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]].forEach(([t,s])=>{const h=g.createShader(t);g.shaderSource(h,x(s));g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS)&&!g.isContextLost())throw new Error('shader: '+g.getShaderInfoLog(h));g.attachShader(p,h);g.deleteShader(h)});g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS)&&!g.isContextLost())throw new Error('programma: '+g.getProgramInfoLog(p));const L={};return{id:p,u:n=>n in L?L[n]:(L[n]=g.getUniformLocation(p,n))}}
function u3Init(){if(U3.gl)return true;const c=U3.cv=document.createElement('canvas');c.className='u3c';const g=U3.gl=c.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'});if(!g)throw new Error('dit toestel kan geen WebGL 2 tekenen');
 U3.fl=!!g.getExtension('EXT_color_buffer_float');const S=U3G;Object.assign(U3.P,{sky:u3Prog(S.FULL_VS,S.SKY_FS),floor:u3Prog(S.FULL_VS,S.FLOOR_FS),solid:u3Prog(S.SOLID_VS,S.SOLID_FS),glass:u3Prog(S.SOLID_VS,S.GLASS_FS),liquid:u3Prog(S.LIQUID_VS,S.LIQUID_FS),part:u3Prog(S.PARTICLE_VS,S.PARTICLE_FS),down:u3Prog(S.FULL_VS,S.DOWN_FS),up:u3Prog(S.FULL_VS,S.UP_FS),fin:u3Prog(S.FULL_VS,S.FINAL_FS)});
 U3.leeg=g.createVertexArray();const m=(n,b)=>u3Up(n,b);U3.M={};
 m('base',u3Lathe([[0,0],[.78,0],[.84,.05],[.84,.15],[.80,.19],[.74,.20],[.74,.25],[.70,.27],[0,.27]]));m('cap',u3Lathe([[0,0],[.70,0],[.74,.02],[.74,.07],[.80,.08],[.84,.12],[.84,.20],[.78,.26],[.40,.27],[.36,.29],[.34,.34],[0,.34]]));
 m('ring',u3Lathe([[.755,0],[.775,.008],[.775,.03],[.755,.038]],80));m('glass',u3Lathe([[.70,0],[.70,1]],80));m('liquid',u3Lathe([[1,0],[1,1]],64));m('surf',u3Disc());
 m('box',u3Box(1,1,1,.04));m('bar',u3Box(.62,.16,.30,.05));m('coin',u3Lathe([[0,-.09],[.92,-.09],[1,-.06],[1,.06],[.92,.09],[0,.09]],64));
 const B=[];for(let i=0;i<=18;i++){const a=Math.PI*i/18;B.push([Math.sin(a),-Math.cos(a)])}m('bol',u3Lathe(B,36));m('spaak',u3Box(.50,.035,.035,.03));m('wiel',u3Lathe([[.46,-.04],[.54,-.04],[.56,0],[.54,.04],[.46,.04],[.44,0],[.46,-.04]],56));m('naaf',u3Lathe([[0,.09],[.10,.08],[.14,.02],[.14,-.02]],28));
 m('zuil',u3Lathe([[0,0],[1,0],[1,1],[0,1]],40));m('baan',u3Lathe([[.985,0],[1,.006],[1.015,0]],120));
 c.addEventListener('webglcontextlost',e=>{e.preventDefault();U3.gl=null;U3.M={};U3.P={};U3.fb=null;cancelAnimationFrame(U3.run);U3.run=0;c.remove();if(++U3.lost>2){u3Uit('De 3D-stijl viel meermaals uit. De gewone stijl staat weer aan.');return}setTimeout(()=>{if(U3.on)u3Mount(view)},800)});u3Raak(c);return true}
function u3Size(w,h){const g=U3.gl,c=U3.cv;if(U3.fb&&c.width===w&&c.height===h)return;if(U3.fb){U3.fb.T.forEach(t=>{g.deleteFramebuffer(t.f);g.deleteTexture(t.t)});g.deleteFramebuffer(U3.fb.m);U3.fb.r.forEach(r=>g.deleteRenderbuffer(r))}c.width=w;c.height=h;
 for(const fm of U3.fl?[g.R11F_G11F_B10F,g.RGBA8]:[g.RGBA8]){const T=[];let ok=true;const tg=(x,y)=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texStorage2D(g.TEXTURE_2D,1,fm,x,y);[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]].forEach(([k,v])=>g.texParameteri(g.TEXTURE_2D,k,v));const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)ok=false;T.push({f,t,w:x,h:y})};
  tg(w,h);for(let i=1;i<=5;i++)tg(Math.max(2,w>>i),Math.max(2,h>>i));const m=g.createFramebuffer(),r=[g.createRenderbuffer(),g.createRenderbuffer()];g.bindFramebuffer(g.FRAMEBUFFER,m);[[fm,g.COLOR_ATTACHMENT0],[g.DEPTH_COMPONENT24,g.DEPTH_ATTACHMENT]].forEach(([f,a],i)=>{g.bindRenderbuffer(g.RENDERBUFFER,r[i]);g.renderbufferStorageMultisample(g.RENDERBUFFER,Math.min(4,g.getParameter(g.MAX_SAMPLES)),f,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,a,g.RENDERBUFFER,r[i])});if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)ok=false;U3.fb={T,m,r};if(ok)return;T.forEach(t=>{g.deleteFramebuffer(t.f);g.deleteTexture(t.t)});g.deleteFramebuffer(m);r.forEach(x=>g.deleteRenderbuffer(x))}throw new Error('geen beeldbuffer')}
/* --- tekenen --- */
const U3F=-1.45,U3K={staal:[.56,.60,.62],donker:[.05,.06,.07],goud:[1,.72,.28],groen:[.10,.95,.55],oranje:[1,.52,.10],rood:[1,.13,.09],blauw:[.16,.55,1],cyaan:[.12,.85,.95],paars:[.62,.36,1],roze:[1,.28,.52],geel:[1,.82,.20]};
const U3L0={a:[.24,.50,.58],b:[.42,.36,.28],m:[.030,.072,.082],n:0};
const u3C=(c,f)=>c.map(x=>x*f),u3Mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const u3v=(p,n,v)=>U3.gl.uniform3f(p.u(n),v[0],v[1],v[2]);
function u3Com(p,m,gl){const g=U3.gl;g.useProgram(p.id);g.uniformMatrix4fv(p.u('uVP'),false,U3.vp);g.uniformMatrix4fv(p.u('uModel'),false,m);u3v(p,'uEye',U3.eye);u3v(p,'uGlow',gl||U3.glow);g.uniform1f(p.u('uDim'),U3.dim);g.uniform1f(p.u('uTime'),U3.t)}
const u3M=n=>{const m=U3.M[n],g=U3.gl;if(!m)return;g.bindVertexArray(m.a);g.drawElements(g.TRIANGLES,m.n,g.UNSIGNED_SHORT,0)};
function u3P(n,m,al,me,ro,k=0,em=[0,0,0],p=[0,0,0,0]){const g=U3.gl,P=U3.P.solid;u3Com(P,m);u3v(P,'uAlbedo',al);u3v(P,'uEmis',em);u3v(P,'uGlowPos',U3.lamp);g.uniform2f(P.u('uMR'),me,ro);g.uniform1i(P.u('uKind'),k);g.uniform4f(P.u('uP'),p[0]||0,p[1]||0,p[2]||0,p[3]||0);u3M(n)}
function u3Gl(n,m,back,c){const g=U3.gl,P=U3.P.glass;u3Com(P,m,c);g.uniform1f(P.u('uBack'),back?1:0);g.enable(g.BLEND);g.blendFuncSeparate(g.ONE,g.ONE_MINUS_SRC_ALPHA,g.ZERO,g.ONE);g.depthMask(false);g.enable(g.CULL_FACE);g.cullFace(back?g.BACK:g.FRONT);u3M(n);g.disable(g.CULL_FACE);g.depthMask(true);g.disable(g.BLEND)}
function u3Liq(m,lo,top,r,hi,c,pw=.5,ru=.014){const g=U3.gl,P=U3.P.liquid;u3Com(P,m,c);g.uniform4f(P.u('uLiquid'),lo,top,r,hi);g.uniform2f(P.u('uSlosh'),U3.sl*.9,0);g.uniform1f(P.u('uRough'),ru);g.uniform1f(P.u('uPower'),pw);g.uniform1f(P.u('uFlow'),1);g.uniform1f(P.u('uCap'),0);u3M('liquid');g.uniform1f(P.u('uCap'),1);u3M('surf')}
function u3L(mode,n,o,c,am,lo,hi){const g=U3.gl,P=U3.P.part;g.useProgram(P.id);g.uniformMatrix4fv(P.u('uVP'),false,U3.vp);g.uniform1f(P.u('uPhase'),U3.t*.3%1000);g.uniform1f(P.u('uTime'),U3.t);g.uniform1f(P.u('uScale'),Math.hypot(U3.vp[5],U3.vp[9])*U3.cv.height*.5);g.uniform1f(P.u('uAmount'),am);g.uniform1f(P.u('uTop'),hi);g.uniform1f(P.u('uBase'),lo);g.uniform1i(P.u('uMode'),mode);u3v(P,'uOrigin',o);u3v(P,'uColor',c);g.bindVertexArray(U3.leeg);g.enable(g.BLEND);g.blendFuncSeparate(g.ONE,g.ONE,g.ZERO,g.ONE);g.depthMask(false);g.drawArrays(g.POINTS,0,n);g.depthMask(true);g.disable(g.BLEND)}
/* waarde die vloeiend naar haar doel loopt */
function u3E(k,goal,sp=3){let v=U3.E.get(k);if(v==null)v=0;v+=(goal-v)*(1-Math.exp(-U3.dt*sp));if(U3Q())v=goal;U3.E.set(k,v);return v}
function u3Draw(dt){const g=U3.gl,c=U3.cv,s=U3.sc,D=U3.D;U3.dt=Math.min(dt,.1);U3.t=(U3.t+U3.dt)%3600;U3.sl=Math.max(-.4,Math.min(.4,U3.sl+(U3.vs=(U3.vs-U3.sl*38*U3.dt)*(1-2.4*U3.dt))*U3.dt));const W=c.width,H=c.height,cam=s.cam(D,W/H),A=cam.d||7.2,pi=Math.max(.03,Math.min(1.35,(cam.p??.16)+U3.pa+(U3.kp||0))),ch=c.clientHeight||H,ru=Math.max(.4,(ch-148)/ch)/* bovenaan de titel, onderaan het gekozen onderdeel */,oy=ch>200?1-2*(94+(ch-148)/2)/ch:0,fx0=2*A/Math.max(cam.w,cam.h*W/(H*ru)),fx=fx0*U3.zm*(U3.kz||1),fy=fx0*W/H,ty=cam.y??-.3;
 U3.eye=[U3.kx||0,ty+(U3.ky||0)+Math.sin(pi)*A,Math.cos(pi)*A];const vp=u3X(u3R(fx,0,0,0,0,fy,-oy,0,0,0,-60.5/59.5,-60/59.5,0,0,-1,0),u3Rx(pi),u3T(-U3.eye[0],-U3.eye[1],-U3.eye[2]));
 U3.glow=u3C(s.glow(D),.75);U3.lamp=[0,-.2,1.2];U3.hit=[];const full=P=>{g.bindVertexArray(U3.leeg);g.drawArrays(g.TRIANGLES,0,3)},bd=P=>{g.useProgram(P.id);g.uniform4f(P.u('uProj'),fx,fy,0,oy);g.uniform2f(P.u('uPitch'),Math.cos(pi),Math.sin(pi));u3v(P,'uEye',U3.eye);g.uniform1f(P.u('uTime'),U3.t);g.uniform2f(P.u('uTilt'),Math.sin(U3.yaw)*.25,0);u3v(P,'uGlow',s.glow(D));g.uniform1f(P.u('uPower'),.62);g.uniform1f(P.u('uFlash'),0);if(P===U3.P.sky){const L=U3.licht||U3L0;u3v(P,'uB1',L.a);u3v(P,'uB2',L.b);u3v(P,'uFo',L.m);g.uniform1f(P.u('uNa'),L.n)}g.uniform1f(P.u('uFloor'),U3F);full()};
 g.bindFramebuffer(g.FRAMEBUFFER,U3.fb.m);g.viewport(0,0,W,H);g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.disable(g.CULL_FACE);g.disable(g.BLEND);g.disable(g.DEPTH_TEST);bd(U3.P.sky);const root=u3Ry(U3.yaw+(U3.kw||0));
 g.enable(g.DEPTH_TEST);U3.dim=.5;U3.vp=u3X(vp,u3R(1,0,0,0,0,-1,0,2*U3F,0,0,1,0,0,0,0,1));const d0=U3.dt;s.draw(D,root,true);U3.dt=0;g.disable(g.DEPTH_TEST);U3.vp=vp;U3.dim=1;g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ZERO,g.ONE);bd(U3.P.floor);g.disable(g.BLEND);
 g.enable(g.DEPTH_TEST);g.clear(g.DEPTH_BUFFER_BIT);U3.hit=[];s.draw(D,root,false);U3.dt=d0;if(U3.feest)U3.feest();u3L(2,60,[0,0,0],[.40,.70,.78],1,0,0);if(U3.weer)u3L(3,U3.weer.n,[0,0,0],U3.weer.c,U3.weer.am,U3.weer.s,U3.weer.v);g.disable(g.DEPTH_TEST);
 const T=U3.fb.T;g.bindFramebuffer(g.READ_FRAMEBUFFER,U3.fb.m);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,T[0].f);g.blitFramebuffer(0,0,W,H,0,0,W,H,g.COLOR_BUFFER_BIT,g.NEAREST);g.activeTexture(g.TEXTURE0);
 const P1=U3.P.down,P2=U3.P.up;g.useProgram(P1.id);g.uniform1i(P1.u('uTex'),0);for(let i=1;i<T.length;i++){g.bindFramebuffer(g.FRAMEBUFFER,T[i].f);g.viewport(0,0,T[i].w,T[i].h);g.bindTexture(g.TEXTURE_2D,T[i-1].t);g.uniform2f(P1.u('uPx'),1/T[i-1].w,1/T[i-1].h);g.uniform1f(P1.u('uCut'),i===1?.55:0);full()}
 g.useProgram(P2.id);g.uniform1i(P2.u('uTex'),0);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);for(let i=T.length-1;i>1;i--){g.bindFramebuffer(g.FRAMEBUFFER,T[i-1].f);g.viewport(0,0,T[i-1].w,T[i-1].h);g.bindTexture(g.TEXTURE_2D,T[i].t);g.uniform2f(P2.u('uPx'),.5/T[i].w,.5/T[i].h);full()}g.disable(g.BLEND);
 const F=U3.P.fin;g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,W,H);g.useProgram(F.id);g.uniform1i(F.u('uTex'),0);g.uniform1i(F.u('uBloom'),1);g.uniform1f(F.u('uTime'),U3.t);g.bindTexture(g.TEXTURE_2D,T[0].t);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,T[1].t);full();g.activeTexture(g.TEXTURE0);u3Tag()}
/* plaats van een punt op het beeld, in schermpunten */
function u3Pr(p){const q=u3At(U3.vp,[p[0],p[1],p[2],1]),c=U3.cv;return{x:(q[0]/q[3]*.5+.5)*c.clientWidth,y:(.5-q[1]/q[3]*.5)*c.clientHeight,z:q[3],s:U3.vp[0]/q[3]*c.clientWidth*.5}}
/* een onderdeel dat je kunt aantikken: voet en top in de ruimte, en de straal */
const u3Hit=(k,m,lo,hi,r)=>{const a=u3At(m,[0,lo,0]),b=u3At(m,[0,hi,0]);U3.hit.push({k,a,b,r})};
function u3Tag(){const t=U3.box&&U3.box.querySelector('.u3t');if(!t)return;const h=U3.hit.find(x=>x.k===U3.sel),I=h&&(U3.D.I||[]).find(x=>x.k===U3.sel);if(!I){t.hidden=true;return}t.hidden=false;if(t.dataset.k!==I.k||t.dataset.v!==I.v){t.dataset.k=I.k;t.dataset.v=I.v;t.innerHTML=`<span class="u3n"><b>${esc(I.n)}</b><span>${esc(I.v)}</span></span>${I.go?'<i aria-hidden="true">›</i>':''}`;t.disabled=!I.go}}
/* --- lus: loopt alleen als er iets beweegt en het beeld zichtbaar is --- */
function u3Go(ms=5000){if(!U3.on||!U3.sc||U3.box&&U3.box.classList.contains('klein'))return;U3.until=Math.max(U3.until,performance.now()+ms);if(!U3.run){U3.last=performance.now();U3.run=requestAnimationFrame(u3Loop)}}
function u3Loop(now){U3.run=0;if(!U3.on||!U3.sc||!U3.gl||!U3.cv.isConnected||document.hidden||!U3.vis||view!==(U3.thuis||U3.view))return;const dt=(now-U3.last)/1000;if(dt<.012){U3.run=requestAnimationFrame(u3Loop);return}U3.last=now;
 if(!U3.down){U3.yaw+=U3.vy*dt;U3.vy*=Math.exp(-dt*2.2);U3.yaw+=(U3.sc.spin||0)*dt*(U3Q()?0:1)}
 try{u3Cam(dt);u3Fit();u3Draw(dt)}catch(e){console.warn(e);u3Uit('De 3D-stijl werkt niet op dit toestel ('+String(e.message||e).slice(0,70)+').');return}
 if(U3.proef!=null&&++U3.proef>8){U3.proef=null;u3Set('mf-3dtry',null)}
 /* lukt het tekenen niet vlot, dan minder scherp */U3.slow=dt>.045&&dt<1?U3.slow+1:Math.max(0,U3.slow-1);if(U3.slow>14&&U3.q>.5){U3.q=Math.max(.5,U3.q*.75);U3.slow=0}
 if(now<U3.until||U3.down||Math.abs(U3.vy)>.02||u3Get('mf-3dmv')==='1'&&!U3Q())U3.run=requestAnimationFrame(u3Loop)}
function u3Fit(){const c=U3.cv,r=Math.min(2,window.devicePixelRatio||1)*U3.q,w=Math.max(2,Math.round(c.clientWidth*r)),h=Math.max(2,Math.round(c.clientHeight*r));u3Size(w,h)}
/* --- aanraken: zijwaarts draait, op en neer schuift gewoon de pagina --- */
function u3Raak(c){let x0=0,y0=0,x=0,tt=0,mv=0;c.addEventListener('pointerdown',e=>{U3.down=1;x0=x=e.clientX;y0=e.clientY;mv=0;tt=e.timeStamp;U3.vy=0;try{c.setPointerCapture(e.pointerId)}catch(_){}u3Go()});
 c.addEventListener('pointermove',e=>{if(!U3.down||U3.pn>1)return;const d=(e.clientX-x)/Math.max(200,c.clientWidth)*3.2;mv=Math.max(mv,Math.hypot(e.clientX-x0,e.clientY-y0));x=e.clientX;U3.yaw+=d;const dt=Math.max(8,e.timeStamp-tt)/1000;tt=e.timeStamp;U3.vy=U3.vy*.6+d/dt*.4;U3.vs+=d*1.6;u3Go()});
 const op=e=>{if(!U3.down)return;U3.down=0;if(e.type==='pointerup'&&mv<9&&!U3.kn)u3Tik(e);if(e.timeStamp-tt>90)U3.vy=0;U3.vy=Math.max(-4,Math.min(4,U3.vy));u3Go()};c.addEventListener('pointerup',op);c.addEventListener('pointercancel',op)}
function u3Tik(e){const b=U3.cv.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let best=null,bd=1e9;U3.hit.forEach(h=>{const a=u3Pr(h.a),q=u3Pr(h.b),dx=q.x-a.x,dy=q.y-a.y,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/l)),d=Math.hypot(a.x+dx*t-x,a.y+dy*t-y),r=Math.max(20,h.r*a.s);if(d<r){const k=a.z+d/r*.5;if(k<bd){bd=k;best=h}}});if(best){U3.sel=best.k;U3.foc=1;if(navigator.vibrate)try{navigator.vibrate(8)}catch(_){}}else{U3.foc=0;if(U3.sc.tik&&!U3.thuis)U3.sc.tik(U3.D)}u3Go()}
/* ---------- de schermen ---------- */
const u3Pos=x=>Math.max(0,+x||0),u3Sorted=(L,f)=>L.sort((a,b)=>f(b)-f(a));
const u3Typ=t=>/zicht|contant/i.test(t)?'cyaan':/spaar/i.test(t)?'groen':/crypto|wallet/i.test(t)?'goud':/etf|effect|aandel/i.test(t)?'paars':/pensioen/i.test(t)?'roze':'blauw';
function u3Goto(v,t){return()=>{if(typeof nvgGoTo==='function'&&t)nvgGoTo(v,t);else location.hash=v}}
const U3SC={
/* kluis: hoeveel van je geld is echt vrij, en is dat genoeg voor de dagen die nog komen? */
overzicht:{spin:.10,data(){const s=xSafe();if(!s)return null;const M=[1,2,3].map(i=>monthStats(addM(curPer(),-i))),dag=sum(M,m=>sum(S.cats.filter(c=>!c.p&&c.g==='var'),c=>m.by[c.id]||0))/91||0,pd=Math.max(0,s.perDay),r=dag>0?pd/dag:pd>0?1:0;return{t:'Veilig te besteden',b:f(Math.max(0,s.safe)),s:`${f(pd)} per dag tot ${dLbl(s.end)}`,lv:Math.max(.03,Math.min(1,s.bal>0?s.safe/s.bal:0)),r:Math.min(1.2,r),lbl:dag>0?`Je gaf de laatste maanden gemiddeld ${f(dag)} per dag uit`:'',I:[]}},
 kl(D){const r=u3E('ov-r',D.r,1.6);return r>.5?u3Mix(U3K.oranje,U3K.groen,Math.min(1,(r-.5)*2.2)):u3Mix(U3K.rood,U3K.oranje,Math.max(0,r*2))},glow(D){return this.kl(D)},cam:()=>({w:3.1,h:3.35,y:-.18,p:.13}),
 tik(){document.querySelector('[data-cy="veilig"]')?.click()},
 draw(D,R,mi){const c=this.kl(D),b=U3F,at=y=>u3X(R,u3T(0,y,0)),lo=b+.28,hi=b+2.30,top=lo+(hi-lo)*u3E('ov-l',D.lv,2);U3.lamp=[0,(lo+top)/2,.9];u3P('base',at(b),U3K.staal,1,.26,1);u3P('ring',at(b+.255),U3K.donker,0,.4,0,u3C(c,2.6));u3P('cap',at(b+2.32),U3K.staal,1,.24,1);u3P('ring',at(b+2.33),U3K.donker,0,.4,0,u3C(c,1.1));
  /* het wiel van de kluisdeur draait mee */const wl=u3X(R,u3T(0,b+2.74,0),u3Ry(U3.t*.25));u3P('wiel',wl,U3K.staal,1,.2,1);for(let i=0;i<3;i++)u3P('spaak',u3X(wl,u3Ry(i*Math.PI/3)),U3K.staal,1,.25,1);u3P('naaf',wl,U3K.goud,1,.2);
  for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;u3P('box',u3X(at(b+1.28),u3Ry(a),u3T(0,0,.77),u3S(.045,1.06,.03)),U3K.staal,1,.3,1)}
  const G=u3X(at(b+.24),u3S(1,2.10,1));if(!mi)u3Gl('glass',G,true,c);u3Liq(R,lo,top,.655,hi,c,.6,.016);if(mi)return;const g=U3.gl;g.disable(g.DEPTH_TEST);u3L(1,46,[0,0,0],u3C(c,.9),.9,lo,top);g.enable(g.DEPTH_TEST);u3Gl('glass',G,false,c)}},
/* stad: een toren per rekening, de hoogste in het midden */
vermogen:{spin:.07,data(){const L=S.acc.filter(a=>own(a)&&!a.closed).map(a=>({a,v:accVal(a)})).filter(x=>Math.abs(x.v)>=1);if(!L.length)return null;u3Sorted(L,x=>Math.abs(x.v));const mx=Math.abs(L[0].v);return{t:'Je vermogen als stad',b:$('aNet')?.textContent||f(sum(L,x=>x.v)),s:`${nkN(L.length,'rekening','rekeningen')}, hoe hoger de toren hoe meer erop staat`,I:L.slice(0,19).map((x,i)=>{const rg=i?1+Math.floor((Math.sqrt(12*i-3)-3)/6):0,n=i-(rg?1+3*rg*(rg-1):0),h=rg?n/(6*rg)*Math.PI*2+rg*.5:0;return{k:x.a.id,n:x.a.n||x.a.t,v:f(x.v),x:Math.sin(h)*rg*.80,z:Math.cos(h)*rg*.80,h:.12+2.5*Math.sqrt(Math.abs(x.v)/mx),c:x.v<0?'rood':u3Typ(x.a.t||''),i,go:()=>{const el=document.querySelector(`#L-acc [data-id="${x.a.id}"],#L-acc [data-k="${x.a.id}"]`);(el||$('L-acc')).scrollIntoView({block:'center',behavior:'smooth'})}}})}},
 glow:D=>U3K[D.I[0].c],cam:D=>({w:D.I.length>7?5.4:D.I.length>1?4:3,h:3.9,y:-.15,p:.34,d:8}),draw(D,R,mi){D.I.forEach(o=>{const h=u3E('vm-'+o.k,o.h,1.8+o.i*.05),c=U3K[o.c],s=U3.sel===o.k,w=.27,m=u3X(R,u3T(o.x,U3F,o.z));u3P('box',u3X(m,u3T(0,.03,0),u3S(w+.07,.03,w+.07)),U3K.staal,1,.3,1);u3P('box',u3X(m,u3T(0,h/2+.05,0),u3S(w,h/2,w)),u3Mix([.05,.07,.09],c,.10),.9,.22,7,u3C(c,s?2.6:1.15),[w,h/2,w,o.i+1]);if(h>.9){u3P('box',u3X(m,u3T(0,h+.13,0),u3S(w*.55,.09,w*.55)),U3K.staal,1,.3,1);u3P('box',u3X(m,u3T(0,h+.42,0),u3S(.012,.22,.012)),U3K.staal,1,.3,1,u3C(c,1.2));u3P('bol',u3X(m,u3T(0,h+.66,0),u3S(.03)),U3K.donker,0,.4,0,u3C(c,2.5+2*Math.sin(U3.t*2+o.i)))}if(!mi)u3Hit(o.k,m,0,h+.1,w*1.3)})}},
/* buizen: elke categorie vult zich, en loopt over als het budget op is */
budget:{spin:0,data(){const st=monthStats(cur),L=S.cats.filter(c=>(!c.p||!cat(c.p))&&c.g!=='spaar').map(c=>{const b=c.ro?avail(c,cur):budOf(c),s=u3Pos(st.by[c.id]);return{c,b,s,r:b>0?s/b:0}}).filter(x=>x.b>=1);if(!L.length)return null;u3Sorted(L,x=>x.b);const K=L.slice(0,6),ov=L.filter(x=>x.r>1.005).length,n=K.length;return{t:'Budget van '+mLbl(cur),b:f(sum(L,x=>x.s))+' van '+f(sum(L,x=>x.b)),s:ov?`${nkN(ov,'categorie','categorieën')} over budget`:'Alles binnen budget',ov,I:K.map((x,i)=>({k:x.c.id,n:x.c.n,v:`${f(x.s)} van ${f(x.b)}`,x:(i-(n-1)/2)*.80,r:x.r,i,go:()=>$('cs-'+x.c.id)?.scrollIntoView({block:'center',behavior:'smooth'})}))}},
 kl:r=>r>1.005?U3K.rood:r>.8?U3K.oranje:r>.55?U3K.geel:U3K.groen,glow:D=>D.ov?U3K.rood:U3K.groen,cam:D=>({w:Math.max(2.6,D.I.length*.84+.3),h:2.75,y:-.38,p:.14}),
 draw(D,R,mi){const M=u3Ry(Math.sin(U3.yaw)*.9),b=U3F,S1=.38;D.I.forEach(o=>{const c=this.kl(o.r),m=u3X(M,u3T(o.x,b,0)),q=u3X(m,u3S(S1,S1,S1)),lo=.11,hi=1.70,top=lo+(hi-lo)*Math.max(.02,Math.min(1,u3E('bu-'+o.k,Math.min(o.r,1.1),2.2+o.i*.1))),s=U3.sel===o.k;u3P('base',q,U3K.staal,1,.26,1);u3P('ring',u3X(m,u3T(0,.097,0),u3S(S1)),U3K.donker,0,.4,0,u3C(c,s?5:2));u3P('ring',u3X(m,u3T(0,hi+.06,0),u3S(S1)),U3K.staal,1,.2,1,u3C(c,s?1.5:.2));const G=u3X(m,u3T(0,.1,0),u3S(S1,1.64,S1));if(!mi)u3Gl('glass',G,true,c);u3Liq(m,lo,top,.248,hi+.04,c,o.r>1?1:.45,o.r>1?.03:.010);if(mi)return;if(o.r>1.005){/* overlopen */const g=U3.gl;g.disable(g.DEPTH_TEST);u3L(1,30,[o.x,b,0],u3C(c,1.3),.9,hi-.2,hi+.55);g.enable(g.DEPTH_TEST);for(let j=0;j<3;j++){const a=j*2.1+o.i,l=.35+.3*Math.sin(j*3+o.i+U3.t*.3);u3P('bol',u3X(m,u3T(Math.sin(a)*.27,hi-l,Math.cos(a)*.27),u3S(.022,l*.9,.022)),c,0,.1,0,u3C(c,1.3))}}u3Gl('glass',G,false,c);u3Hit(o.k,m,.1,hi+.15,.34)})}},
/* munten: elk doel is een glazen koker die zich met munten vult */
doelen:{spin:0,data(){const L=S.goal.filter(x=>+x.d>0);if(!L.length)return null;u3Sorted(L,x=>Math.min(1,(+x.h||0)/+x.d));const K=L.slice(0,6),n=K.length,kl=L.filter(x=>(+x.h||0)>=+x.d).length;return{t:'Je spaardoelen',b:f(sum(L,x=>Math.min(+x.h||0,+x.d)))+' van '+f(sum(L,x=>+x.d)),s:kl?`${nkN(kl,'doel','doelen')} bereikt`:nkN(n,'doel','doelen')+' onderweg',I:K.map((x,i)=>({k:x.id,n:x.n||'Doel',v:`${f(+x.h||0)} van ${f(+x.d)} (${Math.round((+x.h||0)/+x.d*100)}%)`,x:(i-(n-1)/2)*.98,r:Math.min(1,(+x.h||0)/+x.d),i,go:()=>$('gn-'+x.id)?.scrollIntoView({block:'center',behavior:'smooth'})}))}},
 glow:()=>U3K.goud,cam:D=>({w:Math.max(3,D.I.length*1.0+.4),h:2.9,y:-.34,p:.17}),
 draw(D,R,mi){const M=u3Ry(Math.sin(U3.yaw)*.9),b=U3F,N=18,h=.098;D.I.forEach(o=>{const m=u3X(M,u3T(o.x,b,0)),n=u3E('do-'+o.k,o.r*N,1.5),s=U3.sel===o.k,vol=o.r>=1;u3P('base',u3X(m,u3S(.50,.35,.50)),U3K.staal,1,.26,1);u3P('ring',u3X(m,u3T(0,.088,0),u3S(.50)),U3K.donker,0,.4,0,u3C(vol?U3K.groen:U3K.goud,s?4.5:1.8));
  for(let i=0;i<Math.ceil(n-.02);i++){const k=Math.min(1,n-i),val=(1-k)*1.3,w=Math.sin(i*7.3+o.i)*.018;u3P('coin',u3X(m,u3T(w,.15+i*h+val,Math.cos(i*5.1)*.018),u3Ry(i*1.7),u3Rx(val*.6),u3S(.30,.50,.30)),U3K.goud,1,.22,8,u3C(U3K.goud,vol?.9:.35))}
  const G=u3X(m,u3T(0,.1,0),u3S(.50,N*h+.08,.50));if(mi)return;u3Gl('glass',G,true,U3K.goud);u3Gl('glass',G,false,U3K.goud);if(vol){const g=U3.gl;g.disable(g.DEPTH_TEST);u3L(1,40,[o.x,b,0],[1.3,1,.4],.9,1.7,2.7);g.enable(g.DEPTH_TEST)}u3Hit(o.k,m,.1,N*h+.2,.42)})}},
/* lichtspoor: je verwachte saldo, dag per dag; onder nul wordt het rood */
cashflow:{spin:0,data(){const n=+S.cfg.cn||90,K=cashRun(n),st=K.start,ev=K.ev,vd=K.vd,t0=pd(today()),V=[];let b=st,ei=0,lo={v:st,i:0};for(let i=0;i<=n;i++){const d=new Date(t0);d.setDate(d.getDate()+i);if(i)b-=vd;while(ei<ev.length&&ev[ei].d<=d){b+=ev[ei].a;ei++}V.push(b);if(b<lo.v)lo={v:b,i}}if(!st&&!ev.length)return null;
  const mx=Math.max(...V,0),mn=Math.min(...V,0),sp=mx-mn||1,Y=v=>.25+(v-mn)/sp*1.9,X=i=>(i/n-.5)*5,d=i=>{const e=new Date(t0);e.setDate(e.getDate()+i);return dLbl(ymd(e))};return{t:'Je saldo de komende '+n+' dagen',b:f(V[n]),s:lo.v<0?`Tekort rond ${d(lo.i)}: ${f(lo.v)}`:`Laagste punt ${f(lo.v)} op ${d(lo.i)}`,neg:lo.v<0,nul:Y(0),key:V.map(v=>Math.round(v)).join(),V,Y,X,n,I:[{k:'nu',n:'Vandaag',v:f(st),i:0},{k:'laag',n:'Laagste punt, '+d(lo.i),v:f(lo.v),i:lo.i,rood:lo.v<0},{k:'eind',n:d(n),v:f(V[n]),i:n},...V.map((v,i)=>({k:'d'+i,n:d(i),v:f(v),i,dag:1,rood:v<0})).filter(o=>o.i%Math.max(1,Math.round(n/45))===0&&o.i>0&&o.i<n)]}},
 kies:D=>'laag',prep(D){const P=[];for(let i=0;i<=D.n;i++){const a=[D.V[Math.max(0,i-1)],D.V[i],D.V[Math.min(D.n,i+1)]];P.push([D.X(i),U3F+D.Y((a[0]+2*a[1]+a[2])/4),Math.sin(i/D.n*5)*.16])}D.P=P;u3Up('spoor',u3Tube(P,.045));u3Up('kern',u3Tube(P,.018,6))},
 glow:D=>D.neg?U3K.rood:U3K.cyaan,cam:()=>({w:5.6,h:2.95,y:-.28,p:.20}),
 draw(D,R,mi){const M=u3Ry(Math.sin(U3.yaw)*.8),nul=U3F+D.nul;u3P('spoor',M,[.08,.10,.12],0,.25,9,U3K.cyaan,[nul,U3.t*1.1,1,1]);u3P('box',u3X(M,u3T(0,nul,-.05),u3S(2.62,.006,.20)),U3K.staal,0,.5,0,D.neg?[.55,.08,.05]:[.05,.16,.18]);for(let i=0;i<=D.n;i+=Math.max(3,Math.round(D.n/26))){const p=D.P[i],rd=D.V[i]<0,h=Math.max(.02,(p[1]-U3F)/2);u3P('box',u3X(M,u3T(p[0],U3F+h,p[2]),u3S(.012,h,.012)),U3K.donker,0,.5,0,u3C(rd?U3K.rood:U3K.cyaan,.32))}D.I.forEach(o=>{const p=D.P[o.i];if(o.dag&&U3.sel!==o.k){if(!mi)u3Hit(o.k,u3X(M,u3T(...p)),-.05,.05,.12);return}const c=o.rood?U3K.rood:o.k==='laag'?U3K.oranje:U3K.cyaan,m=u3X(M,u3T(...p));u3P('bol',u3X(m,u3S(.085+(U3.sel===o.k?.03:0)+.01*Math.sin(U3.t*3))),c,0,.2,0,u3C(c,2));if(!mi)u3Hit(o.k,m,-.05,.12,.3)})}},
/* munten en staven: groter naarmate de positie meer waard is */
beleggingen:{spin:.14,data(){const P=positions().filter(p=>p.v>=1);if(!P.length)return null;const tv=sum(P,p=>p.v),K=P.slice(0,8),mx=K[0].v,n=K.length;return{t:'Je beleggingen',b:f(tv),s:`${nkN(P.length,'positie','posities')}, grootste is ${K[0].c}`,I:K.map((p,i)=>{const a=(i-1)/Math.max(1,n-1)*Math.PI*2,r=i?1.55:0;return{k:p.c+(p.cx?'x':''),n:p.c,v:`${f(p.v)}, ${Math.round(p.v/tv*100)}%${p.k&&p.c!=='EUR'?`, ${p.v>=p.k?'+':''}${Math.round((p.v/p.k-1)*100)}%`:''}`,cx:p.cx||p.c==='EUR',x:Math.sin(a)*r,z:Math.cos(a)*r,s:.20+.50*Math.cbrt(p.v/mx),op:!p.k||p.v>=p.k,i,go:u3Goto('beleggingen','')}})}},
 glow:D=>U3K.goud,cam:D=>({w:D.I.length>1?4.6:2.6,h:2.9,y:-.42,p:.24}),draw(D,R,mi){D.I.forEach(o=>{const s=u3E('be-'+o.k,o.s,2),y=U3F+.34+s*.95+.05*Math.sin(U3.t*1.1+o.i*1.9),sl=U3.sel===o.k,m=u3X(R,u3T(o.x,y,o.z)),c=o.op?U3K.groen:U3K.rood;u3P('base',u3X(R,u3T(o.x,U3F,o.z),u3S(s*.75,.45,s*.75)),U3K.staal,1,.28,1);u3P('ring',u3X(R,u3T(o.x,U3F+.10,o.z),u3S(s*.76)),U3K.donker,0,.4,0,u3C(c,sl?5:2));if(o.cx)u3P('coin',u3X(m,u3Ry(U3.t*.7+o.i),u3Rx(Math.PI/2),u3S(s*.9)),o.n==='EUR'?[.75,.78,.80]:U3K.goud,1,.18,8,u3C(U3K.goud,sl?1.1:.3));else{for(let j=0;j<3;j++)u3P('bar',u3X(m,u3Ry(U3.t*.35+o.i),u3T((j===2?0:j?.34:-.34)*s*1.5,(j===2?.33:0)*s*1.5-.2*s,0),u3S(s*.52*1.5,s*1.5,s*1.5)),[.80,.72,.95],1,.2,1,u3C(U3K.paars,sl?.7:.14))}if(!mi)u3Hit(o.k,m,-s,s,s*1.1)})}},
/* gloeiende blokken: wat je nog moet afbetalen */
schulden:{spin:.08,data(){const L=S.debt.filter(x=>+x.s>0);if(!L.length)return null;u3Sorted(L,x=>+x.s);const K=L.slice(0,7),mx=+K[0].s,n=K.length;return{t:'Nog af te betalen',b:f(debtTot()),s:`${f(debtPay())} per maand. Hoe lager het blok, hoe dichter bij klaar`,I:K.map((x,i)=>{const p=payoff(x);return{k:x.id,n:x.n||'Lening',v:`${f(x.s)}${p?`, nog ${nkN(p.n,'maand','maanden')}`:''}`,x:(i-(n-1)/2)*.95,h:.25+1.75*Math.sqrt(+x.s/mx),h0:+x.s0>+x.s+1?Math.min(2.25,.25+1.75*Math.sqrt(+x.s0/mx)):0,i,go:()=>$('dn-'+x.id)?.scrollIntoView({block:'center',behavior:'smooth'})}})}},
 glow:()=>[1,.30,.08],cam:D=>({w:Math.max(3.1,D.I.length+.5),h:2.8,y:-.36,p:.2}),draw(D,R,mi){const M=u3Ry(D.I.length>1?Math.sin(U3.yaw)*.9:U3.yaw);D.I.forEach(o=>{const h=u3E('sc-'+o.k,o.h,1.8),m=u3X(M,u3T(o.x,U3F,0)),s=U3.sel===o.k;u3P('box',u3X(m,u3T(0,.04,0),u3S(.42,.04,.42)),U3K.staal,1,.3,1);u3P('box',u3X(m,u3T(0,h/2+.08,0),u3S(.33,h/2,.33)),[.10,.05,.04],0,.7,10,u3C([1,.26,.05],s?2.6:1.5),[0,U3.t,0,0]);if(o.h0){const y=Math.max(h+.14,o.h0+.08),c=u3C(U3K.groen,1.1+.3*Math.sin(U3.t*2));[-1,1].forEach(z=>{u3P('box',u3X(m,u3T(z*.33,y,0),u3S(.008,.008,.33)),U3K.donker,0,.4,0,c);u3P('box',u3X(m,u3T(0,y,z*.33),u3S(.33,.008,.008)),U3K.donker,0,.4,0,c);[-1,1].forEach(q=>u3P('box',u3X(m,u3T(z*.33,(y+h+.08)/2,q*.33),u3S(.006,(y-h-.08)/2,.006)),U3K.donker,0,.4,0,u3C(c,.5)))})}if(!mi){const g=U3.gl;u3L(1,24,[u3At(m,[0,0,0])[0],U3F,u3At(m,[0,0,0])[2]],[1,.4,.12],.8,h,h+.7);u3Hit(o.k,m,0,h+.1,.4)}})}},
/* zonnestelsel: je abonnementen draaien rond het maandtotaal */
abonnementen:{spin:0,data(){const L=vkAlles();if(!L.length)return null;u3Sorted(L,subM);const K=L.slice(0,9),mx=subM(K[0]),kl=['blauw','roze','groen','oranje','paars','cyaan','geel','rood','goud'];return{t:vkT()?'Je abonnementen':'Je vaste kosten',b:f(vkTot())+' per maand',s:`${vkT()?nkN(L.length,'abonnement','abonnementen'):nkN(L.length,'vaste kost','vaste kosten')}, de grootste het dichtst bij de zon`,I:K.map((x,i)=>({k:x.id,n:x.n,v:f2(subM(x))+' per maand'+(x.tot?', tot '+x.tot:''),r:.95+i*.27,s:.09+.17*Math.sqrt(subM(x)/mx),c:U3K[kl[i%9]],sp:.5/(1+i*.35),i,go:()=>($('sn-'+x.id)||$('vkLen')||$('L-sub'))?.scrollIntoView({block:'center',behavior:'smooth'})}))}},
 glow:()=>U3K.oranje,cam:D=>({w:(.95+D.I.length*.27)*2+.2,h:2.9,y:-.45,p:.46,d:8}),draw(D,R,mi){const y=U3F+1.0;U3.lamp=[0,y,0];u3P('bol',u3X(R,u3T(0,y,0),u3Ry(U3.t*.2),u3S(.42)),[1,.6,.2],0,.6,11,[1.7,.75,.16]);D.I.forEach(o=>{const s=U3.sel===o.k,a=o.i*2.4+U3.t*o.sp,m=u3X(R,u3T(Math.sin(a)*o.r,y,Math.cos(a)*o.r)),z=u3E('ab-'+o.k,o.s,2)*(s?1.25:1);u3P('baan',u3X(R,u3T(0,y,0),u3S(o.r,1,o.r)),U3K.donker,0,.5,0,u3C(o.c,s?.9:.14));u3P('bol',u3X(m,u3Ry(U3.t*.6),u3S(z)),o.c,0,.45,10,u3C(o.c,s?2.5:.9),[0,U3.t,0,0]);if(!mi)u3Hit(o.k,m,-z,z,z+.08)})}},
/* lichtzuilen: wat er per maand op je rekening kwam */
loon:{spin:0,data(){const B={};S.lb.forEach(l=>{if(/^\d{4}-\d{2}/.test(l.per||''))B[l.per.slice(0,7)]=(B[l.per.slice(0,7)]||0)+(+l.fnet||+l.net||0)});const M=Object.keys(B).filter(m=>B[m]>0).sort().slice(-12);if(!M.length)return null;const mx=Math.max(...M.map(m=>B[m])),gm=sum(M,m=>B[m])/M.length,n=M.length,l=M[n-1];return{t:'Netto per maand',b:f(B[l]),s:`${mLbl(l)}, gemiddeld ${f(gm)}`,I:M.map((m,i)=>({k:m,n:mLbl(m),v:f2(B[m]),x:(i-(n-1)/2)*.42,h:.15+1.95*B[m]/mx,c:B[m]>gm*1.15?'goud':B[m]<gm*.85?'blauw':'cyaan',i}))}},
 kies:D=>D.I[D.I.length-1].k,glow:()=>U3K.cyaan,cam:D=>({w:Math.max(3,D.I.length*.43+.5),h:2.8,y:-.36,p:.18}),draw(D,R,mi){const M=u3Ry(Math.sin(U3.yaw)*.9);D.I.forEach(o=>{const h=u3E('lo-'+o.k,o.h,1.6+o.i*.12),m=u3X(M,u3T(o.x,U3F,0)),c=U3K[o.c],s=U3.sel===o.k;u3P('zuil',u3X(m,u3S(.17,.06,.17)),U3K.staal,1,.3,1);u3P('zuil',u3X(m,u3T(0,.06,0),u3S(.115,h,.115)),u3C(c,.35),0,.15,0,u3C(c,s?1.5:.42));u3P('ring',u3X(m,u3T(0,h+.05,0),u3S(.165)),U3K.donker,0,.4,0,u3C(c,s?5:2.6));if(!mi)u3Hit(o.k,m,0,h+.1,.2)})}},
/* ring: waar je geld deze maand naartoe ging */
analyse:{spin:.12,data(){const st=monthStats(cur),L=S.cats.filter(c=>(!c.p||!cat(c.p))&&c.g!=='spaar').map(c=>({c,v:u3Pos(st.by[c.id])})).filter(x=>x.v>=1);if(!L.length)return null;u3Sorted(L,x=>x.v);const tot=sum(L,x=>x.v),K=L.slice(0,8),r=tot-sum(K,x=>x.v),kl=['cyaan','roze','groen','goud','paars','blauw','oranje','geel'];if(r>1)K.push({c:{id:'_r',n:'Andere'},v:r});let a=0;const mx=K[0].v;return{t:'Uitgaven in '+mLbl(cur),b:f(tot),s:'Grootste: '+K[0].c.n,key:K.map(x=>x.c.id+Math.round(x.v)).join(),I:K.map((x,i)=>{const da=x.v/tot*Math.PI*2,o={k:x.c.id,n:x.c.n,v:`${f(x.v)}, ${Math.round(x.v/tot*100)}%`,a,da,h:.10+.45*Math.sqrt(x.v/mx),c:U3K[kl[i]]||U3K.staal,i};a+=da;return o})}},
 prep(D){D.I.forEach(o=>u3Up('sg'+o.i,u3Seg(.72,1.38,1,o.a+.02,Math.max(.03,o.da-.04))))},glow:D=>D.I[0].c,cam:()=>({w:3.9,h:2.7,y:-.95,p:.66,d:8}),draw(D,R,mi){D.I.forEach(o=>{const s=U3.sel===o.k,h=u3E('an-'+o.k,o.h,2),am=o.a+o.da/2,u=u3E('an2-'+o.k,s?.14:0,6);const m=u3X(R,u3T(Math.sin(am)*u,U3F+.10+u*.6,Math.cos(am)*u),u3S(1,h,1));u3P('sg'+o.i,m,u3C(o.c,.34),.3,.24,0,u3C(o.c,s?.42:.12));if(!mi)u3Hit(o.k,u3X(R,u3T(Math.sin(am)*(1.05+u),U3F+.1,Math.cos(am)*(1.05+u))),0,h+.05,.30)})}},
/* stenen op een rij: openstaande rekeningen volgens vervaldag */
planner:{spin:0,data(){const td=today(),L=plOf('inv').filter(i=>i.st!=='paid'&&!i.credit&&+i.a>0);if(!L.length)return null;L.sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:1);const K=L.slice(0,8),mx=Math.max(...K.map(x=>+x.a)),n=K.length,te=L.filter(x=>x.due&&x.due<td).length;return{t:'Nog te betalen',b:f2(sum(L,x=>+x.a)),s:te?`${nkN(te,'factuur','facturen')} over de vervaldag`:nkN(L.length,'factuur','facturen')+' open',te,I:K.map((x,i)=>({k:x.id,n:x.lev||'Factuur',v:`${f2(x.a)}${x.due?', '+dLbl(x.due):''}`,x:(i-(n-1)/2)*.62,h:.5+1.3*Math.sqrt(+x.a/mx),c:x.due&&x.due<td?'rood':x.due&&xDays(td,x.due)<=7?'oranje':'blauw',i}))}},
 glow:D=>U3K[D.I[0].c],cam:D=>({w:Math.max(3,D.I.length*.64+.6),h:2.6,y:-.45,p:.2}),draw(D,R,mi){const M=u3Ry(.45+Math.sin(U3.yaw)*.8);D.I.forEach(o=>{const h=u3E('pl-'+o.k,o.h,2),c=U3K[o.c],s=U3.sel===o.k,w=o.c==='rood'?Math.sin(U3.t*5+o.i)*.035:0,m=u3X(M,u3T(o.x,U3F,0),u3Rz(w));u3P('box',u3X(m,u3T(0,h/2,0),u3S(.09,h/2,.36)),u3Mix([.06,.08,.10],c,.25),.4,.18,0,u3C(c,s?.9:.16));u3P('box',u3X(m,u3T(0,h/2,0),u3S(.096,h/2-.07,.02)),U3K.donker,0,.4,0,u3C(c,s?4:2));if(!mi)u3Hit(o.k,m,0,h+.05,.34)})}}
};
/* ---------- op het scherm zetten ---------- */
function u3Mount(v){if(!U3.on||U3.thuis)return;const sec=$('v-'+v),sc=U3SC[v];if(!sec||v!==view)return;let D=null;if(sc&&!coRun)try{D=sc.data()}catch(e){console.warn('3d',v,e)}
 if(!D){if(U3.box&&(U3.box.parentNode===sec||U3.box.parentNode===document.body))U3.box.remove();U3.sc=null;return}
 try{u3Init()}catch(e){console.warn(e);u3Uit('De 3D-stijl werkt niet op dit toestel ('+String(e.message||e).slice(0,70)+').');return}
 if(!U3.box){const b=U3.box=document.createElement('div');b.className='u3s';b.id='u3Box';b.innerHTML='<div class="u3h"><span></span><b></b><small></small></div><button type="button" class="u3t" hidden></button>';b.querySelector('.u3t').onclick=()=>{const I=(U3.D.I||[]).find(x=>x.k===U3.sel);if(!I||!I.go)return;if(U3.thuis)u3NaarS(I.go);else I.go()};if(window.IntersectionObserver)new IntersectionObserver(E=>{U3.vis=E[E.length-1].isIntersecting;if(U3.vis)u3Go(1500)}).observe(b)}
 const b=U3.box;if(U3.cv.parentNode!==b)b.prepend(U3.cv);const kop=sec.querySelector(':scope>.sh');if(b.parentNode===document.body&&U3.view===v){/* volledig scherm: laten staan */}else if(b.parentNode!==sec||b.previousElementSibling!==(kop||null)){kop?kop.after(b):sec.prepend(b);U3.vis=true}
 const nw=U3.view!==v||U3.sc!==sc;if(nw){U3.inv=0;U3.foc=0;U3.yaw=sc.y0||0;U3.vy=0;U3.E.clear();U3.sel='';U3.key=''}U3.view=v;U3.sc=sc;U3.D=D;if(sc.prep&&(D.key!==U3.key||nw||!D.P&&v==='cashflow'))sc.prep(D);U3.key=D.key||'';if(!(D.I||[]).some(x=>x.k===U3.sel))U3.sel=sc.kies?sc.kies(D):D.I&&D.I[0]?D.I[0].k:'';
 const h=b.querySelector('.u3h').children;h[0].textContent=D.t;h[1].textContent=D.b;h[2].textContent=D.s;U3.cv.setAttribute('role','img');U3.cv.setAttribute('aria-label',`${D.t}: ${D.b}. ${D.s}. ${(D.I||[]).map(x=>x.n+' '+x.v).join('; ')}`.slice(0,900));if(typeof u3Knop==='function')u3Knop(v,nw);u3Go(nw?6500:2500)}
/* achtergrond van de hele app: één keer getekend, daarna een gewoon plaatje */
function u3Decor(){if(!U3.gl)return;const sc=U3.sc,D=U3.D,W=270,H=600,c=U3.cv,q=U3.q;try{U3.sc={cam:()=>({w:4,h:4,y:.5,p:.05}),glow:()=>U3K.cyaan,draw(){}};U3.D={I:[]};u3Size(W,H);u3Draw(.02);const u=c.toDataURL('image/jpeg',.82);document.documentElement.style.setProperty('--u3bg',`url(${u})`)}catch(e){console.warn(e)}finally{U3.sc=sc;U3.D=D;U3.q=q}}
function u3Aan(stil){if(U3.on)return;if(!stil)u3Set('mf-stijl','3d');U3.on=true;u3Set('mf-3dtry','1');U3.proef=0;document.documentElement.classList.add('u3');try{u3Init();u3Decor()}catch(e){console.warn(e);u3Uit('De 3D-stijl werkt niet op dit toestel ('+String(e.message||e).slice(0,70)+').');return}u3Mount(view);if(!U3.sc)u3Set('mf-3dtry',null)}
function u3Uit(why){U3.on=false;u3Set('mf-stijl',null);u3Set('mf-3dtry',null);cancelAnimationFrame(U3.run);U3.run=0;U3.sc=null;U3.box?.remove();document.documentElement.classList.remove('u3');if(why)toast(why);const c=$('u3Cb');if(c)c.checked=false}
Object.keys(R).forEach(k=>{const _f=R[k];R[k]=function(){try{return _f.apply(this,arguments)}finally{if(U3.on&&k===view)try{u3Mount(k)}catch(e){console.warn(e)}}}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)u3Go(1500)});addEventListener('resize',()=>u3Go(800));
/* ---- instelling ---- */
{const _c=x6UiCard;x6UiCard=function(){return _c.apply(this,arguments).replace('<p style="margin:10px 0 4px"><b>Verborgen kaartjes',()=>xCb('u3Cb',U3.on,'3D-stijl (Unreal)')+(U3.on?xCb('u3Mv',u3Get('mf-3dmv')==='1','3D blijft bewegen (kost meer batterij)'):'')+'<p class="mut" style="font-size:14px;margin:4px 0 0">Een 3D-beeld bovenaan je schermen, alleen op dit toestel. Draai met je vinger en tik op een onderdeel voor het bedrag.</p><p style="margin:10px 0 4px"><b>Verborgen kaartjes')}}
document.addEventListener('change',e=>{const t=e.target;if(t.id==='u3Cb'){t.checked?u3Aan():u3Uit();if(U3.on===t.checked)toast(t.checked?'3D-stijl staat aan':'Gewone stijl staat aan');try{R.instellingen()}catch(_){}}else if(t.id==='u3Mv'){u3Set('mf-3dmv',t.checked?'1':null);u3Go()}});
{const s=document.createElement('style');s.textContent=`
.u3s{position:relative;height:410px;margin:0 0 18px;border-radius:20px;overflow:hidden;background:#04080c;box-shadow:0 0 0 1px #8fd3ff26,0 14px 40px #0009;isolation:isolate}
.u3c{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab}
.u3h{position:absolute;left:16px;right:16px;top:12px;pointer-events:none;color:#fff;text-shadow:0 1px 8px #000,0 0 2px #000;display:grid;gap:1px}.u3h span{font-size:14px;color:#c3dbe8}.u3h b{font-size:26px;line-height:1.15;font-variant-numeric:tabular-nums;font-weight:650}.u3h small{font-size:14px;color:#c3dbe8}
.u3t{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);min-height:44px;max-width:calc(100% - 20px);display:flex;align-items:center;gap:8px;padding:4px 12px;border-radius:12px;border:1px solid #9fe8ff59;background:#071520d9;color:#fff;font:inherit;font-size:14px;white-space:nowrap;cursor:pointer}.u3t[hidden]{display:none}.u3t:disabled{opacity:1;color:#fff;cursor:default}.u3n{display:grid;min-width:0;text-align:left;line-height:1.3}.u3t b,.u3n span{overflow:hidden;text-overflow:ellipsis}.u3t span{font-variant-numeric:tabular-nums}.u3t i{font-style:normal;color:#8fd3ff}
@media(min-width:700px){.u3s{height:460px}}
html.u3:not(.x6light){--bg:#050c12;--bg2:#0c1d2a;--bg3:#12303f;--line:#1f4353}
html.u3:not(.x6light) body{background:#050c12}
html.u3:not(.x6light) body::before{content:"";position:fixed;inset:0;z-index:-1;background:var(--u3bg) center/cover no-repeat;opacity:.5;pointer-events:none}
html.u3:not(.x6light) .view .card{background:linear-gradient(165deg,#15344699,#0a1a26d9 55%);border:1px solid #9fe8ff24;box-shadow:inset 0 1px 0 #ffffff1c,0 10px 28px #0007}
html.u3:not(.x6light) .btn:not(.ghost):not(.sec):not(:disabled){box-shadow:0 0 18px #8fd3ff40}
@media print{.u3s{display:none}}`;document.head.append(s)}
/* vorige keer vastgelopen tijdens de eerste beelden? Dan de gewone stijl */
if(u3Get('mf-stijl')==='3d'){if(u3Get('mf-3dtry')==='1')u3Uit('De 3D-stijl liep vorige keer vast en staat nu uit. Je zet ze terug aan in Instellingen, Weergave.');else setTimeout(()=>u3Aan(1),300)}
window.__mf&&Object.assign(window.__mf,{U3,U3SC,u3Aan,u3Uit,u3Mount});
