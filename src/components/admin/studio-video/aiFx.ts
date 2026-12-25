"use client";

// 화면 효과 그리기 (2026-12-25 사장님 "다 적용해줘") — 배경 제거(사람 나누기)·붓·획·머리 색·피부·재조명·여러 마스크
//  한 칸을 받아 WebGL 로 그린다. 미리보기(FxView)·웹 굽기·앱 굽기(bakeFx)가 모두 이 그림을 써서 완성 영상 = 미리보기.
//  사람 나누기는 회원 PC 안에서만 (MediaPipe selfie_multiclass — 0 배경 · 1 머리카락 · 2 몸 피부 · 3 얼굴 피부 · 4 옷 · 5 그 밖)
import type { Adjust, Clip, Layer, Project, VideoBridge } from "./types";
import { adjMatrix, clipOrder, curveTab, flatten, hasCurve, layerRange, sourceTimeAt, srcSpeed } from "./timeline";
import { mpLoad } from "./camFx";
import { F3, styleOf } from "./styleFx";
import { cubeText, gradeFlat, gradeLut, gradeMask, gradeOn, gradeTime, spatialAt, type Grade } from "./grade";
import { animDur, animHas, animMat, animPar, mixOf } from "./clipAnim";
import {
  alphaOn, bodyOn, cutOn, drawStrokes, fixOn, hairOn, hasFx, keyOn, keyRow, keyTS, LIGHTS, lightOn, lineOn, maskAt, maskCanvas, masksOf, pxOn, segOn, SPD_FX, spdK, spdOn, skinAll, skinMat, timeOn,
  type ClipFx,
} from "./clipFx";

type Seg = import("@mediapipe/tasks-vision").ImageSegmenter;
let segP: Promise<Seg | null> | null = null, seg: Seg | null = null;
export let aiFxError = "";
/** 사람 나누기 모델 — 처음 쓸 때 한 번만 */
export function loadPeople(): Promise<Seg | null> {
  if (!segP) segP = mpLoad(async () => {
    const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const fs = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
    const make = (delegate: "GPU" | "CPU") => ImageSegmenter.createFromOptions(fs, {
      baseOptions: { modelAssetPath: "/mediapipe/selfie_multiclass_256x256.tflite", delegate }, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false,
    });
    return await make("GPU").catch(() => make("CPU"));
  }).then((s) => { seg = s; aiFxError = ""; return s; }, (e) => { aiFxError = String((e as Error)?.message || e); segP = null; return null; });
  return segP;
}
/** 이 효과를 그릴 준비 (모델·글꼴) */
export async function fxReady(fx?: ClipFx | null) { if (segOn(fx)) return Boolean(await loadPeople()); return true; }

/** 사람 나눈 결과 — rgba = 사람 · 머리카락 · 얼굴 피부 · 몸 피부 */
export type SegOut = { w: number; h: number; d: Uint8Array; face: [number, number, number] | null; body: [number, number, number] | null };
let segCv: HTMLCanvasElement | null = null;
export function segment(src: CanvasImageSource, prev?: SegOut | null): SegOut | null {
  if (!seg) return null;
  if (!segCv) { segCv = document.createElement("canvas"); segCv.width = segCv.height = 256; }
  const g = segCv.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(src, 0, 0, 256, 256);
  let out: SegOut | null = null;
  seg.segment(segCv, (res) => {
    const m = res.confidenceMasks;
    if (!m || m.length < 4) return;
    const w = m[0].width, h = m[0].height, a = [0, 1, 2, 3].map((i) => m[i].getAsFloat32Array()), d = new Uint8Array(w * h * 4);
    const p = prev && prev.w === w && prev.h === h ? prev.d : null;
    const acc = [[0, 0, 0], [0, 0, 0]];
    for (let i = 0, j = 0; i < w * h; i++, j += 4) {
      const v = [(1 - a[0][i]) * 255, a[1][i] * 255, a[3][i] * 255, a[2][i] * 255];
      for (let c = 0; c < 4; c++) d[j + c] = p ? p[j + c] * 0.35 + v[c] * 0.65 : v[c];
      if (v[2] > 128) { acc[0][0] += i % w; acc[0][1] += (i / w) | 0; acc[0][2]++; }
      if (v[0] > 128) { acc[1][0] += i % w; acc[1][1] += (i / w) | 0; acc[1][2]++; }
    }
    const mid = (q: number[]): [number, number, number] | null => (q[2] > w * h * 0.0008 ? [q[0] / q[2] / w, q[1] / q[2] / h, q[2] / (w * h)] : null);
    out = { w, h, d, face: mid(acc[0]), body: mid(acc[1]) };
  });
  return out;
}

const VS = `#version 300 es
in vec2 p; out vec2 uv; uniform float flip; void main(){ uv = p*.5+.5; if(flip>.5) uv.y = 1.-uv.y; gl_Position = vec4(p,0.,1.); }`;
// 1단계 — 색과 투명 (곱하지 않은 색). 그림의 맨 위 줄 = uv.y 0
const F1 = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D src, sg, fix; uniform vec2 px; uniform float hasSeg, hasFix, fixBase, lod, srcA;
uniform vec4 skin, skin2, body; uniform mat3 skM, boM; uniform vec3 skO, boO;
uniform vec4 hair; uniform float cut;
uniform float hasKey; uniform vec4 kr, kts, kx; uniform vec3 ku;
uniform vec4 L[3]; uniform vec3 LC[3]; uniform vec3 amb; uniform vec4 rim; uniform vec3 rimC; uniform float lk;
uniform mat3 adjM; uniform vec3 adjO;
uniform highp sampler3D gl3; uniform sampler2D gmk; uniform float hasG, gN, hasGm, gt; uniform vec4 gs;
float gh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
const vec3 Y = vec3(.299,.587,.114);
vec4 segAt(vec2 u, vec3 c){ // 색이 비슷한 이웃만 모아 가장자리를 화면에 맞춘다
  vec4 s=vec4(0.); float w=0.;
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 q=u+vec2(x,y)/256.; vec3 d=textureLod(src,q,max(0.,lod-2.)).rgb-c; float k=exp(-dot(d,d)*60.-float(x*x+y*y)*.18); s+=texture(sg,q)*k; w+=k; }
  return s/max(w,1e-4);
}
float keyA(vec2 u){ vec3 c=texture(src,u).rgb; return clamp((kts.x-dot(kr.rgb,c)-kr.a)/kts.y,0.,1.); }
vec3 blurN(vec2 u, vec3 c, float r){ vec3 s=c; float w=1.; for(int i=0;i<20;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.5)/20.)*r; vec3 d=textureLod(src,u+vec2(cos(a),sin(a))*q*vec2(1.,px.x>0.?px.y/px.x:1.),max(0.,lod-3.)).rgb; vec3 e=d-c; float k=exp(-dot(e,e)*28.); s+=d*k; w+=k; } return s/w; }
void main(){
  vec4 s0=texture(src,uv); vec3 c0=s0.a>0.?s0.rgb/s0.a:s0.rgb; vec3 c=c0; float a=srcA>.5?s0.a:1.;
  vec4 m=hasSeg>.5?segAt(uv,c0):vec4(0.);
  float person=smoothstep(.35,.65,m.r), hm=smoothstep(.3,.7,m.g), fm=smoothstep(.35,.75,m.b), bm=smoothstep(.35,.75,m.a);
  if(fm>.003 && skin.x+skin.y+skin.z+skin.w+skin2.x+skin2.y>0.){
    vec3 n=blurN(uv,c0,.010), f=textureLod(src,uv,lod).rgb;
    vec3 k=mix(c,n,skin.x*.9); float dl=dot(k-f,Y);
    k+= max(0.,-dl)*step(-.16,dl)*skin.z*.7;            // 잡티 — 둘레보다 조금 어두운 점
    float d2=dot(c-n,Y); k+= max(0.,-d2)*skin.w*.8*(1.-skin.x*.9); // 주름 — 가는 어두운 선
    k+= (vec3(dot(f,Y))+ (textureLod(src,uv,lod+1.5).rgb-vec3(dot(textureLod(src,uv,lod+1.5).rgb,Y))) - f)*skin2.x*.45; // 고르게
    k = skM*k+skO; k+= pow(max(0.,dot(k,Y)),3.)*skin2.y*.28;
    c=mix(c,clamp(k,0.,1.),fm);
  }
  if(bm>.003 && body.x+body.y>0.){ vec3 k=mix(c,blurN(uv,c0,.010),body.x*.9); c=mix(c,clamp(boM*k+boO,0.,1.),bm); }
  if(hair.a>0. && hm>.003){ float l=dot(c,Y), t=dot(hair.rgb,Y); float l2=pow(max(l,0.),mix(1.,.62,t))*mix(.95,1.35,t)+t*.05; vec3 k=mix(hair.rgb*(l2/max(t,.08)),vec3(l2),l2*.35); c=mix(c,clamp(k,0.,1.),hm*hair.a); }
  if(lk>0.){
    vec3 k=c*mix(vec3(1.),amb,lk); float l=dot(c,Y); vec3 add=vec3(0.); float asp=px.y/px.x;
    for(int i=0;i<3;i++){ if(L[i].w<=0.) continue; vec2 d=uv-L[i].xy; d.x*=min(asp,1.8); float q=exp(-dot(d,d)/(L[i].z*L[i].z)*1.6); add+=LC[i]*q*L[i].w*(.28+.9*l); }
    if(rim.z>0.){ vec2 e=vec2(3./256.); vec2 gd=vec2(texture(sg,uv+vec2(e.x,0.)).r-texture(sg,uv-vec2(e.x,0.)).r, texture(sg,uv+vec2(0.,e.y)).r-texture(sg,uv-vec2(0.,e.y)).r); add+=rimC*max(0.,dot(-gd,rim.xy))*rim.z*person*(.35+l); }
    c=1.-(1.-clamp(k,0.,1.))*(1.-clamp(add*lk,0.,1.));
  }
  c=adjM*c+adjO;
  if(hasG>.5){ // 색 조정 (grade.ts) — 선명하게·선명도 → 색표 → 비네트·입자
    vec3 k=c; float asp=px.y/px.x;
    if(gs.x>0.){ vec2 e=vec2(1./px.y,1./px.x)*max(1.,px.x/900.); vec3 n=(texture(src,uv+vec2(e.x,0.)).rgb+texture(src,uv-vec2(e.x,0.)).rgb+texture(src,uv+vec2(0.,e.y)).rgb+texture(src,uv-vec2(0.,e.y)).rgb)*.25; k+=(texture(src,uv).rgb-n)*gs.x*3.; }
    if(gs.y>0.){ vec3 n=vec3(0.); for(int i=0;i<24;i++){ float a=float(i)*2.39996,q=sqrt((float(i)+.5)/24.)*.03; n+=textureLod(src,uv+vec2(cos(a),sin(a)*asp)*q,max(0.,lod-3.)).rgb; } float d=dot(texture(src,uv).rgb-n/24.,Y),l=dot(c,Y); k+=clamp(d,-.25,.25)*gs.y*.9*(.35+2.6*l*(1.-l)); }
    k=texture(gl3,clamp(k,0.,1.)*((gN-1.)/gN)+.5/gN).rgb;
    if(gs.w!=0.){ vec2 d=(uv-.5)*vec2(min(asp,1.4),min(1./asp,1.4)); float v=smoothstep(.22,.82,length(d)); k=gs.w>0.?k*(1.-v*gs.w*.85):mix(k,vec3(1.),v*-gs.w*.7); }
    if(gs.z>0.){ vec2 p=floor(uv*vec2(asp,1.)*(asp<1.?1080./asp:1080.)/1.4); float n=(gh(p+gt)+gh(p+gt+71.)-1.),l=dot(k,Y); k+=n*gs.z*.22*(.35+2.*l*(1.-l)); }
    c=mix(c,k,hasGm>.5?texture(gmk,uv).a:1.);
  }
  float sh=0.;
  if(hasKey>.5){
    float ka=keyA(uv);
    if(kx.y>0.){ float s=ka,w=1.; for(int i=0;i<12;i++){ float t=float(i)*2.39996,q=sqrt((float(i)+.5)/12.)*kx.y; s+=keyA(uv+vec2(cos(t),sin(t))*q*vec2(1.,px.y/px.x)); w+=1.; } s/=w; ka=mix(ka,min(ka,smoothstep(.5,1.,s)),1.); }
    if(kx.z>0.) ka=smoothstep(kx.z*.8,1.,ka);
    if(kx.w>0.){ float p=clamp(dot(kr.rgb,c)+kr.a,0.,1.); c-=ku*p*kx.w; }
    if(kx.x>0.) sh=(1.-ka)*clamp((kts.z-dot(c0,Y))/max(kts.z,.05)*1.4,0.,1.)*kx.x;
    a*=ka;
  }
  if(cut>.5||hasFix>.5){
    float b=cut>.5?person:fixBase;
    if(hasFix>.5){ vec4 q=texture(fix,uv); b=max(b,q.r); b*=1.-q.g; }
    a*=b; sh*=b;
  }
  float A=a+sh*(1.-a); o=vec4(clamp(c,0.,1.)*(A>0.?a/A:1.),A);
}`;
// 2단계 — 획·마스크 (미리 곱한 색으로)
const F2 = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t, mk; uniform vec2 px; uniform float hasMk, st, lw, lo, raw, se, sk, stm; uniform vec3 lc;
uniform mat3 H; uniform float an, mir, grid; uniform vec4 bl, g1, g2, wv, wp, st4; uniform vec4 ed;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float noi(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float A(vec2 u){ return u.x<0.||u.y<0.||u.x>1.||u.y>1.?0.:texture(t,u).a; }
vec2 asp;
float dil(vec2 u,float r){ float m=A(u); for(int i=0;i<24;i++){ float a=float(i)*.261799; vec2 d=vec2(cos(a),sin(a))*asp; m=max(m,max(A(u+d*r),A(u+d*r*.55))); } return m; }
float avg(vec2 u,float r){ float m=0.; for(int i=0;i<40;i++){ float a=float(i)*2.39996,q=sqrt((float(i)+.5)/40.)*r; m+=A(u+vec2(cos(a),sin(a))*asp*q); } return m/40.; }
vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); }
// 속도 효과 — 1 플래시 · 2 흐림 흔들기 · 3 페이드 흐림 · 4 레트로 · 5 무지개
vec4 spd(vec2 u){
  if(se<.5||sk<=0.) return texture(t,u);
  vec4 c=vec4(0.);
  if(se<1.5){ c=texture(t,u); c.rgb=mix(c.rgb,vec3(1.),sk*.92); }
  else if(se<2.5){ vec2 d=vec2(sin(stm*61.),cos(stm*47.))*.022*sk; u=(u-.5)*(1.-.05*sk)+.5+d; vec2 q=vec2(cos(stm*39.),sin(stm*39.))*.03*sk; for(int i=0;i<13;i++) c+=texture(t,u+q*(float(i)/12.-.5)); c/=13.; }
  else if(se<3.5){ for(int i=0;i<40;i++){ float a=float(i)*2.39996,q=sqrt((float(i)+.5)/40.)*.035*sk; c+=texture(t,u+vec2(cos(a),sin(a)*px.y/px.x)*q); } c/=40.; c.rgb*=1.-.4*sk; }
  else if(se<4.5){ float d=.014*sk; c=vec4(texture(t,u+vec2(d,0.)).r,texture(t,u).g,texture(t,u-vec2(d,0.)).b,texture(t,u).a); float l=dot(c.rgb,vec3(.299,.587,.114)); c.rgb=mix(c.rgb,l*vec3(1.12,.95,.72)+.03,sk*.75); c.rgb+=(hash(u*700.+stm)-.5)*.16*sk; c.rgb*=1.-.14*sk*step(.5,fract(u.y*160.)); }
  else { float d=.01*sk; c=vec4(texture(t,u+vec2(d,0.)).r,texture(t,u).g,texture(t,u-vec2(d,0.)).b,texture(t,u).a); vec3 h=hue(u.x*.8+u.y*.35+stm*.6); c.rgb=mix(c.rgb,1.-(1.-c.rgb)*(1.-h*.7),sk*.8); }
  return vec4(clamp(c.rgb,0.,1.),c.a);
}
// 애니메이션 (clipAnim.ts 의 값 그대로) — 한 자리의 색·투명
vec4 one(vec2 u){
  if(st4.x>1.){
    float c=st4.y<.5?u.x:u.y;
    if(st4.w<.5){ float s=mod(floor(c*st4.x),2.)<.5?1.:-1.; if(st4.y<.5) u.y+=s*st4.z; else u.x+=s*st4.z; }
    else { float q=c<.5?c+st4.z:c-st4.z; if((c<.5)!=(q<.5)) return vec4(0.); if(st4.y<.5) u.x=q; else u.y=q; }
  }
  vec3 h=H*vec3(u,1.); u=h.xy/(abs(h.z)<1e-5?1e-5:h.z);
  if(h.z<0.) return vec4(0.);
  if(grid>1.) u=fract(u*grid);
  if(abs(wv.y)>.001){ vec2 d=(u-.5)*vec2(px.y/px.x,1.); float a=wv.y*pow(max(0.,1.-length(d)*1.2),2.),s=sin(a),k=cos(a); d=mat2(k,s,-s,k)*d; u=d/vec2(px.y/px.x,1.)+.5; }
  if(wv.x>0.){ u.x+=sin(u.y*17.+stm*11.)*wv.x; u.y+=sin(u.x*13.+stm*9.)*wv.x*.6; }
  if(g1.y>0.){ float b=floor(u.y*14.),n=floor(stm*15.),q=hash(vec2(b,n)); u.x+=(hash(vec2(b*3.1,n+7.))-.5)*g1.y*step(.45,q); }
  if(g2.w>0.){ vec2 q=vec2(g2.w,g2.w*px.y/px.x); u=(floor((u-.5)/q)+.5)*q+.5; }
  float a=1.;
  if(mir>.5) u=1.-abs(mod(u,2.)-1.);
  else { vec2 w=max(fwidth(u),vec2(1e-5)); if(w.x>.3||w.y>.3) w=vec2(.002); vec2 e=min(u,1.-u)/w+.5; a=clamp(min(e.x,e.y),0.,1.); u=clamp(u,0.,1.); }
  vec4 c;
  if(g1.x>0.) c=vec4(spd(u+vec2(g1.x,0.)).r,spd(u).g,spd(u-vec2(g1.x,0.)).b,spd(u).a); else c=spd(u);
  c.a*=a; return c;
}
// 가림 — 안쪽이 + (진행 p)
float wipe(vec2 u,float p,out float k){
  vec2 q=(u-.5)*vec2(px.y/px.x,1.); float R=length(vec2(px.y/px.x,1.))*.5; k=1.;
  if(wp.x<1.5){ vec2 d=vec2(cos(wp.w),sin(wp.w)); return p-(dot(u-.5,d)/(abs(d.x)+abs(d.y))+.5); }
  if(wp.x<2.5) return p*R*1.02-length(q);
  if(wp.x<3.5){ float s=p*p*R*2.6+1e-4; vec2 h=vec2(q.x,-q.y+.12*s)/s*1.15; float v=pow(dot(h,h)-1.,3.)-h.x*h.x*h.y*h.y*h.y; return -sign(v)*pow(abs(v),.3333)*s*.22; }
  if(wp.x<4.5){ float a=atan(q.x,-q.y),s=abs(mod(a+.62832,1.25664)-.62832); float g=length(q)*(cos(s)+sin(s)*1.9); return p*R*2.8-g; }
  if(wp.x<5.5) return p*(px.y/px.x+1.)*.5*1.02-(abs(q.x)+abs(q.y));
  if(wp.x<6.5) return (p-fract(u.x*8.))/8.;
  if(wp.x<7.5) return (p-fract(atan(q.x,-q.y)/6.28318+1.))*max(.05,length(q));
  if(wp.x<8.5) return p*.5-abs(u.x-.5);
  if(wp.x<9.5) return p*.5-abs(u.y-.5);
  if(wp.x<10.5){ vec2 g=floor(u*vec2(8.,max(2.,floor(8.*px.x/px.y+.5)))); return p-hash(g)*.88-.0001; }
  if(wp.x<11.5){ float n=noi(q*5.)*.6+noi(q*13.+4.)*.28+noi(q*33.)*.12; return (p*1.5-.25)-n; }
  if(wp.x<12.5) return p*1.2-.1-(u.x+(noi(vec2(u.y*9.,2.))-.5)*.14+(noi(vec2(u.y*50.,5.))-.5)*.03);
  return p-(floor(u.x*8.)/8.*.6+u.y*.4);
}
vec4 pic(vec2 u){
  if(an<.5) return spd(u);
  vec4 c=vec4(0.);
  if(bl.x!=0.||bl.y!=0.||bl.z>0.||bl.w>0.){
    float j=(hash(u*911.)-.5)/28.;
    for(int i=0;i<28;i++){ float q=float(i)/27.-.5+j,a=float(i)*2.39996,r=sqrt((float(i)+.5)/28.)*bl.w; vec4 s=one(u+bl.xy*q+(u-.5)*bl.z*q+vec2(cos(a),sin(a)*px.y/px.x)*r); c+=vec4(s.rgb*s.a,s.a); }
    c/=28.; if(c.a>0.) c.rgb/=c.a;
  } else c=one(u);
  float l=dot(c.rgb,vec3(.299,.587,.114)); c.rgb=mix(c.rgb,vec3(l),g2.y); c.rgb=mix(c.rgb,1.-c.rgb,wv.w); c.rgb=mix(c.rgb,vec3(1.),g1.z); c.rgb*=1.-g1.w;
  if(g2.z>0.) c.a*=smoothstep(0.,.08,hash(floor(u*vec2(px.y,px.x)/3.)+3.)*1.08-g2.z);
  if(wp.x>.5){ float k; float d=wipe(u,wp.y,k); c.a*=wp.y>=1.?1.:wp.y<=0.?0.:smoothstep(-max(wp.z,.0015),0.,d); if(ed.w>0.&&wp.y<1.) { float g=exp(-abs(d)*42.)*ed.w*smoothstep(0.,.08,wp.y)*smoothstep(1.,.9,wp.y); c.rgb=mix(c.rgb,vec3(0.),1.-step(.001,c.a)); c.rgb=c.rgb*c.a+ed.rgb*g+vec3(1.)*pow(min(g,1.),5.)*.6; c.a=max(c.a,min(1.,g)); c.rgb=min(c.rgb/max(c.a,.001),vec3(1.)); } }
  c.a*=g2.x; return c;
}
void main(){
  vec4 c=pic(uv); if(raw>.5){ o=vec4(c.rgb,1.); return; }
  asp=vec2(1.,px.y/px.x); vec4 r=vec4(c.rgb*c.a,c.a);
  if(st>.5){
    float a=0.; vec3 k=lc;
    vec2 g=uv*px/px.y;
    if(st<1.5) a=dil(uv,lw);
    else if(st<2.5){ a=dil(uv,lw*(1.15+.5*noi(g*26.))); k*=.93+.07*noi(g*120.); }
    else if(st<3.5){ float e=dil(uv,lw*.45); float gl=avg(uv,lw*4.); a=max(e,smoothstep(0.,.6,gl)*.85); k=mix(lc,vec3(1.),e*.65); }
    else if(st<4.5) a=smoothstep(0.,.75,avg(uv,lw*4.5))*.95;
    else if(st<5.5) a=dil(uv+(vec2(noi(g*14.),noi(g*14.+7.))-.5)*lw*1.6,lw*(.55+.9*noi(g*9.+3.)));
    else a=dil(uv,lw)*(1.-dil(uv,lw*.35))*smoothstep(.38,.46,abs(fract((g.x+g.y)*(.55/max(lw,.002)*.18))-.5)*2.);
    a*=lo; r=r+vec4(k*a,a)*(1.-r.a);
  }
  if(hasMk>.5) r*=texture(mk,uv).a;
  o=r;
}`;

type GL = WebGL2RenderingContext;
let G: { gl: GL; cv: HTMLCanvasElement; p1: WebGLProgram; p2: WebGLProgram; p3?: WebGLProgram; prog: (f: string) => WebGLProgram; tex: Record<string, WebGLTexture>; fb: WebGLFramebuffer; fw: number; fh: number; loc: Map<string, WebGLUniformLocation | null> } | null = null;
let gradeKey = "";
const gradeMemo = new Map<string, Float32Array>();
function engine() {
  if (G && !G.gl.isContextLost()) return G;
  const cv = document.createElement("canvas"), gl = cv.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const prog = (f: string) => {
    const p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]] as const) { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error("화면 효과: " + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
    return p;
  };
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex: Record<string, WebGLTexture> = {};
  for (const k of ["src", "sg", "fix", "mk", "mid", "gmk", "sty"]) {
    tex[k] = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex[k]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, k === "src" ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  tex.gl3 = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_3D, tex.gl3);
  for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, q, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gradeKey = "";
  G = { gl, cv, p1: prog(F1), p2: prog(F2), prog, tex, fb: gl.createFramebuffer()!, fw: 0, fh: 0, loc: new Map() };
  return G;
}
const rgb = (h: string) => { const n = parseInt(String(h || "#fff").replace("#", "").padEnd(6, "0").slice(0, 6), 16) || 0; return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const hueTurn = (c: number[], t: number) => { const a = t * Math.PI * 2, s = Math.sin(a), k = Math.cos(a), q = (1 - k) / 3, r = Math.sqrt(1 / 3) * s; const m = [[k + q, q - r, q + r], [q + r, k + q, q - r], [q - r, q + r, k + q]]; return m.map((x) => Math.max(0, Math.min(1, x[0] * c[0] + x[1] * c[1] + x[2] * c[2]))); };
const col = (m: number[][]) => new Float32Array([m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]]);
const c100 = (v?: number) => Math.max(0, Math.min(1, (v || 0) / 100));

/** 화면 하나가 이어서 쓰는 것 (앞 칸 사람 자리·붓 그림) */
export type FxState = { seg?: SegOut | null; at?: number; fixK?: string; fixCv?: HTMLCanvasElement; snap?: HTMLCanvasElement };
/**
 * 한 칸 그리기 — 돌려주는 캔버스는 다음 그리기 때 바뀐다 (바로 옮겨 그릴 것)
 *  tau = 나타난 때부터 초 · raw = 투명을 무시한 색만 (굽기 색 칸) · keepSeg = 앞에서 나눈 결과를 그대로 (미리보기에서 건너뛸 때)
 */
export function fxDraw(st: FxState, src: TexImageSource & CanvasImageSource, w: number, h: number, fx: ClipFx | undefined | null, adj: Adjust | undefined | null, tau: number, o: { srcAlpha?: boolean; raw?: boolean; keepSeg?: boolean } = {}): HTMLCanvasElement | null {
  const E = engine();
  if (!E) return null;
  const { gl, cv, tex } = E;
  if (src instanceof HTMLVideoElement && segOn(fx)) { // 같은 칸으로 사람도 찾고 그리게 한 번 떠 둔다
    const c = (st.snap ||= document.createElement("canvas")), k = Math.min(1, 1920 / Math.max(src.videoWidth, src.videoHeight, 1)), sw0 = Math.max(2, Math.round(src.videoWidth * k)), sh0 = Math.max(2, Math.round(src.videoHeight * k));
    if (c.width !== sw0 || c.height !== sh0) { c.width = sw0; c.height = sh0; }
    const g = c.getContext("2d")!; g.globalCompositeOperation = "copy"; g.drawImage(src, 0, 0, sw0, sh0); src = c;
  }
  w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
  if (segOn(fx) && !(o.keepSeg && st.seg)) { const near = st.seg && st.at !== undefined && Math.abs(tau - st.at) < 0.12; st.seg = segment(src, near ? st.seg : null) || st.seg; st.at = tau; }
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const up = (k: string, unit: number, s: TexImageSource | SegOut) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[k]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, k === "src");
    if ("d" in s) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s.w, s.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, s.d); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s);
  };
  const sw = (src as HTMLVideoElement).videoWidth || (src as HTMLImageElement).naturalWidth || (src as HTMLCanvasElement).width || w;
  up("src", 0, src); gl.generateMipmap(gl.TEXTURE_2D);
  if (st.seg) up("sg", 1, st.seg);
  if (E.fw !== w || E.fh !== h) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex.mid); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); E.fw = w; E.fh = h; }
  const fix = fixOn(fx);
  if (fix) {
    const k = JSON.stringify([fix.p, w, h]);
    if (st.fixK !== k) {
      const mk = (m: "keep" | "erase") => { const c = document.createElement("canvas"); c.width = Math.min(1280, w); c.height = Math.round((c.width * h) / w); drawStrokes(c.getContext("2d")!, fix.p, c.width, c.height, m); return c; };
      const a = mk("keep"), b = mk("erase"), g = a.getContext("2d")!, out = document.createElement("canvas"), q = out.getContext("2d")!;
      out.width = a.width; out.height = a.height;
      q.fillStyle = "#000"; q.fillRect(0, 0, out.width, out.height); q.globalCompositeOperation = "lighter";
      g.globalCompositeOperation = "source-in"; g.fillStyle = "#f00"; g.fillRect(0, 0, a.width, a.height); q.drawImage(a, 0, 0);
      const g2 = b.getContext("2d")!; g2.globalCompositeOperation = "source-in"; g2.fillStyle = "#0f0"; g2.fillRect(0, 0, b.width, b.height); q.drawImage(b, 0, 0);
      st.fixCv = out; st.fixK = k;
    }
    up("fix", 2, st.fixCv!);
  }
  const ms = o.raw ? [] : masksOf(fx);
  if (ms.length) {
    const m = maskCanvas(maskAt(ms[0], tau), w, h);
    if (ms.length > 1) { const g = m.getContext("2d")!; for (const x of ms.slice(1)) g.drawImage(maskCanvas(maskAt(x, tau), w, h), 0, 0); }
    up("mk", 3, m);
  }
  // 색 조정 — 색표를 3D 그림으로 (움직이는 값이면 칸마다 조금 성긴 표로)
  const gr = gradeOn(fx?.grade) ? fx!.grade! : null;
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const gN = gr && gr.kf && gradeTime(gr) && Object.values(gr.kf).some((q) => q.length) ? 19 : 33;
  if (gr) {
    const { mask: _m, more: _o, ...co } = gr; void _m; void _o;
    const key = JSON.stringify(co) + (gN === 19 ? `|${tau.toFixed(3)}` : "");
    if (key !== gradeKey) {
      let d = gradeMemo.get(key);
      if (!d) { d = gradeLut(gr as Grade, tau, gN); gradeMemo.set(key, d); if (gradeMemo.size > 12) gradeMemo.delete(gradeMemo.keys().next().value!); }
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, tex.gl3); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB16F, gN, gN, gN, 0, gl.RGB, gl.FLOAT, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gradeKey = key;
    }
  }
  const gm = gr ? gradeMask(gr) : [];
  if (gm.length) { const m = maskCanvas(maskAt(gm[0], tau), w, h), g = m.getContext("2d")!; for (const x of gm.slice(1)) g.drawImage(maskCanvas(maskAt(x, tau), w, h), 0, 0); up("gmk", 6, m); }
  let prog = E.p1;
  const U = (n: string) => { const k = (prog === E.p1 ? "1" : prog === E.p2 ? "2" : "3") + n; let l = E.loc.get(k); if (l === undefined) { l = gl.getUniformLocation(prog, n); E.loc.set(k, l); } return l; };
  const f1 = (n: string, v: number) => gl.uniform1f(U(n), v), f3 = (n: string, v: number[]) => gl.uniform3f(U(n), v[0], v[1], v[2]), f4 = (n: string, a: number, b: number, c: number, d: number) => gl.uniform4f(U(n), a, b, c, d);
  gl.useProgram(prog); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, E.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.mid, 0);
  gl.uniform1i(U("src"), 0); gl.uniform1i(U("sg"), 1); gl.uniform1i(U("fix"), 2); gl.uniform1i(U("gl3"), 5); gl.uniform1i(U("gmk"), 6);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, tex.gl3); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tex.gmk);
  f1("flip", 0); gl.uniform2f(U("px"), h, w); // 셰이더 안에서는 px.y/px.x = 가로/세로
  { const q = gr ? spatialAt(gr, tau) : [0, 0, 0, 0]; f1("hasG", gr ? 1 : 0); f1("gN", gN); f1("hasGm", gm.length ? 1 : 0); f1("gt", src instanceof HTMLImageElement ? 0 : (Math.round(tau * 30) % 97) * 13); f4("gs", q[0], q[1], q[2], q[3]); }
  f1("hasSeg", segOn(fx) && st.seg ? 1 : 0); f1("lod", Math.max(0, Math.log2(sw / 90))); f1("srcA", o.srcAlpha ? 1 : 0);
  f1("hasFix", fix ? 1 : 0); f1("fixBase", fix && fix.p.some((q) => !q.e) ? 0 : 1); f1("cut", cutOn(fx) && st.seg ? 1 : 0);
  const sk = skinAll(fx), bo = bodyOn(fx), ha = hairOn(fx), k = keyOn(fx), li = lightOn(fx);
  f4("skin", c100(sk?.s), c100(sk?.w), c100(sk?.b), c100(sk?.r)); f4("skin2", c100(sk?.e), c100(sk?.g), 0, 0); f4("body", c100(bo?.s), c100(bo?.w), 0, 0);
  for (const [n, x] of [["sk", sk], ["bo", bo]] as const) { const M = skinMat({ s: 0, w: x?.w || 0 }); gl.uniformMatrix3fv(U(n + "M"), false, col(M)); f3(n + "O", M.map((r) => r[3])); }
  const hc = rgb(ha?.c || "#fff"); f4("hair", hc[0], hc[1], hc[2], ha ? c100(ha.k) : 0);
  f1("hasKey", k ? 1 : 0);
  if (k) {
    const r = keyRow(k.c), { T, S } = keyTS(k), kc = rgb(k.c), mean = (kc[0] + kc[1] + kc[2]) / 3;
    f4("kr", r[0], r[1], r[2], r[3]); f4("kts", T, S, kc[0] * 0.299 + kc[1] * 0.587 + kc[2] * 0.114, 0); f4("kx", c100(k.sh), c100(k.fe) * 0.02, c100(k.cl), c100(k.sp)); f3("ku", kc.map((v) => v - mean));
  }
  const M = adjMatrix(adj) as number[][] | null; gl.uniformMatrix3fv(U("adjM"), false, col(M || [[1, 0, 0], [0, 1, 0], [0, 0, 1]])); f3("adjO", M ? M.map((r) => r[3] || 0) : [0, 0, 0]);
  const L = new Float32Array(12), LC = new Float32Array(9);
  f1("lk", li ? c100(li.k) : 0);
  if (li) {
    const d = li.id === "custom" ? { grp: "amb", l: [[li.c || "#FFB066", li.x ?? 0.3, li.y ?? 0.3, li.r ?? 0.5, 0.7]], amb: "#E4E0E0" } as unknown as (typeof LIGHTS)[0] : LIGHTS.find((x) => x.id === li.id)!;
    const fc = st.seg?.face || st.seg?.body || [0.5, 0.4, 0.1];
    let amp = 1, rc = rgb(d.rim?.[0] || "#fff");
    d.l.slice(0, 3).forEach((q, i) => {
      let [x, y] = [q[1], q[2]], c = rgb(q[0]);
      if (d.grp === "face") { x += fc[0]; y += fc[1]; }
      if (d.an === "drift") { x += Math.sin(tau * 0.9 + i * 2.1) * 0.18; y += Math.cos(tau * 0.7 + i * 1.7) * 0.14; }
      if (d.an === "swing") { x += Math.sin(tau * 1.6) * 0.42; c = hueTurn(c, Math.sin(tau * 0.8) * 0.18); }
      if (d.an === "sweep") { x = ((tau * 0.45) % 1.4) - 0.2; c = hueTurn(c, (tau * 0.1) % 1); }
      if (d.an === "hue") c = hueTurn(c, (tau * 0.12 + i * 0.2) % 1);
      if (d.an === "blink") { amp = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tau * 5)); c = hueTurn(c, (Math.floor(tau * 0.8) * 0.17) % 1); }
      L.set([x, y, q[3], q[4] * amp], i * 4); LC.set(c, i * 3);
    });
    if (d.an === "hue") rc = hueTurn(rc, (tau * 0.12) % 1);
    f3("amb", rgb(d.amb || "#ffffff")); f4("rim", d.rim?.[1] || 0, d.rim?.[2] || 0, d.rim?.[3] || 0, 0); f3("rimC", rc);
  }
  gl.uniform4fv(U("L"), L); gl.uniform3fv(U("LC"), LC);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // 스타일 — 그림체·입자·모션·분할·배경 (styleFx.ts)
  const sty = styleOf(fx?.style);
  if (sty) {
    E.p3 ||= E.prog(F3);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex.sty); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.sty, 0);
    prog = E.p3; gl.useProgram(prog); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex.mid);
    gl.uniform1i(U("t"), 4); gl.uniform1i(U("sg"), 1); gl.uniform2f(U("px"), h, w); f1("flip", 0); f1("sid", sty.n); f1("k", c100(fx!.style!.k)); f1("stm", tau); f1("hasSeg", sty.seg && st.seg ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // 2단계
  prog = E.p2; gl.useProgram(prog); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, sty ? tex.sty : tex.mid);
  gl.uniform1i(U("t"), 4); gl.uniform1i(U("mk"), 3); gl.uniform2f(U("px"), h, w); f1("flip", 1); f1("hasMk", ms.length ? 1 : 0); f1("raw", o.raw ? 1 : 0);
  const ap = animPar(fx?.anim, tau);
  f1("an", ap ? 1 : 0);
  if (ap) {
    const ec = rgb(ap.e?.[0] || "#fff");
    gl.uniformMatrix3fv(U("H"), false, animMat(ap, w / h)); f1("mir", ap.mir ? 1 : 0); f1("grid", ap.grid || 0);
    f4("bl", ap.bx || 0, ap.by || 0, ap.rad || 0, ap.gau || 0); f4("g1", ap.rgb || 0, ap.gl || 0, ap.fl || 0, ap.dk || 0); f4("g2", ap.o ?? 1, ap.sat || 0, ap.nz || 0, ap.pix || 0);
    f4("wv", ap.wav || 0, ap.swl || 0, 0, ap.inv || 0); f4("wp", ap.w?.[0] || 0, ap.w?.[1] || 0, ap.w?.[2] || 0, ((ap.w?.[3] || 0) * Math.PI) / 180);
    f4("st4", ap.st?.[0] || 0, ap.st?.[1] || 0, ap.st?.[2] || 0, ap.st?.[3] || 0); f4("ed", ec[0], ec[1], ec[2], ap.e?.[1] || 0);
  }
  const sq = spdOn(fx); f1("se", sq ? SPD_FX.findIndex((x) => x.id === sq.id) + 1 : 0); f1("sk", sq ? spdK(sq.at, tau) : 0); f1("stm", tau % 100);
  const ln = lineOn(fx); f1("st", ln ? ["", "solid", "paper", "neon", "glow", "hand", "dash"].indexOf(ln.id) : 0); f1("lw", ln ? 0.002 + c100(ln.w) * 0.03 : 0); f1("lo", ln ? c100(ln.o) : 0); f3("lc", rgb(ln?.c || "#fff"));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return cv;
}

/** 클립 화면 효과 — 속도 효과가 있으면 속도가 바뀌는 순간을 채워서 (곡선: 크게 바뀌는 곳마다 · 표준: 클립이 시작할 때) */
export function clipFxAt(c: Clip, dur: number): ClipFx | undefined {
  const fx = layFxAt(c.fx, dur);
  if (!spdOn(fx)) return fx;
  let at = [0.05];
  if (hasCurve(c)) {
    const T = curveTab(c), sp = srcSpeed(c);
    at = [];
    for (let i = 1, i0 = 0, dir = 0; i < T.length; i++) { // 오르거나 내리는 구간마다 한 번 — 그 가운데
      const d = Math.log2(T[i].v / T[i - 1].v), s = Math.abs(d) < 0.005 ? 0 : Math.sign(d);
      if (s !== dir) { i0 = i - 1; dir = s; }
      const nx = i + 1 < T.length ? Math.log2(T[i + 1].v / T[i].v) : 0, ns = Math.abs(nx) < 0.005 ? 0 : Math.sign(nx);
      if (s && ns !== s && Math.abs(Math.log2(T[i].v / T[i0].v)) > 0.5) at.push(+((T[i0].t + T[i].t) / 2 / sp).toFixed(3));
    }
  }
  return { ...fx, spd: { ...fx!.spd!, at } };
}
/** 애니메이션 아웃 자리를 알게 전체 길이를 채운다 (레이어는 이것만) */
export function layFxAt(fx: ClipFx | undefined, dur: number): ClipFx | undefined { return animHas(fx?.anim) ? { ...fx, anim: { ...fx!.anim!, T: dur } } : fx; }

export const seekTo = (v: HTMLVideoElement, t: number) => new Promise<void>((res) => {
  const tt = Math.max(0, Math.min((v.duration || 0) - 0.03, t));
  if (Math.abs(v.currentTime - tt) < 0.004 && v.readyState >= 2) return res();
  // seeked 다음 새 칸이 실제로 올라올 때까지 (rVFC) — 앞 칸을 그대로 읽어 사람 자리가 어긋나던 것
  let ok = false, seen = false, sk = false;
  const done = () => { if (ok) return; ok = true; v.removeEventListener("seeked", on); res(); };
  const on = () => { sk = true; if (seen) done(); else setTimeout(done, 80); };
  v.requestVideoFrameCallback?.(() => { seen = true; if (sk) done(); });
  v.addEventListener("seeked", on); v.currentTime = tt; setTimeout(done, 2500);
});
export const openVideo = (url: string) => new Promise<HTMLVideoElement>((res, rej) => {
  const v = document.createElement("video");
  v.crossOrigin = "anonymous"; v.muted = true; v.preload = "auto"; v.playsInline = true;
  v.onloadeddata = () => res(v); v.onerror = () => rej(new Error("영상을 열지 못했습니다."));
  v.src = url;
});
const openImage = (url: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => rej(new Error("사진을 열지 못했습니다.")); i.src = url; });

/** 보이는 시각 → 그 영상 안의 초 (짧으면 처음부터 다시 · 잘라 쓴 화면은 끝에서 멈춤 — 굽기와 같게) */
export function clipSrcTime(p: Project, c: Clip, lt: number) {
  if (!c.visual) return sourceTimeAt(c, lt);
  const vs = Number(c.visual.s) || 0, D = p.assets[c.visual.asset]?.duration || 0, e = Number((c.visual as { e?: number }).e) || 0, end = e > vs ? Math.min(e, D || e) : D, x = vs + lt;
  if (!end || x < end - 0.02) return x;
  return e > vs || (c as { visualHold?: boolean }).visualHold ? end - 0.04 : D ? x % D : x;
}

/** 얹은 영상 — 나타난 때부터 초(tau) → 그 영상 안의 초 (메인과 맞춘 녹화 화면이면 메인을 따라) */
export function layerSrcTime(p: Project, src: Layer, s0: number, items: ReturnType<typeof flatten>["items"], tau: number): { t: number; hide?: boolean } {
  const t = s0 + tau, it = items.find((x) => t >= x.start && t < x.start + x.dur + 1e-4), D = p.assets[src.asset || ""]?.duration || 0;
  if (src.sync && it?.clip.src && (it.clip.src.asset === src.sync.a || p.assets[it.clip.src.asset]?.proc?.from === src.sync.a)) {
    const x = Math.max(0, sourceTimeAt(it.clip, t - it.start) + (Number(src.sync.o) || 0)), show = (src.sync as { show?: [number, number][] }).show;
    return { t: x, hide: Boolean(show?.length && !show.some(([a, z]) => x >= a && x <= z)) };
  }
  const x = (Number(src.vs) || 0) + tau;
  return { t: D > 0.1 ? x % D : x };
}

const FPS = 30, baked = new Map<string, string>();
/**
 * 앱 굽기 전 — 칸마다 그려야 하는 효과를 미리 그려 둔다.
 *  사진은 투명 PNG 로, 영상은 색·투명을 나란히 담은 mp4(stack)로 바꿔 끼운다. render.js 는 그 파일을 그대로 얹는다
 */
export async function bakeFx(p: Project, b: VideoBridge, scope: { sceneId?: string; clipIds?: string[]; scope?: string } | null, onProgress?: (t: string, f: number) => void): Promise<Project> {
  const save = b.fxSave;
  const out: Project = structuredClone(p), flat = flatten(p), order = clipOrder(p);
  const inScope = (id: string) => !scope || (scope.scope === "selected" ? (scope.clipIds || []).includes(id) : scope.scope === "scene" ? p.scenes.find((s) => s.id === scope.sceneId)?.clips.some((c) => c.id === id) ?? true : true);
  type Job = { o: Clip | Layer; asset: string; fx: ClipFx; adj?: Adjust; dur: number; at: (tau: number) => { t: number; hide?: boolean }; layer: boolean; /** 클립 가운데 한 토막만 (시작 초) */ t0?: number };
  const jobs: Job[] = [];
  let cubed = false;
  // 색표 하나로 끝나는 색 조정 — 영상을 새로 그리지 않고 굽는 쪽이 색표로 바로 입힌다 (긴 영상도 빠르게)
  const cubes = async (o: Clip | Layer, fx?: ClipFx) => {
    const g = fx?.grade;
    if (!g || !gradeOn(g) || !gradeFlat(g) || hasFx({ ...fx, anim: undefined, spd: undefined, grade: undefined })) return;
    if (!save) throw new Error("앱을 껐다 켜면 색 조정이 완성 영상에 나와요.");
    const { mask: _m, more: _o, ...co } = g; void _m; void _o;
    const t = cubeText(co), h = [...t].reduce((s, c) => (Math.imul(s, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);
    const key = `cube${p.dir}${h}`; let file = baked.get(key);
    if (!file) { file = await save(p.dir, `lut_${h}.cube`, new TextEncoder().encode(t).buffer as ArrayBuffer); baked.set(key, file); }
    o.lut = file;
  };
  for (const sc of out.scenes) for (const c of sc.clips) {
    const aid = c.visual?.asset || (c.type !== "voice" ? c.src?.asset : ""), it = flat.items.find((x) => x.clip.id === c.id);
    if (!aid || !it || !p.assets[aid] || !pxOn(c.fx) || c.blank || !inScope(c.id)) continue;
    if (c.fx!.grade && !animHas(c.fx!.anim) && !spdOn(c.fx)) { await cubes(c, c.fx); if (c.lut) { cubed = true; continue; } }
    const src = structuredClone(c);
    jobs.push({ o: c, asset: aid, fx: clipFxAt(c, it.dur)!, adj: c.adj, dur: it.dur, layer: false, at: (tau) => ({ t: clipSrcTime(p, src, tau) }) });
  }
  for (const l of out.layers || []) {
    if (l.type !== "image" || !l.asset || !p.assets[l.asset] || !pxOn(l.fx) || l.off) continue;
    const rg = layerRange(p, l, flat.items, order);
    if (!rg || rg.e - rg.s < 0.02) continue;
    if (l.fx!.grade && !animHas(l.fx!.anim)) { await cubes(l, l.fx); if (l.lut) { cubed = true; continue; } }
    const src = structuredClone(l);
    jobs.push({ o: l, asset: l.asset, fx: layFxAt(l.fx, rg.e - rg.s)!, dur: rg.e - rg.s, layer: true, at: (tau) => layerSrcTime(p, src, rg.s, flat.items, tau) });
  }
  if (!jobs.length) return cubed ? out : p;
  // 긴 영상에 인·아웃·속도 효과만 있으면 그 순간만 그려 두고 나머지는 원래 영상 그대로 (2026-12-25) — render.js 가 이어 붙인다
  for (const j of [...jobs]) {
    const fx = j.fx, a = p.assets[j.asset], c = j.o as Clip;
    if (j.layer || a.kind !== "video" || /\.alpha\.webm$/i.test(a.path) || mixOf(fx.anim?.mix?.id) || hasFx({ ...fx, anim: undefined, spd: undefined, grade: fx.grade && gradeOn(fx.grade) && gradeFlat(fx.grade) ? undefined : fx.grade }) || fx.blend || (fx.sy ?? 1) !== 1) continue;
    if ((c.fill || p.settings.fill) === "blur" && !c.box) continue;
    const ws: [number, number][] = [], f = (x: number) => Math.round(x * FPS) / FPS;
    if (animHas(fx.anim)) { const { i, o } = animDur(fx.anim!, j.dur); if (i) ws.push([0, i + 0.034]); if (o) ws.push([j.dur - o - 0.034, j.dur]); }
    for (const t of spdOn(fx)?.at || []) ws.push([t - 0.17, t + 0.42]);
    const m: [number, number][] = [];
    for (const [x, y] of ws.map(([x, y]) => [f(Math.max(0, x)), y > j.dur - 0.1 ? j.dur : f(y)] as [number, number]).sort((x, y) => x[0] - y[0])) { const q = m[m.length - 1]; if (q && x <= q[1] + 0.1) q[1] = Math.max(q[1], y); else m.push([x, y]); }
    if (m.reduce((n, [x, y]) => n + y - x, 0) > j.dur * 0.7) continue;
    await cubes(c, fx);
    c.fxw = [];
    jobs.splice(jobs.indexOf(j), 1, ...m.filter(([x, y]) => y - x > 0.03).map(([x, y]) => ({ ...j, dur: y - x, t0: x, at: (tau: number) => j.at(x + tau) })));
  }
  if (!save) throw new Error("앱을 껐다 켜면 배경 제거·보정이 완성 영상에 나와요.");
  const all = jobs.reduce((s, j) => s + (p.assets[j.asset].kind === "video" || timeOn(j.fx) ? j.dur : 0.1), 0);
  let done = 0;
  for (const j of jobs) {
    if (!(await fxReady(j.fx))) throw new Error("사람 나누기 모델을 불러오지 못했습니다. " + aiFxError);
    const a = p.assets[j.asset], still = a.kind === "image" && !timeOn(j.fx), id = `fx_${j.o.id}${j.t0 !== undefined ? `_${Math.round(j.t0 * 1000)}` : ""}`, T0 = j.t0 || 0;
    const iw0 = a.width || 1280, ih0 = a.height || 720, kk = Math.min(1, 1920 / Math.max(iw0, ih0)), w = Math.max(16, Math.round((iw0 * kk) / 2) * 2), h = Math.max(16, Math.round((ih0 * kk) / 2) * 2);
    const n = Math.max(1, Math.ceil((j.dur + 0.1) * FPS));
    const times = still ? [] : [0, 0.25, 0.5, 0.75, 1].map((u) => j.at(u * j.dur).t.toFixed(3));
    const key = JSON.stringify([T0, a.path, a.edit, w, h, n, j.fx, j.adj, times, j.layer ? (j.o as Layer).sync || 0 : (j.o as Clip).words || 0, still]);
    const name = `${id}_${[...key].reduce((s, c) => (Math.imul(s, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36)}`.replace(/[^A-Za-z0-9_-]/g, "");
    const stack: "v" | "h" = h > w ? "h" : "v";
    let file = baked.get(p.dir + key) || "", url = "";
    const st: FxState = {}, alphaSrc = a.kind === "image" || /\.alpha\.webm$/i.test(a.path);
    if (still) {
      const im = await openImage(a.url), g = fxDraw(st, im, w, h, j.fx, j.adj, 0, { srcAlpha: true });
      if (!g) throw new Error("이 PC에서 화면 효과를 그리지 못했습니다.");
      url = g.toDataURL("image/png");
      file = await save(p.dir, `${name}.png`, await (await fetch(url)).arrayBuffer());
    } else if (!file) {
      const v = a.kind === "video" ? await openVideo(a.url) : null, im = v ? null : await openImage(a.url), el = (v || im)!;
      const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");
      const cw = stack === "h" ? w * 2 : w, ch = stack === "v" ? h * 2 : h;
      const mux = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: cw, height: ch, frameRate: FPS }, fastStart: "in-memory" });
      let err: unknown = null;
      const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (e) => { err = e; } });
      let cfg: VideoEncoderConfig | null = null;
      for (const codec of ["avc1.640033", "avc1.4D0033", "avc1.640034"]) { const q: VideoEncoderConfig = { codec, width: cw, height: ch, bitrate: 24_000_000, framerate: FPS, avc: { format: "avc" } }; if ((await VideoEncoder.isConfigSupported(q).catch(() => null))?.supported) { cfg = q; break; } }
      if (!cfg) throw new Error("이 PC에서는 영상 압축을 쓸 수 없습니다.");
      enc.configure(cfg);
      const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
      const g = cv.getContext("2d")!, al = document.createElement("canvas"); al.width = w; al.height = h; const ag = al.getContext("2d")!;
      for (let i = 0; i < n; i++) {
        const tau = i / FPS, q = j.at(Math.min(tau, j.dur - 0.001));
        if (v) await seekTo(v, q.t);
        const opt = { srcAlpha: alphaSrc };
        // 색 — 비치는 곳은 원래 색을 깔고 위에 그린 것 (가장자리가 까맣게 물들지 않게)
        const r0 = fxDraw(st, el, w, h, j.fx, j.adj, T0 + tau, { ...opt, raw: true });
        if (!r0) throw new Error("이 PC에서 화면 효과를 그리지 못했습니다.");
        g.globalCompositeOperation = "source-over"; g.drawImage(r0, 0, 0);
        const r1 = fxDraw(st, el, w, h, j.fx, j.adj, T0 + tau, { ...opt, keepSeg: true })!;
        const ln = lineOn(j.fx);
        if (ln) { ag.globalCompositeOperation = "copy"; ag.drawImage(r1, 0, 0); ag.globalCompositeOperation = "source-over"; for (let z = 0; z < 5; z++) ag.drawImage(al, 0, 0); g.drawImage(al, 0, 0, w, h); }
        // 투명 — 흰 칠을 그린 모양대로 오려 검은 바탕에
        ag.globalCompositeOperation = "copy"; ag.drawImage(r1, 0, 0); ag.globalCompositeOperation = "source-in"; ag.fillStyle = "#fff"; ag.fillRect(0, 0, w, h);
        const ax = stack === "h" ? w : 0, ay = stack === "v" ? h : 0;
        g.fillStyle = "#000"; g.fillRect(ax, ay, w, h); if (!q.hide) g.drawImage(al, ax, ay);
        const f = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
        enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
        while (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 3));
        if (err) throw err;
        if (i % 5 === 0) { onProgress?.(`화면 효과를 그리는 중… ${Math.round(((done + tau) / all) * 100)}%`, (done + tau) / all); await new Promise((r) => setTimeout(r, 0)); }
      }
      await enc.flush(); enc.close(); mux.finalize();
      file = await save(p.dir, `${name}.mp4`, mux.target.buffer);
      baked.set(p.dir + key, file);
      if (v) { v.removeAttribute("src"); v.load(); }
    }
    done += still ? 0.1 : j.dur;
    // 바꿔 끼우기 — 원본 소리는 그대로
    out.assets[id] = { ...a, id, path: file, edit: undefined, url: url || a.url, width: w, height: h, kind: still ? "image" : "video", duration: still ? 0 : n / FPS, hasAudio: false, ...(still ? {} : { stack }) } as Project["assets"][string];
    if (j.t0 !== undefined) { const c = j.o as Clip; c.fxw!.push({ asset: id, a: T0, b: T0 + j.dur }); if (c.fx) { delete c.fx.anim; delete c.fx.spd; } c.fx = { ...c.fx, al: true }; continue; }
    const { blend, free, sy } = j.fx, rest = Object.fromEntries(Object.entries({ blend, free, sy, al: alphaOn(j.fx) || animHas(j.fx.anim) || lineOn(j.fx) || alphaSrc || undefined }).filter(([, x]) => x !== undefined)) as ClipFx;
    if (j.layer) {
      const l = j.o as Layer;
      if (a.kind === "video") l.fxa = { asset: j.asset, vs: Number(l.vs) || 0, sync: l.sync };
      l.asset = id; l.fx = rest; delete l.vs; delete l.sync;
    } else {
      const c = j.o as Clip;
      if (c.visual && a.kind === "video") c.fxa = { asset: j.asset, s: Number(c.visual.s) || 0 };
      c.visual = { asset: id, s: 0 } as Clip["visual"]; c.fx = rest; delete c.adj;
    }
  }
  return out;
}
