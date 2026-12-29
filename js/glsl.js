// Shader code shared by everything that stands on the Moon.
export const COMMON = /* glsl */`
precision highp float; precision highp sampler2D;
uniform float uTime, uLit, uRing, uRingR; uniform vec3 uSun, uCam, uDust, uRingC; uniform vec2 uRingP; uniform float uDustAmt, uDustR;
uniform mat4 uLM, uRM; uniform sampler2D tL, tR; uniform float uLOn;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hash3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec2 e=vec2(0,1);
  return mix(mix(mix(hash3(i),hash3(i+e.yxx),f.x),mix(hash3(i+e.xyx),hash3(i+e.yyx),f.x),f.y),mix(mix(hash3(i+e.xxy),hash3(i+e.yxy),f.x),mix(hash3(i+e.xyy),hash3(i+e.yyy),f.x),f.y),f.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
const float ESUN=3.2;
// Somnium only: the Earth's shadow over the valley (uEc: direction, front, back), the ring of light round Volva, and glows. Off, it adds nothing
uniform vec4 uEc,uGl[3]; uniform vec3 uVol,uGc[3]; uniform float uEk;
float umbra(vec3 p){ if(uEk<=0.) return 0.; float s=dot(p.xz,uEc.xy), h=max(p.y+150.,0.)*2.; return (1.-smoothstep(uEc.z-h-90.,uEc.z-h+90.,s))*smoothstep(uEc.w+h-60.,uEc.w+h+60.,s); }
vec3 night(vec3 p, vec3 n, vec3 alb, float um){ vec3 c=alb*um*(vec3(.92,.235,.075)*max(dot(n,uVol)*.92+.08,0.)+vec3(.05,.075,.14)*(.6+.4*n.y));
  for(int i=0;i<3;i++){ vec3 d=uGl[i].xyz-p; float r2=dot(d,d)+.01, w=uGl[i].w*uGl[i].w; c+=alb*uGc[i]*max(dot(n,d*inversesqrt(r2))*.75+.25,0.)*w/(w+r2)*um; } return c; }
vec3 fringe(float um){ return mix(vec3(1.),vec3(1.5,.62,.22),4.*um*(1.-um)); }
// Lunar soil is not matte paint: it throws light back toward the sun (Lommel-Seeliger scattering with an opposition surge)
vec3 moon(vec3 n, vec3 v, vec3 alb, float vis){
  float m0=max(dot(n,uSun),0.), m=max(dot(n,v),.06), g=acos(clamp(dot(uSun,v),-1.,1.)), B=1./(1.+tan(min(g,3.)*.5)/.075);
  float f=(.25+.75*exp(-g*.9))*(1.+.5*B)*1.6;
  vec3 sun=alb*ESUN*f*2.*m0/(m0+m+.02)*vis*smoothstep(0.,.03,m0);
  return sun+alb*vec3(.030,.031,.034)*(.55+.45*n.y);                    // light scattered back from the valley, and a little earthshine
}
const vec2 VG=vec2(2.399963,1.);
float shadowMap(sampler2D t, vec3 q, float rad, float bias, int n, float rot){
  float s=0.; for(int i=0;i<16;i++){ if(i>=n) break; float r=sqrt((float(i)+.5)/float(n))*rad,a=float(i)*2.399963+rot; vec2 u=q.xy+vec2(cos(a),sin(a))*r; float d=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?1.:texture(t,u).r; s+=(d>.9995||d>q.z-bias)?1.:0.; } return s/float(n); }
// The lander's shadow: the sun is half a degree wide, so the edge is soft from high up and sharpens as you come down
float landerShadow(vec3 p, vec2 fc){ if(uLOn<.5) return 1.; vec3 q=(uLM*vec4(p,1.)).xyz*.5+.5; float dist=max((q.z-.5)*400.,0.), pen=max(dist*.0046/14.,.0009); vec2 a=abs(q.xy-.5); if(max(a.x,a.y)>.5+pen||q.z<.46) return 1.;
  return shadowMap(tL,q,pen,.0002,16,ign(fc)*6.283); }
float rockShadow(vec3 p, vec2 fc, out float w){ vec3 q=(uRM*vec4(p,1.)).xyz*.5+.5; vec2 a=abs(q.xy-.5); w=1.-smoothstep(.42,.49,max(a.x,a.y)); if(w<=0.) return 1.; return shadowMap(tR,q,.0007,.00025,6,ign(fc)*6.283); }
// Dust torn up by the engine: no air, so it leaves in flat, fast, straight sheets
float streaks(vec2 d, float r){ vec2 u=d/max(r,.01); float w=uTime*46.;
  float a=vn3(vec3(u*7.,(r-w)*.055)), b=vn3(vec3(u*24.+9.,(r-w*1.35)*.13)), c=vn3(vec3(u*70.,(r-w*1.2)*.05)); return a*.45+b*.3+c*.35; }
float dustAt(vec3 p, float hgt){ if(uDustAmt<.002) return 0.; vec2 d=p.xz-uDust.xz; float r=length(d); if(r>uDustR*3.2) return 0.;
  float e=smoothstep(.3,2.4,r)*exp(-r/uDustR)*smoothstep(3.1,1.6,r/uDustR)*exp(-hgt/(.10+r*.030)); return uDustAmt*e*(.16+pow(smoothstep(.24,.78,streaks(d,r)+uDustAmt*.06),1.6))*4.2; }
vec3 dustCol(vec3 v, float vis){ vis*=uLit*(1.-.93*umbra(uDust)); float g=acos(clamp(dot(uSun,v),-1.,1.)); return vec3(1.,.95,.87)*.105*ESUN*(.42+.6*exp(-g*1.1)+.42*exp(-(3.1416-g)*2.2))*(.10+.90*vis); }
vec3 dusty(vec3 c, vec3 p, vec3 v, float hgt, float vis){ float t=dustAt(p,hgt); if(t<=0.) return c; float a=1.-exp(-t*.55/max(abs(v.y),.24)); return mix(c,dustCol(v,vis),a); }
`;
export const HEIGHT = /* glsl */`
uniform sampler2D hA,hM,hB,hC; uniform vec3 uA,uM;                 // fine maps: centre x, z and half-width
float hs(sampler2D t, float cell, vec2 p){ int n=textureSize(t,0).x; vec2 u=clamp(p/cell+float(n)*.5-.5,vec2(0.),vec2(float(n)-1.001)); ivec2 i=ivec2(u); vec2 f=u-vec2(i); ivec2 e=ivec2(0,1);
  return mix(mix(texelFetch(t,i,0).r,texelFetch(t,i+e.yx,0).r,f.x),mix(texelFetch(t,i+e.xy,0).r,texelFetch(t,i+e.yy,0).r,f.x),f.y); }
float H(vec2 p){ vec2 a=abs(p-uA.xy), m=abs(p-uM.xy); float e=max(a.x,a.y)/uA.z,s;
  if(e<1.){ s=clamp((e-.9)/.1,0.,1.); float h=hs(hA,.5,p-uA.xy); return s>0.?mix(h,hs(hM,4.,p-uM.xy),s):h; }
  e=max(m.x,m.y)/uM.z; if(e<1.){ s=clamp((e-.9)/.1,0.,1.); float h=hs(hM,4.,p-uM.xy); return s>0.?mix(h,hs(hB,16.,p),s):h; }
  e=max(abs(p.x),abs(p.y));
  if(e<8192.){ s=clamp((e/8192.-.9)/.1,0.,1.); float h=hs(hB,16.,p); return s>0.?mix(h,hs(hC,40.,p),s):h; }
  return hs(hC,40.,p); }
`;
export const TERRAIN_V = COMMON + HEIGHT + /* glsl */`
in vec4 node; uniform float uCamH, uN; out vec3 vP; out float vD;
void main(){ vec2 g=position.xz; float s=node.z; vec2 p=node.xy+g*s; float d=length(vec3(p.x-uCam.x,uCamH,p.y-uCam.z)), rng=s*3.;
  float k=clamp((d/rng-.74)/.24,0.,1.); vec2 odd=fract(g*uN*.5)*2./uN; p-=odd*s*k; float h=H(p); vP=vec3(p.x,h,p.y); vec2 q=p-uCam.xz; vD=d; h-=dot(q,q)/(2.*1737400.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p.x,h,p.y,1.); }`;
export const TERRAIN_F = COMMON + /* glsl */`
in vec3 vP; in float vD; out vec4 outC; uniform sampler2D nA,nM,nB,nC,rA,tD; uniform vec3 uA,uM,uOr,uAimC; uniform vec4 uAim;
vec3 dec(vec3 c){ vec2 a=c.xy*2.-1.; a=sign(a)*a*a; return vec3(-a/max(sqrt(max(1.-dot(a,a),.02)),.05),c.z); }   // slopes, sunlight
vec3 lay(sampler2D t, float h, vec2 p){ return dec(texture(t,p/(2.*h)+.5).xyz); }
void main(){ vec2 p=vP.xz, pa=p-uA.xy, pm=p-uM.xy; float ea=max(abs(pa.x),abs(pa.y))/uA.z, em=max(abs(pm.x),abs(pm.y))/uM.z, e=max(abs(p.x),abs(p.y)); vec3 s;
  vec3 a=lay(nA,uA.z,pa), m=lay(nM,uM.z,pm), b=lay(nB,8192.,p), c=lay(nC,20480.,p);
  s=mix(mix(mix(a,m,smoothstep(.918,.992,ea)),b,smoothstep(.918,.991,em)),c,smoothstep(7500.,8100.,e));
  vec3 V=normalize(uCam-vec3(p.x,vP.y,p.y)); float dist=length(uCam-vP);
  // soil texture finer than the maps: three sizes of the same pitted ground, each fading as it gets too small to see
  mat2 R1=mat2(.8,.6,-.6,.8), R2=mat2(.28,.96,-.96,.28); vec3 d1=texture(tD,p/2.3).xyz-.5, d2=texture(tD,R1*p/9.7).xyz-.5, d3=texture(tD,R2*p/61.).xyz-.5;
  vec2 mic=(d1.xy*.95*exp(-dist/45.))+(d2.xy*R1)*.75*exp(-dist/260.)+(d3.xy*R2)*.55*exp(-dist/3200.); s.xy+=mic;
  vec3 n=normalize(vec3(-s.x,1.,-s.y)); float vis=smoothstep(.12,.88,s.z);
  float w=0.,near=rockShadow(vP+n*.03,gl_FragCoord.xy,w), far=ea<.998?smoothstep(.15,.85,texture(rA,pa/(2.*uA.z)+.5).r):1.; vis*=mix(far,near,w)*landerShadow(vP,gl_FragCoord.xy);
  float slope=length(s.xy-mic), al=.118*(1.+.16*(vn(p/310.)-.5)+.2*(vn(p/47.+7.)-.5)+.45*(d1.z*exp(-dist/45.)+d2.z)*.6); al*=1.+.5*smoothstep(.25,.62,slope)+.35*smoothstep(150.,900.,vP.y);
  float og=uOr.z>0.?smoothstep(uOr.z,uOr.z*.35,length((p-uOr.xy)*mat2(.86,.5,-.9,1.55))+(vn(p*1.9)-.5)*2.6+(vn(p*6.)-.5)*1.2):0.;
  float um=umbra(vP); vec3 al3=al*mix(vec3(1.05,1.,.93),vec3(2.1,.98,.34),og*.85);
  vec3 col=moon(n,V,al3,vis*(1.-um)); if(uEk>0.) col=col*fringe(um)+night(vP,n,al3,um);
  col=dusty(col,vP,V,0.,landerShadow(vP,gl_FragCoord.xy));
  if(uRing>0.){ float r=length(p-uRingP), px=max(fwidth(r),.02), L=smoothstep(px*1.6+.10,.10,abs(r-uRingR)); vec2 q=abs(p-uRingP); float cr=smoothstep(px*1.3+.05,.05,min(q.x,q.y))*step(r,uRingR*.32); float pul=.5+.5*sin(uTime*3.); float o=smoothstep(px*1.2+.03,.03,abs(r-uRingR*(1.25+.25*fract(uTime*.6))))*(1.-fract(uTime*.6))*.5; col=mix(col,uRingC*1.5,uRing*clamp(L*.85+cr*.7+o,0.,1.)); }
  if(uAim.z>0.){ vec2 q=abs(p-uAim.xy); float w=uAim.w, px=max(fwidth(p.x)+fwidth(p.y),.02), k=max(q.x,q.y); float cr=smoothstep(px*1.2+.04*w,.04*w,min(q.x,q.y))*step(k,w)*step(w*.28,k); col=mix(col,uAimC*1.8,uAim.z*cr); }
  outC=vec4(col,1.); }`;
export const ROCK_V = COMMON + /* glsl */`out vec3 vP,vN,vO; out float vH; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vO=position*2.+instanceMatrix[3].xyz*.37; vN=normalize(mat3(instanceMatrix)*normal); vH=max(position.y+.25,0.)*length(instanceMatrix[1].xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
export const ROCK_F = COMMON + /* glsl */`in vec3 vP,vN,vO; in float vH; out vec4 outC; uniform sampler2D nA; uniform vec3 uA;
void main(){ vec3 V=normalize(uCam-vP),n=normalize(vN); float e=.09; vec3 q=vO*5.; float a=vn3(q),b=vn3(q*3.1); vec3 g=vec3(vn3(q+vec3(e,0,0)*3.)-a,vn3(q+vec3(0,e,0)*3.)-a,vn3(q+vec3(0,0,e)*3.)-a)+.4*vec3(vn3(q*3.1+vec3(.3,0,0))-b,vn3(q*3.1+vec3(0,.3,0))-b,vn3(q*3.1+vec3(0,0,.3))-b); n=normalize(n-g*1.1);
  vec2 pa=vP.xz-uA.xy; float w,l=max(abs(pa.x),abs(pa.y))<uA.z*.998?smoothstep(.12,.88,texture(nA,pa/(2.*uA.z)+.5).b):1.; float ls=landerShadow(vP,gl_FragCoord.xy), vis=l*ls*rockShadow(vP+n*.05,gl_FragCoord.xy,w);
  float dst=smoothstep(.25,.85,n.y)*.7; vec3 al=mix(vec3(.175,.172,.166)*(.72+.5*a+.2*b),vec3(.122,.117,.109),dst); al*=.55+.45*smoothstep(0.,.22,vH);
  float um=umbra(vP); vec3 col=moon(n,V,al,vis*(1.-um)); if(uEk>0.) col=col*fringe(um)+night(vP,n,al,um);
  outC=vec4(dusty(col,vP,V,vH,ls),1.); }`;
