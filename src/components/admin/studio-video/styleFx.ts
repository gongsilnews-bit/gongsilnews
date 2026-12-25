// [AI 스타일] (2026-12-25 사장님 "AI스타일을 넣어") — 그림체·입자·모션·분할·배경. 모두 회원 PC 안에서 그린다 (서버 AI 안 씀)
//  aiFx.ts 가 색을 다 만든 다음, 획·마스크·애니메이션 앞에서 한 번 더 그린다. 배경·3D 줌은 사람 나누기를 쓴다.
export type StyleCat = "art" | "dust" | "hair" | "move" | "split" | "bg";
export type StyleDef = { id: string; n: number; cat: Exclude<StyleCat, "hair">; label: string; seg?: true; t?: true };
export const STYLES: StyleDef[] = [
  { id: "toon", n: 1, cat: "art", label: "만화" }, { id: "oil", n: 2, cat: "art", label: "유화" }, { id: "water", n: 3, cat: "art", label: "수채화" }, { id: "pencil", n: 4, cat: "art", label: "연필 스케치" },
  { id: "cpencil", n: 5, cat: "art", label: "색연필" }, { id: "pop", n: 6, cat: "art", label: "팝아트" }, { id: "ink", n: 7, cat: "art", label: "수묵화" }, { id: "neon", n: 8, cat: "art", label: "네온 선" }, { id: "pixel", n: 9, cat: "art", label: "픽셀" },
  { id: "space", n: 20, cat: "dust", label: "우주 먼지", t: true }, { id: "spark", n: 21, cat: "dust", label: "반짝이", t: true }, { id: "snow", n: 22, cat: "dust", label: "눈", t: true }, { id: "bokeh", n: 23, cat: "dust", label: "빛망울", t: true },
  { id: "shake", n: 30, cat: "move", label: "화면 흔들기", t: true }, { id: "zoom3d", n: 31, cat: "move", label: "3D 줌", seg: true, t: true }, { id: "breath", n: 32, cat: "move", label: "숨쉬는 줌", t: true }, { id: "sway", n: 33, cat: "move", label: "손에 든 카메라", t: true },
  { id: "sp2", n: 40, cat: "split", label: "두 칸" }, { id: "sp3", n: 41, cat: "split", label: "세 칸" }, { id: "sp4", n: 42, cat: "split", label: "네 칸" }, { id: "mirror", n: 43, cat: "split", label: "거울" }, { id: "sp4c", n: 44, cat: "split", label: "색깔 네 칸" },
  { id: "bgray", n: 50, cat: "bg", label: "배경 흑백", seg: true }, { id: "bblur", n: 51, cat: "bg", label: "배경 흐리게", seg: true }, { id: "bneon", n: 52, cat: "bg", label: "네온 배경", seg: true, t: true }, { id: "bpaint", n: 53, cat: "bg", label: "그림 배경", seg: true }, { id: "bdark", n: 54, cat: "bg", label: "배경 어둡게", seg: true },
];
export type FxStyle = { id: string; k: number; off?: boolean };
export const styleOf = (s?: FxStyle | null) => (s && !s.off && s.k > 0 ? STYLES.find((x) => x.id === s.id) || null : null);

export const F3 = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t, sg; uniform vec2 px; uniform float sid, k, stm, hasSeg;
const vec3 Y=vec3(.299,.587,.114);
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noi(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec3 T(vec2 u){ return texture(t,clamp(u,0.,1.)).rgb; }
vec2 E; float asp;
vec3 kuwa(vec2 u,float r){ // 네 귀퉁이 가운데 가장 고른 쪽 — 붓칠처럼
  vec3 best=vec3(0.); float bv=1e9;
  for(int q=0;q<4;q++){ vec2 s=vec2(q%2==0?-1.:1.,q<2?-1.:1.); vec3 m=vec3(0.),v=vec3(0.); for(int j=0;j<5;j++) for(int i=0;i<5;i++){ vec3 c=T(u+vec2(float(i),float(j))*s*r*.25*E); m+=c; v+=c*c; } m/=25.; v=abs(v/25.-m*m); float w=v.r+v.g+v.b; if(w<bv){ bv=w; best=m; } }
  return best;
}
float edge(vec2 u,float w){ vec2 e=w*E; float a=dot(T(u+vec2(-e.x,-e.y)),Y),b=dot(T(u+vec2(0.,-e.y)),Y),c=dot(T(u+vec2(e.x,-e.y)),Y),d=dot(T(u+vec2(-e.x,0.)),Y),f=dot(T(u+vec2(e.x,0.)),Y),g=dot(T(u+vec2(-e.x,e.y)),Y),h=dot(T(u+vec2(0.,e.y)),Y),i=dot(T(u+vec2(e.x,e.y)),Y); return length(vec2(c+2.*f+i-a-2.*d-g,g+2.*h+i-a-2.*b-c)); }
vec3 satu(vec3 c,float s){ float l=dot(c,Y); return clamp(l+(c-l)*s,0.,1.); }
vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); }
vec3 blur(vec2 u,float r){ vec3 s=vec3(0.); for(int i=0;i<48;i++){ float a=float(i)*2.39996,q=sqrt((float(i)+.5)/48.)*r; s+=T(u+vec2(cos(a),sin(a)*asp)*q); } return s/48.; }
float dots(vec2 g,float n,float sz,float tw){ // 칸마다 한 알
  vec2 i=floor(g*n),f=fract(g*n); float h=hash(i+n); vec2 c=vec2(.2+.6*hash(i+3.1),.2+.6*hash(i+7.7)); float d=length(f-c),b=step(.45,h)*(.5+.5*sin(stm*tw*(1.+h)+h*40.)); return b*exp(-d*d/(sz*sz)); }
void main(){
  asp=px.y/px.x; E=vec2(1./asp,1.)/720.; vec4 s=texture(t,uv); vec3 c=s.rgb,r=c; vec2 u=uv; float A=s.a; vec2 g=vec2(uv.x*asp,uv.y);
  float P=hasSeg>.5?smoothstep(.35,.65,texture(sg,uv).r):0.;
  if(sid<1.5){ vec3 q=kuwa(uv,5.); float l=dot(q,Y),m=(floor(l*5.)+smoothstep(.35,.65,fract(l*5.)))/5.+.04; q*=m/max(l,.03); r=satu(q,1.35)*(1.-smoothstep(.28,.7,edge(uv,1.3))*.88); }
  else if(sid<2.5){ vec3 q=kuwa(uv,9.); float n=noi(vec2(g.x*90.+noi(g*18.)*8.,g.y*320.)); vec2 e=E*2.; float b=dot(kuwa(uv+e,9.)-q,Y); r=satu(q,1.25)*(.94+.12*n)+b*1.6; }
  else if(sid<3.5){ vec2 w=(vec2(noi(g*26.),noi(g*26.+9.))-.5)*E*9.; vec3 q=kuwa(uv+w,10.); float e=smoothstep(.12,.6,edge(uv+w,2.6)); float pa=.93+.07*noi(g*420.)+.04*noi(g*7.); r=mix(satu(q,1.15),vec3(1.),.24)*pa; r*=1.-e*.22; r=mix(r,vec3(.98,.97,.94),smoothstep(.36,.52,max(abs(uv.x-.5),abs(uv.y-.5))+noi(g*9.)*.07-.03)*.75); }
  else if(sid<5.5){ float l=dot(blur(uv,.0025),Y),e=smoothstep(.07,.55,edge(uv,1.)); float h1=noi(vec2((g.x+g.y)*300.,(g.x-g.y)*24.)),h2=noi(vec2((g.x-g.y)*300.,(g.x+g.y)*24.)); float sh=1.-smoothstep(.35,.75,h1)*smoothstep(.72,.22,l)*.6-smoothstep(.4,.8,h2)*smoothstep(.42,.08,l)*.5; float q=clamp(sh*(1.-e*.85),0.,1.)*(.96+.04*noi(g*500.)); r=sid<4.5?vec3(q)*vec3(1.,.99,.965):mix(vec3(1.,.99,.97),satu(kuwa(uv,4.),1.5),.3+.55*(1.-q)+.12*h1)*mix(1.,q,.55); }
  else if(sid<6.5){ vec3 q=kuwa(uv,5.); float l=dot(q,Y); vec3 b=l<.22?vec3(.1,.07,.28):l<.45?vec3(.88,.16,.35):l<.68?vec3(1.,.62,.12):vec3(1.,.93,.55); b=mix(b,clamp(satu(q,2.2)*1.15,0.,1.),.45); vec2 z=mat2(.7071,-.7071,.7071,.7071)*g*95.; float d=length(fract(z)-.5); r=mix(b,b*.45,smoothstep(.06,-.02,d-(1.-l)*.48)*step(l,.75)); r*=1.-smoothstep(.3,.75,edge(uv,1.5))*.9; }
  else if(sid<7.5){ vec2 w=(vec2(noi(g*14.),noi(g*14.+5.))-.5)*E*12.; float l=dot(kuwa(uv+w,8.),Y),e=smoothstep(.12,.55,edge(uv+w*.4,1.8)); float q=smoothstep(.02,.82,l)*.8+.2; q=mix(q,floor(q*5.+noi(g*30.)*.7)/5.,.45); r=vec3(.96,.94,.88)*clamp(q*(1.-e*.7),0.08,1.)*(.95+.05*noi(g*300.)); r=mix(r,r*satu(c,.9)*1.25,.13); }
  else if(sid<8.5){ float e=smoothstep(.14,.6,edge(uv,1.4)),b=smoothstep(.1,.9,edge(uv,4.)); vec3 h=hue(uv.x*.45+uv.y*.25+dot(c,Y)*.5+.45); r=c*.13+h*b*.42+mix(h,vec3(1.),.35)*e; }
  else if(sid<9.5){ float n=90.; vec2 q=(floor(vec2(uv.x*asp,uv.y)*n)+.5)/n; q.x/=asp; vec3 z=vec3(0.); for(int j=0;j<4;j++) for(int i=0;i<4;i++) z+=T(q+(vec2(float(i),float(j))-1.5)/4./n*vec2(1./asp,1.)); z/=16.; r=satu(floor(z*9.+.5)/9.,1.2); }
  else if(sid<20.5){ vec3 a=vec3(0.); for(int i=0;i<4;i++){ float f=float(i); vec2 q=g+vec2(stm*(.008+.006*f),-stm*(.004+.003*f)); a+=mix(vec3(.6,.75,1.),vec3(1.,.7,.95),hash(vec2(f,2.)))*dots(q,9.+f*7.,.05+.01*f,2.)*(1.1-f*.15); } float n=noi(g*2.2+stm*.05)*noi(g*4.5-stm*.04+3.); r=c*(1.-.28)+vec3(.35,.18,.62)*n*.75+a*1.5; }
  else if(sid<21.5){ vec3 a=vec3(0.); for(int i=0;i<3;i++){ float n=6.+float(i)*4.; vec2 z=g*n+vec2(float(i)*3.3,0.); vec2 q=floor(z),f=fract(z)-vec2(.25+.5*hash(q+1.7),.25+.5*hash(q+4.4)); float h=hash(q+n),w=pow(max(0.,sin(stm*(1.6+h*1.6)+h*50.)),6.)*step(.62,h); float st=exp(-abs(f.x)*38.)*exp(-abs(f.y)*7.)+exp(-abs(f.y)*38.)*exp(-abs(f.x)*7.)+exp(-dot(f,f)*420.); a+=mix(vec3(1.,.95,.8),vec3(1.),h)*st*w; } r=1.-(1.-c)*(1.-clamp(a*1.2,0.,1.)); }
  else if(sid<22.5){ float a=0.; for(int i=0;i<5;i++){ float f=float(i),n=15.-f*2.4; vec2 z=vec2(g.x+sin(stm*.7+f*2.+g.y*3.)*.03,g.y-stm*(.07+.035*f))*n+f*5.; vec2 q=floor(z),w=fract(z)-vec2(.3+.4*hash(q),.3+.4*hash(q+9.)); a+=smoothstep(.13,.04,length(w))*step(.5,hash(q+3.))*(.55+.12*f); } r=mix(c,vec3(1.),clamp(a,0.,1.)*.92); }
  else if(sid<23.5){ vec3 a=vec3(0.); for(int i=0;i<3;i++){ float f=float(i),n=2.6+f*1.5; vec2 z=(g+vec2(sin(stm*.2+f)*.05,-stm*.025*(1.+f*.5)))*n+f*7.; vec2 q=floor(z),w=fract(z)-vec2(.35+.3*hash(q),.35+.3*hash(q+5.)); float h=hash(q+2.),R=.16+.16*h,d=length(w); a+=mix(vec3(1.,.72,.4),mix(vec3(1.,.5,.7),vec3(.6,.75,1.),h),hash(q+8.))*(smoothstep(R,R-.03,d)*.32+smoothstep(.035,.0,abs(d-R+.02))*.2)*step(.4,h)*(.6+.4*sin(stm*1.3+h*30.)); } r=1.-(1.-c)*(1.-clamp(a,0.,1.)); }
  else if(sid<30.5){ float f=floor(stm*14.); vec2 d=(vec2(hash(vec2(f,1.)),hash(vec2(f,2.)))-.5)*.035*k; vec2 q=(uv-.5)*(1.-.05*k)+.5+d; vec4 z=texture(t,q); float e=.004*k; r=vec3(T(q+vec2(e,0.)).r,z.g,T(q-vec2(e,0.)).b); A=z.a; c=r; }
  else if(sid<31.5){ float w=.5-.5*cos(stm*1.1),zb=1.+.05*k*w,zp=1.+.2*k*w; vec2 m=vec2(.5,.55),up=(uv-m)/zp+m,ub=(uv-m)/zb+m; float a=hasSeg>.5?smoothstep(.4,.6,texture(sg,up).r):0.; vec3 b=mix(T(ub),blur(ub,.006*k),w); r=mix(b,T(up),a); A=mix(texture(t,ub).a,texture(t,up).a,a); c=r; }
  else if(sid<33.5){ vec2 q; if(sid<32.5) q=(uv-.5)/(1.+.14*k*(.5-.5*cos(stm*1.6)))+.5; else { float a=sin(stm*.9)*.012*k; vec2 d=(uv-.5)*vec2(asp,1.)*(1.-.07*k); d=mat2(cos(a),sin(a),-sin(a),cos(a))*d; q=d/vec2(asp,1.)+.5+vec2(sin(stm*1.3)+.5*sin(stm*2.9+1.),cos(stm*1.1)+.5*sin(stm*3.3))*.011*k; } r=T(q); A=texture(t,q).a; c=r; }
  else if(sid<44.5){ vec2 q=uv; vec3 m=vec3(1.); float ln=1.;
    if(sid<40.5){ q.x=fract(uv.x*2.)*.5+.25; ln=smoothstep(.0015,.003,abs(uv.x-.5)); } else if(sid<41.5){ q.x=(fract(uv.x*3.)+1.)/3.; ln=smoothstep(.0015,.003,min(abs(uv.x-.3333),abs(uv.x-.6667))); }
    else if(sid<43.5&&sid>42.5) q.x=.5-abs(uv.x-.5); else { q=fract(uv*2.); vec2 e=abs(uv-.5); ln=smoothstep(.0015,.003,min(e.x,e.y/asp)); }
    r=T(q); A=texture(t,q).a; if(sid>43.5){ float l=dot(r,Y); vec2 i=floor(uv*2.); vec3 a=i.x+i.y*2.<.5?vec3(1.,.25,.5):i.x+i.y*2.<1.5?vec3(.2,.75,1.):i.x+i.y*2.<2.5?vec3(1.,.78,.1):vec3(.35,.9,.45); r=mix(r,l<.5?a*l*2.*.95+vec3(.05,.02,.12):mix(a,vec3(1.),(l-.5)*2.),k); } r*=ln; c=r; }
  else if(hasSeg>.5){ vec3 b;
    if(sid<50.5) b=vec3(dot(c,Y)); else if(sid<51.5) b=blur(uv,.03*k); else if(sid<52.5){ float l=dot(c,Y); b=l*mix(vec3(.1,.75,1.),vec3(1.,.15,.75),smoothstep(.2,.8,uv.x+.15*sin(stm*.8)))*1.5+vec3(.05,.0,.12); } else if(sid<53.5) b=satu(kuwa(uv,10.),1.4)*(.95+.1*noi(vec2(g.x*90.,g.y*300.))); else b=c*.28;
    r=mix(b,c,P); }
  o=vec4(clamp(mix(c,r,k),0.,1.),A);
}`;
