// 웹 공실네트워크용 — 앱 gongsilnews-app/src/components/kakaoMapHtml.ts 를 그대로 옮김 (2026-11-30). 웹은 iframe 안에서 열고 parent.postMessage 로 알린다
// 카카오 지도 HTML — 앱 화면 안 WebView 에서 연다 (카카오 키는 사이트 주소에서만 열려 있어 baseUrl 을 공실뉴스로)
// 앱 → 지도: window.cmd({type:"data"|"move", ...})   지도 → 앱: postMessage({type:"region"|"tap"|"ready", ...})
const KEY = process.env.NEXT_PUBLIC_KAKAO_APP_KEY || "";

/** 위도 폭(도) ↔ 카카오 지도 단계 (대략) */
export const levelOf = (latDelta: number) => Math.max(1, Math.min(13, Math.round(Math.log2(Math.max(latDelta, 0.0005) / 0.0015)) + 1));

export function kakaoMapHtml(lat: number, lng: number, level: number, opts: { interactive?: boolean; pin?: boolean; circle?: number; key?: string } = {}) {
  const interactive = opts.interactive !== false;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body,#m{margin:0;width:100%;height:100%;font-family:-apple-system,Roboto,'Noto Sans KR',sans-serif}
.dot{display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:50%;border:3px solid rgba(255,255,255,.9);color:#fff;box-shadow:0 2px 6px rgba(0,0,0,.3);cursor:pointer}
.dot b{font-size:15px;font-weight:900;line-height:1}.dot i{font-style:normal;font-size:9px;font-weight:700;max-width:56px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.cx{position:relative;text-align:center;cursor:pointer;filter:drop-shadow(0 1px 2px rgba(0,0,0,.22))}
.cx .b{background:#fff;border:1px solid;border-radius:6px;padding:2px 6px 3px;line-height:1.15;white-space:nowrap}
.cx .a{font-size:9.5px;color:#6b7280;font-weight:600}.cx .p{font-size:12px;font-weight:800;letter-spacing:-.3px}
.cx .t{width:0;height:0;margin:-1px auto 0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #fff !important} /* 꼬리는 흰색 (2026-11-16 사장님: 테두리 얇게, 화살표 파랑 말고 흰색) */
.cx .new{position:absolute;top:-7px;left:-7px;padding:0 3px;height:12px;border-radius:6px;background:#ef4444;color:#fff;font-size:8px;font-weight:900;line-height:12px}
/* 단지 위 = 공실 수(파랑, 지도 공실 동그라미와 같은 색) · 아래 = 기사 수(주황) — 2026-11-16 사장님 */
/* 고른 단지 — 직방처럼 주황으로 칠하기 (2026-11-16 사장님) */
.spot{display:flex;flex-direction:column;align-items:center;pointer-events:none}.spot b{background:#f26a1b;color:#fff;font-size:13px;font-weight:800;padding:5px 10px;border-radius:14px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25)}.spot i{width:12px;height:12px;border-radius:50%;background:#f26a1b;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3);margin-top:4px}
/* 고른 단지 색 = 단지 화면 머리와 같은 종류 색(아파트 파랑) — 2026-11-16 사장님: 주황 말고 파란색 */
.cx.on .b{background:var(--c)!important;border-color:var(--c)!important}.cx.on .a,.cx.on .p{color:#fff!important}.cx.on .t{border-top-color:var(--c)!important}.cx.on{z-index:9}
.cx .vc{position:absolute;top:-8px;right:-9px;min-width:17px;height:17px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#4b89ff;border:1.5px solid #fff;color:#fff;font-size:10px;font-weight:900;line-height:14px}
.cx .nw{position:absolute;bottom:-1px;right:-9px;min-width:17px;height:17px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#fff;border:1.5px solid #ff8e15;color:#ff8e15;font-size:10px;font-weight:900;line-height:14px}
.me{position:relative;width:18px;height:18px}.me b{position:absolute;inset:0;border-radius:50%;background:#1a73e8;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}.me i{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgba(26,115,232,.35);animation:mep 1.8s ease-out infinite}@keyframes mep{0%{transform:scale(1);opacity:.9}100%{transform:scale(4);opacity:0}}
.nwc{border-radius:50%;background:#ff8e15;color:#fff;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;font-weight:800;box-sizing:border-box;cursor:pointer}
/* 공실 묶음 — 화면 거리로 묶고, 확대하면 흩어지고 축소하면 모인다 (2026-11-17 사장님: 가맹점 찾기 지도처럼) */
.vg{position:relative;transition:transform .2s ease-out,opacity .2s}.vg .dot{box-sizing:border-box}
.vg span{position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:2px;padding:1px 6px;border-radius:8px;background:rgba(255,255,255,.95);color:#111;font-size:11px;font-weight:800;white-space:nowrap;max-width:140px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 1px 3px rgba(0,0,0,.25);pointer-events:none}
.pin{border-radius:12px;padding:3px 8px;border:2px solid #fff;color:#fff;font-size:11px;font-weight:800;white-space:nowrap;max-width:130px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 5px rgba(0,0,0,.3);cursor:pointer}
</style>
<script src="https://dapi.kakao.com/v2/maps/sdk.js?appkey=${opts.key || KEY}&libraries=services&autoload=false"></script></head>
<body><div id="m"></div><script>
function send(o){var s=JSON.stringify(o);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else if(window.parent)window.parent.postMessage({__kakaoMap:s},'*');}
var map,overlays=[],selCx=null,spotOv=null,polys={};
kakao.maps.load(function(){
  map=new kakao.maps.Map(document.getElementById('m'),{center:new kakao.maps.LatLng(${lat},${lng}),level:${level},draggable:${interactive},scrollwheel:${interactive},disableDoubleClickZoom:${!interactive}});
  ${opts.circle ? `new kakao.maps.Circle({map:map,center:new kakao.maps.LatLng(${lat},${lng}),radius:${opts.circle},strokeWeight:2,strokeColor:'#3b82f6',strokeOpacity:.7,fillColor:'#3b82f6',fillOpacity:.15});` : ""}
  ${opts.pin ? `new kakao.maps.Marker({map:map,position:new kakao.maps.LatLng(${lat},${lng})});` : ""}
  // 지도 가운데 동네 이름 (위쪽 줄 [천호동 ▾]) — 행정동 기준
  var geo=kakao.maps.services?new kakao.maps.services.Geocoder():null;
  function place(c){if(!geo)return;geo.coord2RegionCode(c.getLng(),c.getLat(),function(r,st){if(st!==kakao.maps.services.Status.OK||!r||!r.length)return;var h=r.filter(function(x){return x.region_type==='H'})[0]||r[0],b=r.filter(function(x){return x.region_type==='B'})[0]||h;send({type:'place',sido:h.region_1depth_name,gu:h.region_2depth_name,dong:h.region_3depth_name,bdong:b.region_3depth_name,lat:c.getLat(),lng:c.getLng()});});}
  function region(){var b=map.getBounds(),sw=b.getSouthWest(),ne=b.getNorthEast(),c=map.getCenter();send({type:'region',lat:c.getLat(),lng:c.getLng(),latDelta:ne.getLat()-sw.getLat(),lngDelta:ne.getLng()-sw.getLng()});place(c);}
  // 확대·축소 중에는 단지 상자·공실 동그라미를 건드리지 않고, 지도가 멈춘 뒤 한 번만 다시 그린다 (2026-11-17 사장님: 출렁거림)
  var zoomed=false;
  kakao.maps.event.addListener(map,'zoom_changed',function(){zoomed=true;});
  kakao.maps.event.addListener(map,'idle',function(){if(zoomed){zoomed=false;declutter();vdraw();ndraw();adraw();}region();});
  // 칸 크기가 늦게 정해져도 가운데가 맞게 — 크기가 바뀌면 지도에 다시 알리고, 움직이지 않는 위치 지도는 처음 자리로 다시 맞춘다
  // (2026-11-16: 단지 화면 작은 지도가 가끔 단지 자리를 왼쪽 위로 밀어 보이던 것 — 0 크기로 만들어진 뒤 다시 계산하지 않아서)
  var home=new kakao.maps.LatLng(${lat},${lng});
  function fit(){var c=${interactive}?map.getCenter():home;map.relayout();map.setCenter(c);}
  window.addEventListener('resize',function(){setTimeout(fit,0);});
  setTimeout(fit,150);setTimeout(fit,600);
  region();send({type:'ready'});
});
function el(html,onTap){var d=document.createElement('div');d.innerHTML=html;var n=d.firstChild;n.addEventListener('click',function(e){e.stopPropagation();onTap();});return n;}
function cxAdd(lat,lng,node,yAnchor,z){return new kakao.maps.CustomOverlay({map:map,position:new kakao.maps.LatLng(lat,lng),content:node,yAnchor:yAnchor,zIndex:z||1});}
function add(lat,lng,node,yAnchor,z){var o=new kakao.maps.CustomOverlay({map:map,position:new kakao.maps.LatLng(lat,lng),content:node,yAnchor:yAnchor,zIndex:z||1});overlays.push(o);return o;}
// 단지 말풍선이 겹치면 거래 많은 단지 하나만 (직방·호갱노노처럼, 2026-11-16 사장님) — 확대하면 간격이 벌어져 숨었던 단지가 나온다
var cxs=[];
function declutter(){
  if(!map||!cxs.length)return;
  // 2026-11-16 사장님: 듬성듬성해 없어 보임 — 살짝 겹치는 것은 두고, 절반 넘게 덮일 때만 숨긴다 (가운데 55%·60% 크기로 견줌)
  var proj=map.getProjection(),kept=[],SW=0.55,SH=0.6;
  // 크기는 먼저 한꺼번에 잰다 (2026-11-17: 재고·숨기고·또 재면 휴대폰이 매번 화면을 다시 계산해 느렸다)
  cxs.forEach(function(c){if(!c.m&&c.on){var nn=c.o.getContent();if(nn.offsetWidth){c.w=nn.offsetWidth;c.h=nn.offsetHeight;c.m=true;}}});
  cxs.forEach(function(c){
    var p=proj.containerPointFromCoords(c.pos);
    var hw=c.w*SW/2,hh=c.h*SH;
    var r={l:p.x-hw,r:p.x+hw,t:p.y-c.h/2-hh/2,b:p.y-c.h/2+hh/2};
    var hit=kept.some(function(k){return !(r.r<k.l||r.l>k.r||r.b<k.t||r.t>k.b);});
    if(hit){if(c.on){c.o.setMap(null);c.on=false;}}
    else{kept.push(r);if(!c.on){c.o.setMap(map);c.on=true;}}
  });
}
// 단지 경계선 (2026-11-16 사장님) — 얇은 선, 고른 단지는 진하게
function paintPolys(){for(var id in polys){var on=id===selCx;polys[id].p.setOptions({strokeWeight:on?2.5:1,strokeOpacity:on?.95:.55,fillOpacity:on?.12:.04});}}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]});}
// ── 공실 묶음 (2026-11-17 사장님) ──
// 예전: 동 이름으로만 묶어 넓게 보면 "1"들이 겹쳐 쌓였다 → 화면에서 VG px 안이면 하나로 (확대 단계마다 다시)
// 확대: 큰 묶음 자리에서 작은 묶음들이 퍼져 나감 · 축소: 작은 묶음들이 큰 묶음 자리로 모이며 사라짐
var vpts=[],vkey='',vcol='#4b89ff',vcl=[],VG=64,ANCHOR=null;
function vpx(lat,lng){var proj=map.getProjection(),a=proj.containerPointFromCoords(ANCHOR),p=proj.containerPointFromCoords(new kakao.maps.LatLng(lat,lng));return {x:p.x-a.x,y:p.y-a.y};}
function vgroups(pts){
  // 지도를 옮겨도 묶음이 바뀌지 않게 고정점(ANCHOR) 기준 화면 좌표로, 같은 순서로 묶는다
  // 공실이 수천 개여도 빠르게 — 묶음 첫 자리를 VG 칸에 넣어 두고 둘레 9칸만 찾는다
  var out=[],cell={},proj=map.getProjection(),a0=proj.containerPointFromCoords(ANCHOR);
  pts.forEach(function(x){var q=proj.containerPointFromCoords(new kakao.maps.LatLng(x.lat,x.lng)),p={x:q.x-a0.x,y:q.y-a0.y},cx=Math.floor(p.x/VG),cy=Math.floor(p.y/VG),hit=null;
    for(var dx=-1;dx<=1&&!hit;dx++)for(var dy=-1;dy<=1&&!hit;dy++){var l=cell[(cx+dx)+':'+(cy+dy)];if(!l)continue;
      for(var i=0;i<l.length;i++){var g=l[i];if(Math.abs(g.x0-p.x)<VG&&Math.abs(g.y0-p.y)<VG){hit=g;break;}}}
    if(hit){hit.list.push(x);hit.la+=x.lat;hit.ln+=x.lng;}
    else{var g={list:[x],x0:p.x,y0:p.y,la:x.lat,ln:x.lng};out.push(g);(cell[cx+':'+cy]=cell[cx+':'+cy]||[]).push(g);}});
  // w = 한 점이 여러 건(경공매 넓게 보기 1km 칸)이면 그 건수를 더한다 · agg 묶음은 누르면 확대만 (목록 없음)
  return out.map(function(g){var k=g.list.length,n=0,agg=false;g.list.forEach(function(x){n+=x.w||1;if(x.w)agg=true;});return {ids:g.list.map(function(x){return x.id}),n:n,agg:agg,lat:g.la/k,lng:g.ln/k,nm:g.list[0].nm||''};});
}
function vnode(g){var s=g.n>=1000?62:g.n>=100?56:g.n>=20?50:g.n>=5?46:40,t=g.n.toLocaleString('ko-KR');
  // 이름표("OO 외 N개")는 뺌 — 단지 상자와 겹쳐 지저분 (2026-11-17 사장님: 매물 개수 아래 물건명 없애줘)
  var d=document.createElement('div');d.className='vg';
  d.innerHTML='<div class="dot" style="width:'+s+'px;height:'+s+'px;background:'+vcol+'"><b style="font-size:'+(t.length>=5?12:t.length>=4?13:15)+'px">'+t+'</b></div>';
  d.addEventListener('click',function(e){e.stopPropagation();
    // 누르면 확대하지 않고 늘 그 숫자만큼 매물 목록 — 공실·경공매 모두 (2026-11-17 사장님)
    send({type:'tap',kind:'vgroup',ids:g.ids});});
  return d;}
function vplay(node,from){node.style.transition='none';node.style.transform=from.t;node.style.opacity=from.o;
  requestAnimationFrame(function(){requestAnimationFrame(function(){node.style.transition='';node.style.transform='';node.style.opacity='';});});}
function vdraw(){var st={pts:vpts,cl:vcl};gdraw(st,vnode,4);vcl=st.cl;}
// 우리동네뉴스도 공실과 똑같이 묶고 흩어진다 (2026-11-18 사장님) — 주황 동그라미, 누르면 그 기사 목록
var ns={pts:[],cl:[],key:''};
function ndraw(){gdraw(ns,nnode,3);}
// 부동산도 묶어서 갯수로 (2026-12-23 사장님) — 한 곳이면 남색 이름표, 여럿이면 남색 숫자 동그라미(누르면 그 자리로 두 단계 확대)
var as={pts:[],cl:[],key:''};
function adraw(){gdraw(as,anode,3);}
function anode(g){var d=document.createElement('div');d.className='vg';
  if(g.n===1){d.innerHTML='<div class="pin" style="background:#1a2e5a">'+esc(g.nm)+'</div>';
    d.addEventListener('click',function(e){e.stopPropagation();send({type:'tap',kind:'agency',id:g.ids[0]});});return d;}
  var s=g.n>=30?50:g.n>=10?46:40,t=g.n.toLocaleString('ko-KR');
  d.innerHTML='<div class="dot" style="width:'+s+'px;height:'+s+'px;background:#1a2e5a"><b style="font-size:'+(t.length>=3?13:15)+'px">'+t+'</b></div>';
  d.addEventListener('click',function(e){e.stopPropagation();map.setLevel(Math.max(1,map.getLevel()-2),{anchor:new kakao.maps.LatLng(g.lat,g.lng),animate:{duration:300}});});
  return d;}
function nnode(g){var s=g.n>=30?50:g.n>=10?46:g.n>=2?40:34,t=g.n.toLocaleString('ko-KR');
  var d=document.createElement('div');d.className='vg';
  d.innerHTML='<div class="nwc" style="width:'+s+'px;height:'+s+'px;font-size:'+(t.length>=3?13:14)+'px">'+t+'</div>';
  d.addEventListener('click',function(e){e.stopPropagation();send({type:'tap',kind:'newsGroup',ids:g.ids});});
  return d;}
function gdraw(st,mk,z){
  if(!map)return;
  if(!ANCHOR)ANCHOR=new kakao.maps.LatLng(37.5665,126.978);
  var next=vgroups(st.pts),old=st.cl,where={},ghost={};
  old.forEach(function(g,i){g.ids.forEach(function(id){where[id]=i;});});
  next.forEach(function(g){
    var pi=where[g.ids[0]],pg=pi==null?null:old[pi];
    var node=mk(g);
    g.o=new kakao.maps.CustomOverlay({map:map,position:new kakao.maps.LatLng(g.lat,g.lng),content:node,yAnchor:.5,zIndex:z});
    if(pg&&pg.n>g.n){ // 흩어짐 — 옛 묶음 자리에서 출발
      var a=vpx(pg.lat,pg.lng),b=vpx(g.lat,g.lng);
      vplay(node,{t:'translate('+((a.x-b.x)*.5)+'px,'+((a.y-b.y)*.5)+'px)',o:'.5'}); // 반쯤만 (2026-11-17 사장님: 출렁거림)
    } else if(pg&&pg.n<g.n){ // 모임 — 새 묶음은 살짝 커지며 나타남, 옛 묶음들은 이리로 모여 사라짐
      vplay(node,{t:'scale(.85)',o:'0'});
      g.ids.forEach(function(id){var j=where[id];if(j!=null&&!ghost[j]&&old[j].n<g.n)ghost[j]=g;});
    }
  });
  old.forEach(function(pg,i){
    var to=ghost[i];
    if(!to||!pg.o){if(pg.o)pg.o.setMap(null);return;}
    var n=pg.o.getContent(),a=vpx(pg.lat,pg.lng),b=vpx(to.lat,to.lng);
    n.style.transform='translate('+((b.x-a.x)*.5)+'px,'+((b.y-a.y)*.5)+'px)';n.style.opacity='0';n.style.pointerEvents='none';
    setTimeout(function(){pg.o.setMap(null);},230);
  });
  st.cl=next;
}
window.cmd=function(c){
  if(!map){setTimeout(function(){window.cmd(c)},200);return;}
  if(c.type==='move'){
    // sel = 검색에서 고른 단지 — 그 단지를 찍어(주황) 둔다
    if(c.sel){selCx=c.sel;cxs.forEach(function(x){var n=x.o.getContent();if(x.id===selCx)n.classList.add('on');else n.classList.remove('on');});paintPolys();}
    // spot = 검색에서 고른 역·학교·장소 — 그 자리에 주황 이름 표시 (지도 다시 그려도 남는다, 2026-11-16 사장님)
    if(c.spot){if(spotOv)spotOv.setMap(null);var sp=document.createElement('div');sp.className='spot';sp.innerHTML='<b>'+esc(c.spot)+'</b><i></i>';spotOv=new kakao.maps.CustomOverlay({map:map,position:new kakao.maps.LatLng(c.lat,c.lng),content:sp,yAnchor:1,zIndex:20});}
    map.setLevel(c.level);map.setCenter(new kakao.maps.LatLng(c.lat,c.lng));return;}
  // 내 위치 (2026-11-18 사장님) — 파란 점 + 퍼지는 원, 그 자리로 옮긴다
  if(c.type==='me'){var mp=new kakao.maps.LatLng(c.lat,c.lng);
    if(!window.__me){var me=document.createElement('div');me.className='me';me.innerHTML='<i></i><b></b>';window.__me=new kakao.maps.CustomOverlay({map:map,position:mp,content:me,yAnchor:.5,zIndex:30});}
    else{window.__me.setPosition(mp);window.__me.setMap(map);}
    if(c.level)map.setLevel(c.level);map.panTo(mp);return;}
  if(c.type==='bounds'){
    var keep={};
    (c.list||[]).forEach(function(b){keep[b.id]=1;if(polys[b.id])return;
      var path=b.rings.map(function(r){return r.map(function(q){return new kakao.maps.LatLng(q[1],q[0])})});
      polys[b.id]={p:new kakao.maps.Polygon({map:map,path:path,strokeWeight:1,strokeColor:b.color,strokeOpacity:.55,fillColor:b.color,fillOpacity:.04,zIndex:0})};});
    for(var id in polys){if(!keep[id]){polys[id].p.setMap(null);delete polys[id];}}
    paintPolys();return;}
  if(c.type!=='data')return;
  overlays.forEach(function(o){o.setMap(null)});overlays=[];
  // 단지 상자는 같은 단지면 지우지 않고 그대로 둔다 — 예전엔 자료가 올 때마다 전부 지우고 새로 그려 깜빡였다 (2026-11-17)
  var prev={};cxs.forEach(function(r){prev[r.id]=r;});cxs=[];
  (c.complexes||[]).forEach(function(x){
    // 작은 흰 말풍선 — 테두리·금액은 종류 색, 면적은 작은 회색 글자 (2026-11-16 사장님: 지도에서 너무 크다)
    var pc=!x.sale?'#4b5563':x.color;
    var sig=[x.lat,x.lng,x.color,x.sale,x.area,x.label,x.fresh,x.vac,x.news,x.tc].join('|'),old=prev[x.id];
    if(old&&old.sig===sig){delete prev[x.id];cxs.push(old);return;}
    if(old){old.o.setMap(null);delete prev[x.id];}
    var o=cxAdd(x.lat,x.lng,el('<div class="cx'+(x.id===selCx?' on':'')+'" style="--c:'+x.color+'"><div class="b" style="border-color:'+x.color+'"><div class="a">'+esc(x.area)+'</div><div class="p" style="color:'+pc+';font-size:'+(x.label.length>7?11:12)+'px">'+esc(x.label)+'</div></div><div class="t" style="border-top-color:'+x.color+'"></div>'+(x.fresh?'<div class="new">NEW</div>':'')+(x.vac?'<div class="vc">'+x.vac+'</div>':'')+(x.news?'<div class="nw">'+x.news+'</div>':'')+'</div>',function(){selCx=x.id;Array.prototype.forEach.call(document.querySelectorAll('.cx.on'),function(n){n.classList.remove('on')});o.getContent().classList.add('on');paintPolys();send({type:'tap',kind:'complex',id:x.id})}),1,2);
    var n=o.getContent();cxs.push({id:x.id,sig:sig,o:o,pos:o.getPosition(),w:n.offsetWidth||64,h:(n.offsetHeight||34),tc:x.tc||0,on:true});
  });
  for(var gone in prev)prev[gone].o.setMap(null);
  cxs.sort(function(a,b){return (b.id===selCx)-(a.id===selCx)||b.tc-a.tc;}); // 고른 단지는 늘 남긴다
  declutter();
  // 지역(시·도·구·동)·블럭 평균 — 같은 작은 말풍선, 위는 지역 이름 · 아래는 평균 매매가. 누르면 한 단계 가까이
  // 경공매 넓게 보기 — 지역 이름 말풍선 대신 원 안 숫자, 화면에서 겹치면 하나로 합쳐 건수를 더함 (2026-11-17 사장님)
  //  누르면: 한 지역이면 예전처럼 그 지역 한 단계 가까이, 합친 원이면 두 단계 확대해 흩어지게
  (function(){var list=(c.regions||[]).filter(function(x){return x.count!=null;});if(!list.length)return;
    var proj=map.getProjection(),G=60,out=[];
    list.slice().sort(function(a,b){return b.count-a.count;}).forEach(function(x){var p=proj.containerPointFromCoords(new kakao.maps.LatLng(x.lat,x.lng)),hit=null;
      for(var i=0;i<out.length;i++){if(Math.abs(out[i].x-p.x)<G&&Math.abs(out[i].y-p.y)<G){hit=out[i];break;}}
      if(hit){hit.list.push(x);hit.n+=x.count;}else out.push({x:p.x,y:p.y,list:[x],n:x.count});});
    out.forEach(function(g){var n=g.n,top=g.list[0],s=n>=1000?62:n>=100?54:n>=10?46:40,t=n.toLocaleString('ko-KR');
      add(top.lat,top.lng,el('<div class="dot" style="width:'+s+'px;height:'+s+'px;background:'+top.color+'"><b style="font-size:'+(t.length>=5?12:t.length>=4?13:15)+'px">'+t+'</b></div>',function(){
        if(g.list.length===1)send({type:'tap',kind:'region',id:top.id});
        else map.setLevel(Math.max(1,map.getLevel()-2),{anchor:new kakao.maps.LatLng(top.lat,top.lng),animate:{duration:300}});
      }),.5,4);});
  })();
  (c.regions||[]).filter(function(x){return x.count==null;}).forEach(function(x){
    add(x.lat,x.lng,el('<div class="cx"><div class="b" style="border-color:'+x.color+'"><div class="a" style="color:#374151">'+esc(x.name)+'</div><div class="p" style="color:'+x.color+'">'+esc(x.label)+'</div></div><div class="t" style="border-top-color:'+x.color+'"></div></div>',
      function(){send({type:'tap',kind:'region',id:x.id})}),1,2);
  });
  // 우리동네뉴스 — 공실 묶음과 같은 방식(ndraw): 기사가 바뀐 때만 다시 묶고, 확대·축소 때는 idle 에서 흩어지고 모인다
  (function(){var pts=(c.news||[]).slice().sort(function(a,b){return b.lat-a.lat||a.lng-b.lng;}),k=pts.map(function(x){return x.id}).join(',');
    if(k!==ns.key){ns.key=k;ns.pts=pts;ndraw();}})();
  // 분양 단지 (2026-11-26 사장님, 웹과 같은 모양) — 흰 바탕 · 2px 테두리 · [분양] 딱지 · 분양가 · 청약 단계, 꼬리는 흰 바탕에 선. 진행 보라 · 마감 짙은 회색
  (c.presales||[]).forEach(function(x){var k=x.color;
    add(x.lat,x.lng,el('<div style="position:relative;text-align:center;filter:drop-shadow(0 1px 2px rgba(0,0,0,.22))"><div style="background:#fff;border:2px solid '+k+';border-radius:6px;padding:2px 6px 3px;line-height:1.15;white-space:nowrap">'+
      '<div style="font-size:9.5px;font-weight:600;color:#6b7280"><span style="background:'+k+';color:#fff;border-radius:3px;padding:0 3px;margin-right:3px;font-size:8.5px;font-weight:800">분양</span>'+esc(x.area)+'</div>'+
      '<div style="font-size:12px;font-weight:800;color:'+k+'">'+esc(x.label)+'</div>'+
      '<div style="font-size:9.5px;font-weight:800;color:'+(x.done?'#6b7280':k)+'">'+esc(x.stage)+'</div></div>'+
      '<div style="width:9px;height:9px;margin:-6px auto 2px;background:#fff;border-right:2px solid '+k+';border-bottom:2px solid '+k+';transform:rotate(45deg)"></div></div>',
      function(){send({type:'tap',kind:'presale',id:x.id})}),1,3);});
  // 부동산 — 뉴스와 같은 방식(adraw): 바뀐 때만 다시 묶고, 확대·축소 때는 idle 에서 흩어지고 모인다
  (function(){var pts=(c.agencies||[]).map(function(x){return {id:x.id,lat:x.lat,lng:x.lng,nm:x.name};}).sort(function(a,b){return b.lat-a.lat||a.lng-b.lng;}),k=pts.map(function(x){return x.id}).join(',');
    if(k!==as.key){as.key=k;as.pts=pts;adraw();}})();
  // 공실 점이 바뀐 때만 다시 묶는다 (같은 자료가 다시 오면 그대로)
  if(c.points){var pts=c.points.slice().sort(function(a,b){return b.lat-a.lat||a.lng-b.lng;}),k=(c.vcolor||'')+'|'+pts.map(function(x){return x.id}).join(',');
    if(k!==vkey){vkey=k;vpts=pts;if(c.vcolor&&c.vcolor!==vcol){vcol=c.vcolor;vcl.forEach(function(g){if(g.o)g.o.setMap(null)});vcl=[];}vdraw();}}
};
</script></body></html>`;
}
