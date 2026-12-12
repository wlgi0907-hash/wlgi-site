/* WLGI 바람·해류 지도 — 홈페이지 삽입용
   쓰는 법: <section id="fm-flowmap"></section> 를 두고
            <link rel="stylesheet" href="mapdata/map.css">
            <script src="mapdata/map.js" defer></script> */
(function(){
const host = document.getElementById('flowmap');
if(!host) return;
host.innerHTML = `
  <div class="fm-wrap">
    <div class="fm-head">
      <h2>바람과 해류</h2>
      <span class="fm-sub">강화 남단에서 동아시아까지, 지금 부는 바람과 흐르는 바닷물</span>
    </div>
    <div class="fm-card">
      <div class="fm-bar">
        <div class="fm-ttl">실시간 지도<span id="fm-modeSub">바람과 조류</span></div>
        <div class="fm-segs">
          <div class="fm-seg" role="group" aria-label="범위">
            <button id="fm-sZoom" aria-pressed="true">강화 남단</button>
            <button id="fm-sKj"   aria-pressed="false">한반도·일본</button>
            <button id="fm-sEa"   aria-pressed="false">동아시아</button>
          </div>
          <div class="fm-seg" role="group" aria-label="레이어">
            <button id="fm-bWind" aria-pressed="false">바람</button>
            <button id="fm-bCur"  aria-pressed="false">조류</button>
            <button id="fm-bBoth" aria-pressed="true">둘 다</button>
          </div>
        </div>
      </div>
      <div class="stage" id="fm-stage">
        <canvas id="fm-cvBase"></canvas><canvas id="fm-cvFlow"></canvas><canvas id="fm-cvOver"></canvas>
        <div class="loading" id="fm-loading">지도 불러오는 중…</div>
        <div class="curnote" id="fm-curNote"></div>
        <div class="readout">
          <div class="row">
            <div class="lab" id="fm-roWindLab">바람</div>
            <div class="val"><b id="fm-roWind">—</b><em>m/s</em></div>
            <div class="arrowchip" id="fm-roWindDir"></div>
          </div>
          <div class="row">
            <div class="lab" id="fm-roCurLab">조류 <span style="opacity:.7">(추정)</span></div>
            <div class="val"><b id="fm-roCur">—</b><em>kn</em></div>
            <div class="arrowchip" id="fm-roCurDir"></div>
          </div>
        </div>
        <div class="legend">
          <div class="lab" id="fm-lgLab">바람 세기 (m/s)</div>
          <div class="bar wind" id="fm-lgBar"></div>
          <div class="ticks" id="fm-lgTicks"><span>0</span><span>8</span><span>16</span><span>24</span></div>
        </div>
      </div>
      <div class="timebar">
        <button class="nowbtn" id="fm-nowBtn">지금</button>
        <input type="range" id="fm-tSlider" min="0" max="11" step="0.05" value="0">
        <div class="timelab" id="fm-tLabel">—</div>
      </div>
      <div class="srcline">
        바람·해류 — <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>
        (기상 예보 · 해양 모델, CC BY 4.0) ·
        강화 남단 조류 — 외포리 조위 기반 <b style="color:#9fb0bf">추정</b> ·
        해안선 — GSHHG · 이동경로 — 문헌 기록 서식지를 잇는 <b style="color:#9fb0bf">모식도</b>
      </div>
    </div>
    <div class="fm-note">
      <b>강화 남단</b>은 염하·석모수로까지 보이는 고해상도, <b>한반도·일본</b>은 동해·황해 전체,
      <b>동아시아</b>는 저어새 월동지(대만·홍콩·하이난·베트남)와 도요·물떼새 이동경로까지 들어갑니다.
      바람과 해류는 실제 관측·모델 값이고, 강화 남단의 「조류」만 외포리 물때로 계산한 추정입니다.
      이동경로는 문헌에 기록된 서식지를 이은 모식도이며 실제 추적 경로가 아닙니다.
    </div>
  </div>`;

// 이 구역 안에서만 id 를 찾도록 (홈페이지의 다른 id 와 섞이지 않게)
const $ = id => host.querySelector('#fm-' + id);

/* ===================== 고정 자료 ===================== */
const TIDE = {
  "2026-12-02":["무시",[["05:39",202,0],["11:27",623,1],["17:44",205,0],["23:56",658,1]]],
  "2026-12-03":["1물",[["06:46",201,0],["12:45",626,1],["19:03",231,0]]],
  "2026-12-04":["2물",[["01:08",637,1],["07:51",182,0],["13:57",657,1],["20:21",227,0]]],
  "2026-12-05":["3물",[["02:14",639,1],["08:48",154,0],["14:57",701,1],["21:25",207,0]]]
};
try{ window.FM_TIDE = TIDE; }catch(e){}

// 강화 수로별 창조(밀물) 흐름이 향하는 방위각, 최강 유속(kn)
const CHAN = [
  {lon:126.320, lat:37.730, fd:  5, v:2.6}, {lon:126.330, lat:37.665, fd: 15, v:3.0},
  {lon:126.345, lat:37.600, fd: 25, v:2.4}, {lon:126.300, lat:37.555, fd: 50, v:1.6},
  {lon:126.420, lat:37.570, fd: 35, v:1.8}, {lon:126.520, lat:37.585, fd: 10, v:2.2},
  {lon:126.525, lat:37.615, fd:  5, v:3.0}, {lon:126.555, lat:37.700, fd: 30, v:2.6},
  {lon:126.660, lat:37.760, fd: 80, v:1.6}, {lon:126.270, lat:37.740, fd: 60, v:1.6},
  {lon:126.230, lat:37.500, fd: 45, v:1.4}, {lon:126.560, lat:37.500, fd: 15, v:1.4},
  {lon:126.200, lat:37.620, fd: 40, v:1.5}
];

const SPOTS_ZOOM = [
  {n:"장화리", lon:126.358, lat:37.597}, {n:"여차리", lon:126.383, lat:37.588},
  {n:"동막",   lon:126.425, lat:37.577}, {n:"선두리", lon:126.470, lat:37.586},
  {n:"동검도", lon:126.542, lat:37.608}, {n:"초지리", lon:126.524, lat:37.616},
  {n:"외포리", lon:126.375, lat:37.715}, {n:"교동도", lon:126.277, lat:37.775}
];
const SPOTS_KJ = [
  {n:"강화도", lon:126.46, lat:37.64, big:true},
  {n:"백령도", lon:124.71, lat:37.96}, {n:"금강하구", lon:126.60, lat:36.00},
  {n:"순천만", lon:127.51, lat:34.88}, {n:"제주", lon:126.53, lat:33.40},
  {n:"규슈", lon:130.60, lat:32.70},   {n:"두만강 하구", lon:130.60, lat:42.30}
];
// 저어새 주요 서식지 (번식 b / 중간기착 s / 월동 w)
const SPOTS_EA = [
  {n:"강화도", lon:126.46, lat:37.64, big:true, k:'b'},
  {n:"칠산도", lon:126.30, lat:35.40, k:'b'},
  {n:"랴오닝", lon:121.50, lat:39.50, k:'b'},
  {n:"두만강 하구", lon:130.60, lat:42.30, k:'b'},
  {n:"충밍 둥탄", lon:121.90, lat:31.50, k:'s'},
  {n:"원저우만", lon:121.00, lat:27.90, k:'s'},
  {n:"쩡원강 하구", lon:120.10, lat:23.10, k:'w'},
  {n:"딥베이·마이포", lon:114.00, lat:22.50, k:'w'},
  {n:"하이난", lon:110.30, lat:19.90, k:'w'},
  {n:"홍강 삼각주", lon:106.60, lat:20.30, k:'w'},
  {n:"규슈", lon:130.40, lat:32.80, k:'w'},
  {n:"오키나와", lon:127.80, lat:26.30, k:'w'},
  {n:"제주", lon:126.53, lat:33.40, k:'w'}
];

// 저어새 이동 모식도 (문헌에 기록된 서식지를 잇는 개념선)
const SPOON_ROUTES = [
  [[126.46,37.64],[124.5,35.0],[121.9,31.5],[121.0,27.9],[120.1,23.1]],
  [[121.0,27.9],[117.5,24.5],[114.0,22.5],[110.3,19.9]],
  [[114.0,22.5],[110.0,21.2],[106.6,20.3]],
  [[126.46,37.64],[126.5,33.4],[130.4,32.8]],
  [[130.4,32.8],[129.0,29.5],[127.8,26.3]],
  [[121.5,39.5],[124.0,38.5],[126.46,37.64]],
  [[130.6,42.3],[128.5,39.5],[126.46,37.64]]
];
// 도요·물떼새 EAAF 이동 모식도
const WADER_ROUTES = [
  [[150,54],[143,48],[136,43],[130,39],[126.5,36.5],[124,32],[121,26],[117,17],[113,8]],
  [[132,54],[129,47],[127,41],[126.3,37],[123.5,30],[122,21],[124,10]]
];

const SCALES = {
  zoom:{ label:'강화 남단',   clon:126.455, clat:37.635, lonSpan:0.50, latSpan:0.305,
         coast:'zoom', grid:'zoom', spots:SPOTS_ZOOM, cur:'tide', coastW:1.2,
         curNote:'외포리 물때 기반 <b>추정</b>' },
  kj:  { label:'한반도·일본', clon:132.0,  clat:36.8,  lonSpan:22.0, latSpan:14.0,
         coast:'near', grid:'kj',  spots:SPOTS_KJ,   cur:'sea',  coastW:0.9,
         curNote:'해류 — Open-Meteo 해양 모델' },
  ea:  { label:'동아시아',    clon:122.0,  clat:30.0,  lonSpan:46.0, latSpan:46.0, ratio:'1/1',
         coast:'far',  grid:'ea',  spots:SPOTS_EA,   cur:'sea',  coastW:0.7,
         curNote:'해류 — Open-Meteo 해양 모델', routes:true }
};

const DIR16 = ["북","북북동","북동","동북동","동","동남동","남동","남남동",
               "남","남남서","남서","서남서","서","서북서","북서","북북서"];
const dirName = d => DIR16[Math.round(((d%360)+360)%360/22.5)%16];
const KMH2KN = 0.539957;

/* ===================== 상태 ===================== */
let COASTS = {}, FIELD = {}, ready = false;
let scaleName = 'zoom', mode = 'both';
let tIndex = 0, followNow = true;
let BASE_MS = Date.parse("2026-12-03T10:00:00+09:00");
const LIVE = !/claude\.ai|anthropic/.test(location.hostname);

const S = () => SCALES[scaleName];
const coast = () => COASTS[S().coast];
const grid  = () => FIELD[S().grid].wind;
const sea   = () => FIELD[S().grid].sea;
const curMs = () => BASE_MS + tIndex*3600*1000;

const fmtClock = ms => new Intl.DateTimeFormat('ko-KR',
  {timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(ms));
const fmtDay = ms => new Intl.DateTimeFormat('ko-KR',
  {timeZone:'Asia/Seoul',month:'numeric',day:'numeric'}).format(new Date(ms));
const ymdKST = ms => new Intl.DateTimeFormat('en-CA',
  {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ms));

/* ===================== 격자 보간 ===================== */
function sample(g, ai, bi, i0, i1, f){
  const V=g.v[ai][bi], D=g.d[ai][bi];
  if(V[i0]===null || V[i1]===null || D[i0]===null || D[i1]===null) return null;
  const sp = V[i0]*(1-f) + V[i1]*f;
  const d0 = D[i0]*Math.PI/180, d1 = D[i1]*Math.PI/180;
  const d  = Math.atan2(Math.sin(d0)*(1-f)+Math.sin(d1)*f,
                        Math.cos(d0)*(1-f)+Math.cos(d1)*f);
  return [sp, d];
}
// toward: true면 각도가 '흘러가는 쪽'(해류), false면 '불어오는 쪽'(바람)
function interp(g, lon, lat, ti, toward){
  const i0 = Math.max(0, Math.min(10, Math.floor(ti)));
  const f  = Math.max(0, Math.min(1, ti - i0));
  const i1 = Math.min(11, i0+1);
  const {lats, lons} = g;
  let a = 0; while(a < lats.length-2 && lat > lats[a+1]) a++;
  let b = 0; while(b < lons.length-2 && lon > lons[b+1]) b++;
  let ty = Math.max(0, Math.min(1, (lat - lats[a])/(lats[a+1]-lats[a])));
  let tx = Math.max(0, Math.min(1, (lon - lons[b])/(lons[b+1]-lons[b])));
  tx = tx*tx*(3-2*tx); ty = ty*ty*(3-2*ty);   // smoothstep: 셀 경계에서 기울기 0
  const ws = [(1-tx)*(1-ty), tx*(1-ty), (1-tx)*ty, tx*ty];
  const ps = [sample(g,a,b,i0,i1,f), sample(g,a,b+1,i0,i1,f),
              sample(g,a+1,b,i0,i1,f), sample(g,a+1,b+1,i0,i1,f)];
  const sgn = toward ? 1 : -1;
  let u=0, v=0, wsum=0;
  for(let i=0;i<4;i++){
    const q = ps[i]; if(!q || ws[i]<=0) continue;
    u += ws[i]*sgn*q[0]*Math.sin(q[1]);
    v += ws[i]*sgn*q[0]*Math.cos(q[1]);
    wsum += ws[i];
  }
  if(wsum < 0.35) return null;      // 주변이 거의 육지면 자료 없음
  return [u/wsum, v/wsum];
}
function windAt(lon, lat, ti){ return interp(grid(), lon, lat, ti, false) || [0,0]; }

/* ===================== 물때·조류·해류 ===================== */
// 홈페이지가 가진 외포리 물때(window.WLGI_OEPO, 몇 달치)를 먼저 쓰고, 없으면 내장 자료.
// (12-12: 내장 자료가 12-05까지뿐이라 그 뒤로 조류가 0으로 계산돼 지도에 아무것도 안 그려졌음)
const TIDES = (window.WLGI_OEPO && Object.keys(window.WLGI_OEPO).length) ? window.WLGI_OEPO : TIDE;
const EXT = [];
Object.keys(TIDES).sort().forEach(d=>{
  const rows = TIDES[d] && TIDES[d][1]; if(!rows) return;
  rows.forEach(([hm,h])=>EXT.push({ms:Date.parse(d+"T"+hm+":00+09:00"), h}));
});
EXT.sort((x,y)=>x.ms-y.ms);
const LUNAR_DAY = 89428000;   // 24시간 50분 28초: 자료 밖 시각은 이 주기로 당겨 와 근사

function tideAt(ms){
  if(EXT.length >= 4){
    const first = EXT[0].ms, lastMs = EXT[EXT.length-1].ms;
    if(ms > lastMs) ms -= Math.ceil((ms - lastMs)/LUNAR_DAY)*LUNAR_DAY;
    else if(ms < first) ms += Math.ceil((first - ms)/LUNAR_DAY)*LUNAR_DAY;
  }
  let i = 0;
  while(i < EXT.length-2 && ms > EXT[i+1].ms) i++;
  const A = EXT[i], B = EXT[i+1], T = B.ms - A.ms;
  const p = Math.max(0, Math.min(1, (ms - A.ms)/T));
  const mid = (A.h+B.h)/2, amp = (A.h-B.h)/2, hrs = T/3600000;
  const dh = -amp*(Math.PI/hrs)*Math.sin(Math.PI*p);
  const maxSlope = Math.abs(amp)*(Math.PI/hrs);
  return {h: mid + amp*Math.cos(Math.PI*p), dh, rising: dh > 0,
          f: maxSlope ? Math.abs(dh)/maxSlope : 0};
}

// 강화 근접 보기에서만: 외포리 물때로 설명되는 범위
const COV_LON = 126.45, COV_LAT = 37.62, COV_IN = 0.45, COV_OUT = 1.15;
function coverage(lon, lat){
  if(S().cur !== 'tide') return 1;
  const d = Math.hypot((lon-COV_LON)*0.79, lat-COV_LAT);
  if(d <= COV_IN) return 1;
  if(d >= COV_OUT) return 0;
  const u = (d-COV_IN)/(COV_OUT-COV_IN);
  return 1 - u*u*(3-2*u);
}

function tidalCurrent(lon, lat, ms){
  const t = tideAt(ms);
  let wsum=0, ex=0, ey=0, vs=0;
  for(const c of CHAN){
    const dx = (c.lon-lon)*0.79, dy = c.lat-lat;
    const d2 = dx*dx+dy*dy + 1e-6, w = 1/(d2*d2);
    const bearing = (t.rising ? c.fd : c.fd+180)*Math.PI/180;
    ex += w*Math.sin(bearing); ey += w*Math.cos(bearing);
    vs += w*c.v; wsum += w;
  }
  const bear = Math.atan2(ex/wsum, ey/wsum);
  const spd = (vs/wsum)*t.f*coverage(lon, lat);
  return [spd*Math.sin(bear), spd*Math.cos(bear), spd, (bear*180/Math.PI+360)%360, t];
}

// 해류(해양 모델): km/h → kn
function oceanCurrent(lon, lat, ti){
  const r = interp(sea(), lon, lat, ti, true);
  if(!r) return [0,0,0,0,null];
  const u = r[0]*KMH2KN, v = r[1]*KMH2KN;
  return [u, v, Math.hypot(u,v), (Math.atan2(u,v)*180/Math.PI+360)%360, null];
}

function currentAt(lon, lat, ms){
  return S().cur === 'tide' ? tidalCurrent(lon, lat, ms)
                            : oceanCurrent(lon, lat, tIndex);
}

/* ===================== 지도 ===================== */
const stage = $('stage');
const cvBase = $('cvBase'), ctxB = cvBase.getContext('2d');
const cvFlow = $('cvFlow'), ctxF = cvFlow.getContext('2d');
const cvOver = $('cvOver'), ctxO = cvOver.getContext('2d');

let VIEW = {lon0:0, lon1:0, lat0:0, lat1:0};
let W=0, H=0, DPR=1, maskData=null, MW=0, MH=0;

function computeView(){
  const s = S(), asp = W/H, k = Math.cos(s.clat*Math.PI/180);
  let lonSpan = s.lonSpan, latSpan = s.latSpan;
  if(lonSpan*k/latSpan < asp) lonSpan = latSpan*asp/k; else latSpan = lonSpan*k/asp;
  VIEW = {lon0:s.clon-lonSpan/2, lon1:s.clon+lonSpan/2,
          lat0:s.clat-latSpan/2, lat1:s.clat+latSpan/2};
}
const X = lon => (lon-VIEW.lon0)/(VIEW.lon1-VIEW.lon0)*W;
const Y = lat => (VIEW.lat1-lat)/(VIEW.lat1-VIEW.lat0)*H;
const LON = x => VIEW.lon0 + x/W*(VIEW.lon1-VIEW.lon0);
const LAT = y => VIEW.lat1 - y/H*(VIEW.lat1-VIEW.lat0);

function tracePath(ctx, sx, sy){
  ctx.beginPath();
  for(const poly of coast().land){
    const o = poly.o;
    ctx.moveTo(X(o[0][0])*sx, Y(o[0][1])*sy);
    for(let i=1;i<o.length;i++) ctx.lineTo(X(o[i][0])*sx, Y(o[i][1])*sy);
    ctx.closePath();
    for(const h of poly.h){
      ctx.moveTo(X(h[0][0])*sx, Y(h[0][1])*sy);
      for(let i=1;i<h.length;i++) ctx.lineTo(X(h[i][0])*sx, Y(h[i][1])*sy);
      ctx.closePath();
    }
  }
}

let fieldCv = null, fieldT = null, fieldMode = null;

// 속도를 색으로 깐 배경 (earth.nullschool 방식) — 낮은 해상도로 만들고 늘려 부드럽게
function buildField(){
  const fw = Math.max(40, Math.round(W/10)), fh = Math.max(40, Math.round(H/10));
  if(!fieldCv) fieldCv = document.createElement('canvas');
  fieldCv.width = fw; fieldCv.height = fh;
  const fx = fieldCv.getContext('2d');
  const img = fx.createImageData(fw, fh), d = img.data;
  const curOnly = (mode === 'cur');
  const ms = curMs();
  // 해류 보기: 자료 없는 칸(육지 쪽)을 둘레 바다 값으로 메워 검은 얼룩(먹물)이 생기지 않게
  let seaSp = null;
  if(curOnly && S().cur !== 'tide'){
    seaSp = new Float32Array(fw*fh);
    for(let j=0;j<fh;j++){
      const lat = LAT((j+0.5)/fh*H);
      for(let i=0;i<fw;i++){
        const r = oceanCurrent(LON((i+0.5)/fw*W), lat, tIndex);
        seaSp[j*fw+i] = r[2] > 0 ? r[2] : NaN;
      }
    }
    for(let pass=0; pass<fw+fh; pass++){
      const nx = seaSp.slice(); let left = 0;
      for(let j=0;j<fh;j++) for(let i=0;i<fw;i++){
        const q = j*fw+i; if(!isNaN(seaSp[q])) continue;
        let s=0, n=0;
        if(i>0    && !isNaN(seaSp[q-1]))  { s+=seaSp[q-1];  n++; }
        if(i<fw-1 && !isNaN(seaSp[q+1]))  { s+=seaSp[q+1];  n++; }
        if(j>0    && !isNaN(seaSp[q-fw])) { s+=seaSp[q-fw]; n++; }
        if(j<fh-1 && !isNaN(seaSp[q+fw])) { s+=seaSp[q+fw]; n++; }
        if(n) nx[q] = s/n; else left++;
      }
      seaSp = nx; if(!left) break;
    }
  }
  let k = 0;
  for(let j=0;j<fh;j++){
    const lat = LAT((j+0.5)/fh*H);
    for(let i=0;i<fw;i++){
      const lon = LON((i+0.5)/fw*W);
      let c, a;
      if(seaSp){
        const sp = seaSp[j*fw+i];
        c = rampRGB(curStops(), isNaN(sp) ? 0 : sp);
        a = 255;
      }else if(curOnly){
        const r = currentAt(lon, lat, ms);
        c = rampRGB(curStops(), r[2]);
        a = r[2] > 0 ? Math.round(255*Math.min(1, coverage(lon,lat)*1.2))
                     : (S().cur==='tide' ? 0 : 150);  // 자료 없는 바다는 옅게
      }else{
        const [u,v] = windAt(lon, lat, tIndex);
        c = rampRGB(WSTOPS, Math.hypot(u,v));
        a = 255;
      }
      d[k++]=c[0]; d[k++]=c[1]; d[k++]=c[2]; d[k++]=a;
    }
  }
  fx.putImageData(img, 0, 0);
  fieldT = tIndex; fieldMode = mode;
}

function drawGrid(){
  const span = VIEW.lon1 - VIEW.lon0;
  const stepv = span > 8 ? 5 : span > 2 ? 1 : span > 0.8 ? 0.25 : 0.1;
  ctxB.save();
  ctxB.strokeStyle = 'rgba(255,255,255,.07)';
  ctxB.lineWidth = Math.max(1, 0.7*DPR);
  ctxB.beginPath();
  for(let v=Math.ceil(VIEW.lon0/stepv)*stepv; v<=VIEW.lon1; v+=stepv){
    const x = X(v); ctxB.moveTo(x,0); ctxB.lineTo(x,H);
  }
  for(let v=Math.ceil(VIEW.lat0/stepv)*stepv; v<=VIEW.lat1; v+=stepv){
    const y = Y(v); ctxB.moveTo(0,y); ctxB.lineTo(W,y);
  }
  ctxB.stroke();
  ctxB.restore();
}

function drawBase(){
  ctxB.clearRect(0,0,W,H);
  ctxB.fillStyle = '#05080f'; ctxB.fillRect(0,0,W,H);

  buildField();
  ctxB.save();
  ctxB.imageSmoothingEnabled = true; ctxB.imageSmoothingQuality = 'high';
  ctxB.globalAlpha = 0.95;
  ctxB.drawImage(fieldCv, 0, 0, W, H);
  ctxB.restore();

  drawGrid();

  // 해안선은 채우지 않고 선만 (earth 방식)
  ctxB.save();
  tracePath(ctxB,1,1);
  ctxB.lineWidth = Math.max(1, S().coastW*DPR);
  ctxB.strokeStyle = 'rgba(226,235,245,.62)';
  ctxB.stroke();
  ctxB.restore();

  MW = Math.max(60, Math.round(W/3)); MH = Math.max(60, Math.round(H/3));
  const mc = document.createElement('canvas'); mc.width=MW; mc.height=MH;
  const mx = mc.getContext('2d');
  tracePath(mx, MW/W, MH/H);
  mx.fillStyle='#fff'; mx.fill('evenodd');
  maskData = mx.getImageData(0,0,MW,MH).data;
}

function isWater(px, py){
  if(!maskData) return true;
  const mx = Math.floor(px/W*MW), my = Math.floor(py/H*MH);
  if(mx<0||my<0||mx>=MW||my>=MH) return true;
  return maskData[(my*MW+mx)*4+3] < 128;
}

function smoothPath(ctx, pts){
  ctx.beginPath();
  ctx.moveTo(X(pts[0][0]), Y(pts[0][1]));
  for(let i=0;i<pts.length-1;i++){
    const p0 = pts[i], p1 = pts[i+1];
    const mx = (X(p0[0])+X(p1[0]))/2, my = (Y(p0[1])+Y(p1[1]))/2;
    ctx.quadraticCurveTo(X(p0[0]), Y(p0[1]), mx, my);
  }
  const last = pts[pts.length-1];
  ctx.lineTo(X(last[0]), Y(last[1]));
}
function drawRoutes(){
  ctxO.save();
  ctxO.lineCap='round'; ctxO.lineJoin='round';
  // 도요·물떼새 (EAAF)
  for(const r of WADER_ROUTES){
    ctxO.setLineDash([]);
    ctxO.lineWidth = 5*DPR; ctxO.strokeStyle = 'rgba(6,14,22,.55)';
    smoothPath(ctxO, r); ctxO.stroke();
    ctxO.lineWidth = 2.2*DPR; ctxO.strokeStyle = 'rgba(243,171,30,.92)';
    smoothPath(ctxO, r); ctxO.stroke();
  }
  // 저어새
  for(const r of SPOON_ROUTES){
    ctxO.setLineDash([7*DPR, 5*DPR]);
    ctxO.lineWidth = 4.4*DPR; ctxO.strokeStyle = 'rgba(6,14,22,.5)';
    smoothPath(ctxO, r); ctxO.stroke();
    ctxO.lineWidth = 1.9*DPR; ctxO.strokeStyle = 'rgba(244,234,23,.95)';
    smoothPath(ctxO, r); ctxO.stroke();
  }
  ctxO.setLineDash([]);
  ctxO.restore();
}

function label(txt, x, y, color, size, dx){
  ctxO.font = `${size*DPR}px 'Noto Sans KR', sans-serif`;
  ctxO.lineWidth = 3.2*DPR; ctxO.strokeStyle = 'rgba(6,13,20,.85)';
  ctxO.strokeText(txt, x+dx, y);
  ctxO.fillStyle = color; ctxO.fillText(txt, x+dx, y);
}

function drawOverlay(){
  ctxO.clearRect(0,0,W,H);
  ctxO.save();
  ctxO.textBaseline = 'middle';
  if(S().routes) drawRoutes();

  const KIND = {b:'#F4EA17', s:'#FCF4B6', w:'#8FE3C0'};
  for(const sp of S().spots){
    const x = X(sp.lon), y = Y(sp.lat);
    if(x<-40||x>W+40||y<0||y>H) continue;
    const r = sp.big ? 5*DPR : 3.1*DPR;
    ctxO.beginPath(); ctxO.arc(x,y,r,0,7);
    ctxO.fillStyle = sp.big ? '#F4EA17' : (KIND[sp.k] || 'rgba(252,244,182,.92)');
    ctxO.fill();
    ctxO.lineWidth = 1.2*DPR; ctxO.strokeStyle='rgba(0,0,0,.55)'; ctxO.stroke();
    label(sp.n, x, y, sp.big ? '#FCF4B6' : 'rgba(243,241,238,.95)',
          sp.big?13:11, (r+4)*DPR);
  }

  if(S().routes){
    label('← 시베리아·알래스카', X(140), Y(52.5), 'rgba(243,171,30,.95)', 12, 0);
    label('동남아·호주 →', X(112), Y(9.5), 'rgba(243,171,30,.95)', 12, 0);
  }
  ctxO.restore();
}

/* ===================== 입자 ===================== */
const TRAIL = 64;          // 바람 자취 길이(프레임 수)
const TRAIL_C = 34;        // 조류·해류 자취 길이
const HEAD  = 20;          // 앞쪽을 더 밝게 그릴 구간
let pw = [], pc = [];

function seed(p){
  p.x = Math.random()*W; p.y = Math.random()*H;
  p.age = Math.random()*TRAIL*3|0; p.pts = [p.x, p.y];
}
// 조류 입자는 유효 범위 안의 바다에만 뿌린다 (경도·위도 공간에서 뽑는다)
function seedCur(p){
  const tide = S().cur === 'tide';
  for(let i=0;i<60;i++){
    let x, y, lon, lat;
    if(tide){
      const a = Math.random()*Math.PI*2, r = Math.sqrt(Math.random())*COV_OUT*0.92;
      lon = COV_LON + (r*Math.cos(a))/0.79; lat = COV_LAT + r*Math.sin(a);
      x = X(lon); y = Y(lat);
      if(x<0||x>W||y<0||y>H) continue;
      if(coverage(lon,lat) < 0.08) continue;
    }else{
      x = Math.random()*W; y = Math.random()*H;
      lon = LON(x); lat = LAT(y);
      if(interp(sea(), lon, lat, tIndex, true) === null) continue;
    }
    if(!isWater(x,y)) continue;
    p.x=x; p.y=y; p.age=Math.random()*TRAIL*3|0; p.pts=[x,y]; return true;
  }
  p.x=-999; p.y=-999; p.age=0; p.pts=[]; return false;
}
function initParticles(){
  pw = []; pc = [];
  const nw = Math.max(400, Math.min(2200, Math.round(W*H/2400)));
  for(let i=0;i<nw;i++){ const p={}; seed(p); pw.push(p); }
  // 유효 범위가 화면에서 차지하는 넓이에 맞춰 조류 입자 수를 정한다
  let area;
  if(S().cur === 'tide'){
    const rpx = (COV_OUT/0.79)/(VIEW.lon1-VIEW.lon0)*W;
    area = Math.min(W*H*0.55, Math.PI*rpx*rpx);
  } else area = W*H*0.5;
  const nc = Math.max(45, Math.min(520, Math.round(area/2600)));
  for(let i=0;i<nc;i++){ const p={}; seedCur(p); pc.push(p); }
}

const WSTOPS = [[0,[26,42,107]],[3,[29,79,160]],[6,[37,131,180]],[9,[47,180,154]],
                [12,[68,212,122]],[15,[126,232,92]],[19,[198,242,90]],[24,[246,247,160]]];
const CSTOPS = [[0,[6,36,31]],[0.9,[10,74,58]],[1.8,[14,122,92]],[2.7,[19,168,116]],
                [3.6,[39,207,138]],[4.5,[111,240,180]]];
const CSTOPS_SEA = [[0,[6,34,29]],[0.3,[10,76,59]],[0.6,[14,126,95]],[0.9,[19,172,119]],
                    [1.2,[42,210,141]],[1.6,[120,242,184]]];
const curStops = () => S().cur==='tide' ? CSTOPS : CSTOPS_SEA;
function rampRGB(stops, s){
  let i=0; while(i<stops.length-2 && s>stops[i+1][0]) i++;
  const a=stops[i], b=stops[i+1];
  const t=Math.max(0,Math.min(1,(s-a[0])/(b[0]-a[0])));
  return [Math.round(a[1][0]*(1-t)+b[1][0]*t),
          Math.round(a[1][1]*(1-t)+b[1][1]*t),
          Math.round(a[1][2]*(1-t)+b[1][2]*t)];
}
const ramp = (stops,v) => { const c = rampRGB(stops,v); return `rgb(${c[0]},${c[1]},${c[2]})`; };

// 지나온 자취를 하나의 선으로 그린다 (꼬리는 흐리게, 머리는 또렷하게)
// 점들을 중점 이차 베지에로 이어 물 흐르듯 부드러운 곡선으로 그린다
function curvePath(q, from){
  ctxF.beginPath();
  ctxF.moveTo(q[from], q[from+1]);
  let i = from + 2;
  for(; i < q.length-2; i += 2){
    const mx = (q[i] + q[i+2])/2, my = (q[i+1] + q[i+3])/2;
    ctxF.quadraticCurveTo(q[i], q[i+1], mx, my);
  }
  ctxF.lineTo(q[q.length-2], q[q.length-1]);
}
function strokeTrail(q, color, lw, aTail, aHead){
  if(q.length < 8) return;
  ctxF.strokeStyle = color; ctxF.lineWidth = lw;
  ctxF.globalAlpha = aTail;
  curvePath(q, 0); ctxF.stroke();
  const h = Math.max(0, q.length - HEAD*2);
  if(q.length - h >= 8){
    ctxF.globalAlpha = aHead;
    curvePath(q, h); ctxF.stroke();
  }
}

let raf=null, last=0;
function step(ts){
  raf = requestAnimationFrame(step);
  if(!ready) return;
  const dt = Math.min(50, ts-last || 16); last = ts;
  ctxF.clearRect(0,0,W,H);

  const ms = curMs();
  const scaleW = W * 0.000125 * (dt/16);
  // 조류(최대 3kn대)와 해류(0.1~1.5kn대)는 속도 폭이 달라 배율을 따로 둔다
  const scaleC = W * (S().cur==='tide' ? 0.00035 : 0.0018) * (dt/16);
  ctxF.lineCap='round'; ctxF.lineJoin='round';

  if(mode==='wind'||mode==='both'){
    const both = (mode==='both');
    for(const p of pw){
      const [u0,v0] = windAt(LON(p.x), LAT(p.y), tIndex);
      const hx = p.x + u0*scaleW*0.5, hy = p.y - v0*scaleW*0.5;
      const [u,v] = windAt(LON(hx), LAT(hy), tIndex);
      const sp = Math.hypot(u,v);
      p.x += u*scaleW; p.y -= v*scaleW;
      p.pts.push(p.x, p.y);
      if(p.pts.length > TRAIL*2) p.pts.splice(0, p.pts.length - TRAIL*2);
      strokeTrail(p.pts, 'rgba(255,255,255,1)', (0.6 + Math.min(0.55, sp/24))*DPR,
                  both ? 0.34 : 0.46, both ? 0.72 : 0.92);
      p.age++;
      if(p.age>TRAIL*4 || p.x<-20||p.x>W+20||p.y<-20||p.y>H+20) seed(p);
    }
  }
  if((mode==='cur'||mode==='both')){
    const cw0 = scaleName==='zoom' ? 1.1 : 0.85, cw1 = scaleName==='zoom' ? 1.2 : 0.9;
    for(const p of pc){
      const lo = LON(p.x), la = LAT(p.y);
      const c0 = currentAt(lo, la, ms);
      const hx = p.x + c0[0]*scaleC*0.5, hy = p.y - c0[1]*scaleC*0.5;
      const [u,v,sp] = currentAt(LON(hx), LAT(hy), ms);
      p.x += u*scaleC; p.y -= v*scaleC;
      p.pts.push(p.x, p.y);
      if(p.pts.length > TRAIL_C*2) p.pts.splice(0, p.pts.length - TRAIL_C*2);
      const lw = (cw0 + Math.min(cw1, sp/2.1))*DPR;
      strokeTrail(p.pts, 'rgba(2,20,16,1)', lw+1.8*DPR, 0.32, 0.58);
      strokeTrail(p.pts, mode==='cur' ? 'rgba(255,255,255,1)' : 'rgba(190,255,228,1)',
                  lw, 0.55, 1);
      p.age++;
      if(p.age>TRAIL_C*5 || sp<=0 || coverage(lo,la)<0.06 || !isWater(p.x,p.y)
         || p.x<0||p.x>W||p.y<0||p.y>H) seedCur(p);
    }
  }
  ctxF.globalAlpha = 1;
}

/* ===================== 표시 ===================== */
const arrowSVG = (deg,color) =>
  `<svg viewBox="0 0 24 24" style="transform:rotate(${deg}deg)">
    <path d="M12 3 L12 21 M12 3 L7 9 M12 3 L17 9" fill="none" stroke="${color}"
      stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function showWind(lon, lat){
  const [u,v] = windAt(lon, lat, tIndex);
  const sp = Math.hypot(u,v), from = (Math.atan2(-u,-v)*180/Math.PI+360)%360;
  $('roWind').textContent = sp.toFixed(1);
  $('roWindDir').innerHTML =
    arrowSVG((from+180)%360,'#8fe3c0') + `<span>${dirName(from)}풍</span>`;
  return [sp, from];
}
function showCur(lon, lat){
  const [,,sp,dir,t] = currentAt(lon, lat, curMs());
  $('roCur').textContent = sp.toFixed(sp<1?2:1);
  $('roCurDir').innerHTML = (t && sp < 0.05)
    ? '<span>정조 · 물 흐름이 멈춘 때</span>'
    : sp > 0
    ? arrowSVG(dir,'#27CF8A') +
      `<span>${dirName(dir)}쪽${t ? ' · ' + (t.rising?'창조':'낙조') : ''}</span>`
    : '<span style="color:var(--dim)">자료 없음</span>';
}

function refreshReadout(){
  if(!ready) return;
  const ms = curMs();
  const tide = S().cur === 'tide';
  const [wsp, wfrom] = showWind(126.43, 37.57);
  $('roWindLab').textContent =
    tide ? '바람' : '바람 · 강화 남단';
  $('roCurLab').innerHTML =
    tide ? '조류 <span style="opacity:.7">(추정)</span>' : '해류 · 강화 앞바다';
  showCur(126.47, 37.575);

  // 홈페이지에 물때·날씨 카드가 이미 있으면 그 카드도 같이 갱신한다 (없으면 건너뜀)
  if($('tideH')){
    const t = tideAt(ms);
    $('tideH').innerHTML = Math.round(t.h) + '<small>cm</small>';
    const st = $('tideState');
    st.textContent = t.rising ? '밀물 (들물)' : '썰물 (날물)';
    st.className = 'state' + (t.rising ? '' : ' ebb');
    const day = TIDES[ymdKST(ms)];
    $('tideMul').textContent = day ? day[0] : '';
    const nh = EXT.find(e=>e.ms>ms && e.h>400), nl = EXT.find(e=>e.ms>ms && e.h<=400);
    $('nextHigh').textContent = nh ? `${fmtDay(nh.ms)} ${fmtClock(nh.ms)} · ${nh.h}cm` : '—';
    $('nextLow').textContent  = nl ? `${fmtDay(nl.ms)} ${fmtClock(nl.ms)} · ${nl.h}cm` : '—';

    $('wxWind').innerHTML = wsp.toFixed(1) + '<small>m/s</small>';
    $('wxDirChip').innerHTML =
      arrowSVG((wfrom+180)%360,'#8fe3c0') +
      `<span style="font-size:12px;color:var(--dim)">바람이 불어가는 쪽</span>`;
    $('wxDirName').textContent = `${dirName(wfrom)}풍 ${Math.round(wfrom)}°`;
    $('wxTime').textContent = `${fmtDay(ms)} ${fmtClock(ms)}`;
  }

  $('tLabel').textContent =
    (Math.abs(tIndex) < 0.02 ? '지금 ' : '') + fmtClock(ms);
  $('tSlider').style.setProperty('--p', (tIndex/11*100)+'%');
}

/* ===================== 조작 ===================== */
function syncLegend(){
  const cur = (mode==='cur');
  const tide = S().cur === 'tide';
  $('lgLab').textContent =
    cur ? (tide ? '조류 세기 (kn, 추정)' : '해류 세기 (kn)') : '바람 세기 (m/s)';
  $('lgBar').className = 'bar ' + (cur ? 'cur' : 'wind');
  $('lgTicks').innerHTML = cur
    ? (tide ? '<span>0</span><span>1.5</span><span>3</span><span>4.5</span>'
            : '<span>0</span><span>0.5</span><span>1</span><span>1.5</span>')
    : '<span>0</span><span>8</span><span>16</span><span>24</span>';
}
function setMode(m){
  mode = m;
  $('bWind').setAttribute('aria-pressed', m==='wind');
  $('bCur').setAttribute('aria-pressed',  m==='cur');
  $('bBoth').setAttribute('aria-pressed', m==='both');
  const tide = S().cur === 'tide';
  $('modeSub').textContent =
    m==='wind' ? '바람' : m==='cur' ? (tide?'조류':'해류')
               : (tide ? '바람과 조류' : '바람과 해류');
  $('bCur').textContent = tide ? '조류' : '해류';
  syncLegend();
  const note = $('curNote');
  const showNote = !!S().curNote && (m==='cur'||m==='both');
  note.style.display = showNote ? 'block' : 'none';
  if(showNote) note.innerHTML = S().curNote;
  if(fieldMode !== mode){ drawBase(); drawOverlay(); }
  ctxF.clearRect(0,0,W,H); initParticles();
}
function setScale(name){
  scaleName = name;
  stage.style.aspectRatio = SCALES[name].ratio || '';
  for(const [id,k] of [['sZoom','zoom'],['sKj','kj'],['sEa','ea']])
    $(id).setAttribute('aria-pressed', name===k);
  computeView(); drawBase(); drawOverlay();
  setMode(mode);
  refreshReadout();
  if(LIVE) refetch();
}
$('bWind').onclick = ()=>setMode('wind');
$('bCur').onclick  = ()=>setMode('cur');
$('bBoth').onclick = ()=>setMode('both');
$('sZoom').onclick = ()=>setScale('zoom');
$('sKj').onclick   = ()=>setScale('kj');
$('sEa').onclick   = ()=>setScale('ea');

const slider = $('tSlider');
slider.oninput = e => {
  tIndex = parseFloat(e.target.value); followNow=false;
  if(fieldT===null || Math.abs(tIndex-fieldT) > 0.04){ drawBase(); drawOverlay(); }
  refreshReadout();
};
$('nowBtn').onclick = ()=>{
  tIndex = 0; followNow = true; slider.value = 0;
  drawBase(); drawOverlay(); refreshReadout();
};

stage.addEventListener('pointermove', ev=>{
  if(!ready) return;
  const r = stage.getBoundingClientRect();
  const px = (ev.clientX-r.left)*DPR, py = (ev.clientY-r.top)*DPR;
  const lon = LON(px), lat = LAT(py);
  showWind(lon, lat);
  $('roWindLab').textContent = '바람 · 커서';
  if(isWater(px,py)) showCur(lon, lat);
});
stage.addEventListener('pointerleave', refreshReadout);

/* ===================== 반응형 ===================== */
function resize(){
  DPR = Math.min(2, window.devicePixelRatio||1);
  const r = stage.getBoundingClientRect();
  W = Math.round(r.width*DPR); H = Math.round(r.height*DPR);
  for(const c of [cvBase,cvFlow,cvOver]){ c.width=W; c.height=H; }
  if(!ready) return;
  computeView(); drawBase(); drawOverlay(); initParticles();
  ctxF.clearRect(0,0,W,H);
}
window.addEventListener('resize', ()=>{ clearTimeout(window.__rt);
  window.__rt = setTimeout(resize, 160); });

/* ===================== 실시간 (wlgi.co.kr 전용) ===================== */
function pairs(g){
  const lats=[], lons=[];
  g.lats.forEach(a=>g.lons.forEach(b=>{lats.push(a);lons.push(b);}));
  return [lats.join(','), lons.join(',')];
}
async function fill(g, url, vk, dk){
  const r = await fetch(url); if(!r.ok) return null;
  const j = await r.json();
  if(!Array.isArray(j) || j.length !== g.lats.length*g.lons.length) return null;
  let k=0;
  for(let a=0;a<g.lats.length;a++) for(let b=0;b<g.lons.length;b++){
    g.v[a][b] = j[k].hourly[vk]; g.d[a][b] = j[k].hourly[dk]; k++;
  }
  return j[0].hourly.time[0];
}
async function refetch(){
  if(!LIVE) return;
  const f = FIELD[S().grid];
  try{
    const [la,lo] = pairs(f.wind);
    const t0 = await fill(f.wind,
      `https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}`+
      `&hourly=wind_speed_10m,wind_direction_10m&wind_speed_unit=ms`+
      `&timezone=Asia%2FSeoul&forecast_hours=12`,
      'wind_speed_10m','wind_direction_10m');
    if(t0) BASE_MS = Date.parse(t0+":00+09:00");
  }catch(e){}
  if(f.sea) try{
    const [la,lo] = pairs(f.sea);
    await fill(f.sea,
      `https://marine-api.open-meteo.com/v1/marine?latitude=${la}&longitude=${lo}`+
      `&hourly=ocean_current_velocity,ocean_current_direction`+
      `&timezone=Asia%2FSeoul&forecast_hours=12`,
      'ocean_current_velocity','ocean_current_direction');
  }catch(e){}
  drawBase(); drawOverlay(); refreshReadout();
}

/* ===================== 시작 ===================== */
Promise.all([
  fetch('mapdata/coast_zoom.json').then(r=>r.json()),
  fetch('mapdata/coast_near.json').then(r=>r.json()),
  fetch('mapdata/coast_far.json').then(r=>r.json()),
  fetch('mapdata/field.json').then(r=>r.json())
]).then(([zoom, near, far, field])=>{
  COASTS = {zoom, near, far}; FIELD = field;
  BASE_MS = Date.parse(field.base + ":00+09:00");
  ready = true;
  $('loading').style.display = 'none';
  resize();
  setScale('zoom');
  raf = requestAnimationFrame(step);
  setInterval(()=>{ if(followNow) refreshReadout(); }, 60000);
}).catch(e=>{
  $('loading').textContent = '지도 자료를 불러오지 못했습니다.';
});

})();

/* ===================== 물때 카드: 차오르는 물 애니메이션 =====================
   홈페이지의 기존 물때 카드에서
   - 위쪽 수면 블록(.ywater)은 감추고
   - 아래 하루 물때 곡선(.ycurve)을 캔버스로 바꿔
   간조~만조 사이 수위가 실시간으로 차오르고 빠지는 모습으로 보여 준다. */
(function tideFill(){
  let GEN = 0;
  function install(){
  const myGen = ++GEN;
  const card = document.querySelector('.dcard.yg.tide') ||
               (document.querySelector('.ycurve') || {}).closest?.('.dcard');
  if(!card) return;
  const curve = card.querySelector('.ycurve');
  if(!curve) return;

  // 홈페이지가 가진 외포리 물때 자료가 있으면 그걸 쓴다 (없으면 모듈 내장 자료)
  const EX = [];
  const src = (window.WLGI_OEPO && Object.keys(window.WLGI_OEPO).length)
              ? window.WLGI_OEPO : (window.FM_TIDE || {});
  Object.keys(src).sort().forEach(d=>{
    const rows = src[d] && src[d][1];
    if(!rows) return;
    rows.forEach(([hm,h])=>EX.push({ms:Date.parse(d+'T'+hm+':00+09:00'), h, hm, d}));
  });
  EX.sort((a,b)=>a.ms-b.ms);
  if(EX.length < 3) return;

  function at(ms){
    let i=0; while(i<EX.length-2 && ms>EX[i+1].ms) i++;
    const A=EX[i], B=EX[i+1], T=B.ms-A.ms;
    const p=Math.max(0,Math.min(1,(ms-A.ms)/T));
    const mid=(A.h+B.h)/2, amp=(A.h-B.h)/2;
    return {h: mid+amp*Math.cos(Math.PI*p), rising: B.h>A.h, A, B, p};
  }

  const wrap = document.createElement('div');
  wrap.className = 'fm-tidefill';
  const cv = document.createElement('canvas');
  wrap.appendChild(cv);
  curve.replaceWith(wrap);
  const yw = card.querySelector('.ywater');
  if(yw) yw.style.display = 'none';

  const cx = cv.getContext('2d');
  let CW=0, CH=0, DP=1;
  function fit(){
    DP = Math.min(2, window.devicePixelRatio||1);
    const r = wrap.getBoundingClientRect();
    CW = Math.max(240, Math.round(r.width*DP));
    CH = Math.round((r.width < 420 ? 128 : 150)*DP);
    cv.width = CW; cv.height = CH;
    cv.style.width = '100%'; cv.style.height = (CH/DP) + 'px';
  }

  const HOURS_BACK = 4, HOURS_FWD = 8;     // 지나온 4시간 ~ 앞으로 8시간
  const fmt = ms => new Intl.DateTimeFormat('ko-KR',
    {timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(ms));

  function draw(t){
    if(!CW) fit();
    const now = Date.now();
    const t0 = now - HOURS_BACK*3600e3, t1 = now + HOURS_FWD*3600e3;
    const X = ms => (ms-t0)/(t1-t0)*CW;

    // 보이는 구간의 최고·최저 수위로 세로 눈금을 잡는다
    let lo=1e9, hi=-1e9;
    for(let i=0;i<=60;i++){
      const h = at(t0 + (t1-t0)*i/60).h;
      if(h<lo) lo=h; if(h>hi) hi=h;
    }
    const pad = Math.max(30, (hi-lo)*0.18);
    lo -= pad; hi += pad;
    const Y = h => CH - 14*DP - (h-lo)/(hi-lo)*(CH - 34*DP);

    cx.clearRect(0,0,CW,CH);

    // 물때 곡선 (수면이 지나갈 길)
    const pts=[];
    for(let x=0;x<=CW;x+=2){
      const ms = t0 + (x/CW)*(t1-t0);
      pts.push([x, Y(at(ms).h)]);
    }
    // 물은 수평으로 — 지금 수위(wy)까지 카드 전체 폭을 채운다. 수위가 변하면 같이 오르내린다.
    const nowX = X(now);
    const cur = at(now);
    const wy = Y(cur.h);
    const g = cx.createLinearGradient(0,wy,0,CH);
    g.addColorStop(0,'rgba(41,170,170,.62)');
    g.addColorStop(1,'rgba(14,74,96,.95)');
    cx.save();
    cx.beginPath();
    cx.moveTo(0, CH); cx.lineTo(0, wy);
    for(let x=0;x<=CW;x+=3){
      cx.lineTo(x, wy + Math.sin(x*0.03/DP + t*0.0016)*2.2*DP + Math.sin(x*0.07/DP - t*0.0011)*1.1*DP);
    }
    cx.lineTo(CW, CH); cx.closePath();
    cx.fillStyle = g; cx.fill();
    cx.restore();

    // 수면 잔물결 (수평선 위에서 일렁임)
    for(let k=0;k<2;k++){
      const amp = (k?1.4:2.4)*DP, sp = (k?0.0011:0.0017), off = k?1.7:0;
      cx.beginPath();
      for(let x=0;x<=CW;x+=3){
        const y = wy + Math.sin(x*0.035/DP + t*sp + off)*amp;
        x===0 ? cx.moveTo(x,y) : cx.lineTo(x,y);
      }
      cx.strokeStyle = k ? 'rgba(255,255,255,.24)' : 'rgba(255,255,255,.5)';
      cx.lineWidth = 1.2*DP; cx.stroke();
    }

    // 곡선 선
    cx.beginPath(); cx.moveTo(pts[0][0], pts[0][1]);
    for(const p of pts) cx.lineTo(p[0],p[1]);
    cx.strokeStyle='rgba(190,235,245,.85)'; cx.lineWidth=1.6*DP; cx.stroke();

    // 간조·만조 표시
    cx.font = `${10.5*DP}px 'Noto Sans KR', sans-serif`;
    cx.textBaseline='middle';
    for(const e of EX){
      if(e.ms < t0 || e.ms > t1) continue;
      const x = X(e.ms), y = Y(e.h);
      const high = (e.h >= (cur.A.h+cur.B.h)/2);
      cx.beginPath(); cx.arc(x,y,3*DP,0,7);
      cx.fillStyle = high ? '#F4EA17' : '#8FE3C0'; cx.fill();
      const lab = (high?'만조 ':'간조 ') + fmt(e.ms);
      const near = Math.abs(x - nowX) < 96*DP;     // '지금' 글씨와 겹치는 자리면 아래로
      const ly = y + (near ? 15*DP : -11*DP);
      cx.textAlign = x > CW-70*DP ? 'right' : 'left';
      const dx = (cx.textAlign==='right' ? -6 : 6)*DP;
      cx.lineWidth=3*DP; cx.strokeStyle='rgba(8,20,28,.8)';
      cx.strokeText(lab, x+dx, ly);
      cx.fillStyle='rgba(240,248,250,.95)';
      cx.fillText(lab, x+dx, ly);
    }

    // 지금 위치
    cx.beginPath(); cx.moveTo(nowX,0); cx.lineTo(nowX,CH);
    cx.strokeStyle='rgba(255,255,255,.35)'; cx.lineWidth=1*DP; cx.stroke();
    cx.beginPath(); cx.arc(nowX, wy, 4.5*DP, 0, 7);
    cx.fillStyle='#fff'; cx.fill();
    cx.strokeStyle='rgba(8,20,28,.6)'; cx.lineWidth=1.5*DP; cx.stroke();
    const tag = Math.round(cur.h) + 'cm · ' + (cur.rising?'차오르는 중':'빠지는 중');
    cx.textAlign = nowX > CW*0.6 ? 'right' : 'left';
    const tdx = (cx.textAlign==='right' ? -9 : 9)*DP;
    cx.font = `700 ${11*DP}px 'Noto Sans KR', sans-serif`;
    cx.lineWidth=3.4*DP; cx.strokeStyle='rgba(8,20,28,.85)';
    cx.strokeText(tag, nowX+tdx, wy - 16*DP);
    cx.fillStyle='#FCF4B6'; cx.fillText(tag, nowX+tdx, wy - 16*DP);
  }

  fit();
  let rt;
  window.addEventListener('resize', ()=>{ clearTimeout(rt); rt=setTimeout(()=>{fit();}, 180); });
  (function loop(ts){ if(myGen!==GEN) return; draw(ts||0); requestAnimationFrame(loop); })();
  }
  install();
  // 홈페이지가 물때 카드를 다시 그리면(innerHTML) 물 캔버스가 사라지므로 주기적으로 확인해 다시 붙인다
  setInterval(()=>{
    const c = document.querySelector('.dcard.yg.tide');
    if(!c) return;
    if(!c.querySelector('.fm-tidefill')){ if(c.querySelector('.ycurve')) install(); return; }
    const y = c.querySelector('.ywater'); if(y && y.style.display!=='none') y.style.display='none';
  }, 1200);
})();
