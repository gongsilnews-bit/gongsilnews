"use client";

// 녹화 [화면] 자리에 모니터 대신 사진·동영상 파일 (2026-12-18 사장님: 화면+카메라에서 사진·동영상도)
//  파일을 모니터와 같은 "영상 줄기(MediaStream)"로 만들어, 미리보기·녹화가 모니터와 똑같이 쓴다.
//  id 는 "file:번호" — 모니터 id 와 섞이지 않게.

export type RecFile = { id: string; name: string; kind: "image" | "video"; url: string; /** 큐시트 자료 번호 (#01 = 1) — 하나를 빼도 다른 번호는 그대로 */ slot?: number; /** 출처 자막 — 화면 구석에 작게 (2026-12-21) */ credit?: string };

export const isFileSrc = (id: string) => id.startsWith("file:");

let seq = 0;
/** 고른 파일 → 녹화 화면 목록에 넣을 것 (주소는 이 창이 열려 있는 동안만) */
export function recFileOf(f: File): RecFile | null {
  const kind = f.type.startsWith("image/") ? "image" : f.type.startsWith("video/") ? "video" : null;
  if (!kind) return null;
  return { id: `file:${++seq}`, name: f.name, kind, url: URL.createObjectURL(f) };
}

/**
 * 파일 → 영상 줄기. 사진은 1920×1080 판에 비율 그대로(남는 곳은 검정), 동영상은 처음부터 되풀이 재생.
 *  sound: 동영상 소리를 스피커로 낼지 (PC 소리로 녹화에 들어간다, 크기는 setRecFileVolume = PC 소리 막대). 줄기를 끄면(stop) 재생도 멈춘다.
 */
/** 사진 움직임 — kind 대로 t0(ms, performance.now) 부터 dur 초 동안 천천히 (켄 번스, 2026-12-18 사장님) */
export type RecMotion = { kind: "in" | "out" | "right" | "left" | "down" | "none"; t0: number; dur: number };
const ease = (p: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, p))) / 2;
/** 소리 내는 큐시트 동영상의 스피커 크기 — PC 소리 막대를 따른다 (2026-12-23 사장님 "PC 소리에서 볼륨을 조절") */
let recVol = 1;
const soundVids = new Set<HTMLVideoElement>();
export function setRecFileVolume(v: number) {
  recVol = Math.min(1, Math.max(0, v));
  soundVids.forEach((x) => (x.volume = recVol));
}
export async function recFileStream(f: RecFile, sound: boolean, motion?: RecMotion | null): Promise<MediaStream> {
  if (f.kind === "image") {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error("사진을 열지 못했어요"));
      i.src = f.url;
    });
    const c = document.createElement("canvas");
    c.width = 1920;
    c.height = 1080;
    const g = c.getContext("2d")!;
    const mv = motion && motion.kind !== "none" && motion.dur > 0 ? motion : null;
    const draw = () => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, 1920, 1080);
      const k = Math.min(1920 / img.naturalWidth, 1080 / img.naturalHeight);
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      // 움직임 — 크기 10~15% 안에서만 (많이 움직이면 어지럽고 잘린다)
      let s = 1, dx = 0, dy = 0;
      if (mv) {
        // 끝까지 가면 되돌아오며 계속 — 프롬프터가 그 clip 에 머무는 동안 멈추지 않게 (2026-12-21 사장님 "계속 반복")
        const q = Math.max(0, (performance.now() - mv.t0) / (mv.dur * 1000)) % 2;
        const p = ease(q <= 1 ? q : 2 - q);
        const S = 1.12;
        if (mv.kind === "in") s = 1 + 0.15 * p;
        else if (mv.kind === "out") s = 1.15 - 0.15 * p;
        else {
          s = S;
          const mx = (w * (S - 1)) / 2, my = (h * (S - 1)) / 2;
          if (mv.kind === "right") dx = mx - 2 * mx * p; // 왼쪽부터 보다가 오른쪽으로
          else if (mv.kind === "left") dx = -mx + 2 * mx * p;
          else if (mv.kind === "down") dy = my - 2 * my * p;
        }
      }
      g.drawImage(img, (1920 - w * s) / 2 + dx, (1080 - h * s) / 2 + dy, w * s, h * s);
    };
    draw();
    const st = c.captureStream(mv ? 30 : 15);
    // 멈춘 그림이라도 줄기에 그림이 계속 오게 (받는 쪽 영상이 멈춘 것으로 보지 않게). 움직이는 동안은 초당 30번
    const t = window.setInterval(draw, mv ? 1000 / 30 : 500);
    onAllStopped(st, () => clearInterval(t));
    return st;
  }
  const v = document.createElement("video");
  v.src = f.url;
  v.loop = true;
  v.playsInline = true;
  v.muted = !sound;
  if (sound) {
    v.volume = recVol;
    soundVids.add(v);
  }
  await new Promise<void>((ok, no) => {
    v.onloadeddata = () => ok();
    v.onerror = () => no(new Error("동영상을 열지 못했어요 (이 형식은 재생이 안 될 수 있어요 — mp4 를 권해요)"));
  });
  await v.play().catch(() => {});
  const st = (v as HTMLVideoElement & { captureStream(): MediaStream }).captureStream();
  // 소리는 스피커로(PC 소리) — 줄기에는 그림만 넘긴다 (소리 줄은 녹화 소리 섞기와 겹치지 않게 뺀다)
  const out = new MediaStream(st.getVideoTracks());
  onAllStopped(out, () => {
    soundVids.delete(v);
    v.pause();
    v.removeAttribute("src");
    v.load();
  });
  return out;
}

/** 줄기의 모든 줄을 끄면 한 번 부른다 (stop() 은 'ended' 를 내지 않아서 stop 을 감싼다) */
function onAllStopped(st: MediaStream, done: () => void) {
  let left = st.getTracks().length;
  let fired = false;
  for (const t of st.getTracks()) {
    const orig = t.stop.bind(t);
    t.stop = () => {
      orig();
      if (--left <= 0 && !fired) {
        fired = true;
        done();
      }
    };
  }
}

/* ── 카메라 자리에 사진 (2026-12-18 사장님: 프로필 사진 등) — 이 PC에 3장까지, id "photo:번호" ── */
export const CAM_PHOTO_MAX = 3;
const KEY_CAM_PHOTOS = "gsv:camPhotos";
export type CamPhoto = { name: string; url: string };
export const isCamPhoto = (id: string) => id.startsWith("photo:");
export function getCamPhotos(): CamPhoto[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY_CAM_PHOTOS) || "null");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.url === "string" && x.url.startsWith("data:image/")).slice(0, CAM_PHOTO_MAX) : [];
  } catch {
    return [];
  }
}
function saveCamPhotos(a: CamPhoto[]) {
  try {
    localStorage.setItem(KEY_CAM_PHOTOS, JSON.stringify(a));
  } catch {
    throw new Error("사진을 저장할 자리가 모자라요. 다른 사진을 지우고 다시 넣어 주세요.");
  }
}
/** 사진 넣기 — 긴 쪽 1280 으로 줄여 저장, 넣은 번호를 돌려준다 */
export async function addCamPhotoFile(f: File): Promise<number> {
  const now = getCamPhotos();
  if (now.length >= CAM_PHOTO_MAX) throw new Error(`카메라 사진은 ${CAM_PHOTO_MAX}장까지예요. 하나를 지우고 넣어 주세요.`);
  const src = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error("사진을 열지 못했어요"));
      i.src = src;
    });
    const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(2, Math.round(img.naturalWidth * k));
    c.height = Math.max(2, Math.round(img.naturalHeight * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    saveCamPhotos([...now, { name: f.name.replace(/\.[^.]+$/, "").slice(0, 30) || "사진", url: c.toDataURL("image/jpeg", 0.9) }]);
    return now.length;
  } finally {
    URL.revokeObjectURL(src);
  }
}
export function removeCamPhoto(i: number) {
  saveCamPhotos(getCamPhotos().filter((_, k) => k !== i));
}
/** 사진 → 카메라처럼 쓰는 영상 줄기 (사진 비율 그대로 — 카메라 칸이 꽉 채워 자른다) */
export async function camPhotoStream(id: string): Promise<MediaStream> {
  const p = getCamPhotos()[Number(id.slice(6))];
  if (!p) throw new Error("사진이 지워졌어요. 다른 카메라나 사진을 골라 주세요.");
  const img = await new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error("사진을 열지 못했어요"));
    i.src = p.url;
  });
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext("2d")!;
  const draw = () => g.drawImage(img, 0, 0);
  draw();
  const st = c.captureStream(15);
  const t = window.setInterval(draw, 500); // 멈춘 그림이라도 줄기에 그림이 계속 오게
  onAllStopped(st, () => clearInterval(t));
  return st;
}
