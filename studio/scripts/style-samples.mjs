// 이미지 스타일 견본 그림 프롬프트 — 한 장에 하나씩 123장 (2026-12-26 사장님 "샘플 프롬프트 만들어줘, 플로우에 한번에 돌리려고", "복붙하게", "1장에 1개씩")
//   node scripts/style-samples.mjs "나올 폴더"   → 프롬프트 복사.html · 전체 123장.txt (번호표는 style-samples.json)
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const here = path.dirname(fileURLToPath(import.meta.url)), out = process.argv[2];
const base = fs.readFileSync(path.join(here, "../../src/lib/studio-video/imageStyles.ts"), "utf8"), more = fs.readFileSync(path.join(here, "../src/studio/imageStylesMore.ts"), "utf8");
const GONG = "a mascot with a big perfectly round white head, small white body, big black eyes, pink cheeks and a happy open mouth";
const list = [
  ...[...base.matchAll(/id: "([\w-]+)"[^\n]*?label: "([^"]+)"[\s\S]*?prompt: ["`]([^"`]+)["`]/g)].map((m) => ({ id: m[1], ko: m[2], p: m[3].replace(/\$\{GONGSILI\}/, GONG) })),
  ...[...more.matchAll(/^    \["([\w-]+)", "([^"]+)", "[^"]+", "[^"]+", "[^"]+", "([^"]+)"\]/gm)].map((m) => ({ id: m[1], ko: m[2], p: m[3] })),
];
// 견본 장면 — 그 스타일이 가장 잘 드러나는 것
const SUBJ = Object.fromEntries(`
psychology|a round-headed stick figure holding a smiling mask while a small storm cloud hangs over its head
gongsili|the mascot waving happily in front of a small house
realistic|a modern two-story house with a garden
hq-portrait|close-up portrait of a smiling Korean woman in her thirties
hq-interior|a bright living room with a sofa and large windows
hq-city|a downtown skyline at golden hour
hq-product|a luxury wristwatch
hq-night|a city bridge with car light trails at night
webtoon|a confident young office worker on a Seoul street
anim3d|a cheerful curly-haired child with a small dog
fairy3d|a tiny cottage and a girl with a lantern in a glowing forest
handanime|a girl on a bicycle beside green hills and big clouds
jpanime|a schoolboy on a rooftop at dusk
modernanime|a girl looking up at a brilliant blue sky
folktale|a tiger and a magpie beside a tiled-roof hanok
archdict|a river city model with one glowing blue building
flat|two people working at a desk with a laptop
iso3d|a tiny coffee shop building
retro|a couple walking down an old alley at sunset
lineart|a single house and a tree
cyberpunk|a person with an umbrella on a neon street
watercolor|a seaside village
oil|a bowl of fruit by a window
cam-sony|a mountain climber's face in clear daylight
cam-canon|a bride smiling in warm sunset light
cam-nikon|a mountain lake reflecting snowy peaks
cam-fuji|a quiet cafe table with a cup of coffee
cam-leica|a man in a hat crossing a street in strong sunlight
cam-hassel|a fashion model in a long coat against a plain wall
cam-cinema|a driver inside a car at night
cam-action|a surfer's own arms and board on a wave
cam-drone|a winding coastal road seen from above
cam-phone|a cat lying on a messy sofa
film-portra|a young woman in a wheat field
film-chrome|a red vintage car at a roadside diner
film-tungsten|a woman under a glowing motel light at night
film-bw|an old fisherman's weathered face
film-instant|friends laughing on a beach
film-disposable|friends at a birthday party with direct flash
film-vhs|a child blowing out candles on a cake
film-noir|a detective in a fedora behind window-blind shadows
film-pastel|a symmetrical pink hotel facade with one bellboy
film-epic|a lone figure facing a gigantic storm over ruins
clay-stop|a baker with a big nose in a tiny bakery
clay-soft|a chubby bear holding a gift
felt|a fox in a scarf in a snowy village
brick|a fire station with a fire truck
voxel|an island with a house, trees and a waterfall
lowpoly|a deer on a mountain
diorama|a tiny train station with people
tiltshift|a busy city crossroads from above
figure|an astronaut character
balloon|a dog and a heart
cutaway|a four-story apartment building with people in each room
whitemodel|a town block with one highlighted tower
exploded|a house separated into roof, floors and foundation
xray|a skyscraper showing its inner steel frame
construct|a half-built skyscraper with cranes
ruins|a grand ancient temple full of people
satmap|the Korean peninsula with raised mountains
blueprint|a two-story house in perspective
strata|a city street above and a subway tunnel below
archsketch|a museum building with trees
papercut|a mountain village with a red sun
puppet|a Viking with a round shield and an axe
popup|a castle rising from an open book
origami|a crane and a fox
shadowbox|a deer in a deep forest under a moon
embroid|a bouquet of wildflowers and a bird
knit|a sheep and a small house
stained|a sailing ship under the sun
woodcarve|a dragon among clouds
mosaic|a Roman lady's portrait
citypop|a white convertible beside a night sea and palm trees
cel90|a swordsman under a full moon
shonen|a fighter charging a glowing fist
romance|a couple under falling cherry blossoms
manga|a determined boy with wind-blown hair
comic|a caped hero landing on a rooftop
darktoon|a man in a black coat in a rainy alley
fantasytoon|a silver-haired knight with a glowing sword
chibi|a tiny chef holding a ladle
pixel|a knight in front of a castle at sunset
inkwash|misty mountains with a small boat
minhwa|a tiger under a pine tree with peonies
ukiyo|a great wave and a distant mountain
impress|a lily pond with a bridge
swirl|a village under a swirling starry sky
baroque|an old scholar reading by candlelight
pencil|an elderly man's face
colorpencil|a child flying a kite
gouache|a bear family having tea
engrave|an octopus holding a ship
stickman|a stick figure running away from a giant coin
chalk|the solar system
marker|a light bulb connected to a brain by arrows
spaceflat|a tiny astronaut floating before a giant planet
collagedoc|a cut-out black and white businessman over torn yellow paper
doodle|a rocket, stars and a smiling cat
isoinfo|a small city with roads, factory and wind turbines
neonline|a running horse
silhouette|a father and child walking on a hill at sunset
animalman|a cat in a suit working at an office desk
joseon|a king on a throne in a palace hall
rome|a general addressing soldiers in a forum
medieval|a knight before a castle in mist
korea80|children playing in a narrow alley by a corner shop
wararchive|soldiers walking along a muddy road
industrial|a steam locomotive in a smoky factory town
naturedoc|a leopard resting on a branch
deepspace|a spacecraft passing a ringed planet
crime|a detective from behind studying a board under one lamp
mystery|an abandoned house in a foggy forest
hologram|a floating iridescent butterfly
glass3d|a glass cube, sphere and ring
synthwave|a sports car driving toward a neon sun
y2k|a chrome heart and a flip phone
popart|a surprised woman's face
riso|a cactus and a bicycle
travelposter|a cliffside seaside town
bauhaus|a face built from circles, squares and triangles
doubleexp|a man's profile filled with a pine forest
scifi|a colossal ring-shaped city above the clouds`.trim().split("\n").map((l) => l.trim().split("|")));
const miss = list.filter((s) => !SUBJ[s.id]).map((s) => s.id), extra = Object.keys(SUBJ).filter((k) => !list.some((s) => s.id === k));
if (list.length !== 123 || miss.length || extra.length) throw new Error(`${list.length}가지 · 빠짐 ${miss} · 남음 ${extra}`);
// 번호 — 새 100가지가 001~100, 원래 23가지가 101~123. 그림 이름 "style 001" 로 카드에 되돌려 넣는다
const nums = [...list.slice(23), ...list.slice(0, 23)].map((s, i) => ({ ...s, n: String(i + 1).padStart(3, "0") }));
const kinds = [...more.matchAll(/^  \["[\w-]+", "([^"]+)", \[/gm)].map((m) => m[1]);
const groups = [...kinds.map((k, i) => [k, nums.slice(i * 10, i * 10 + 10)]), ["기본 (앞)", nums.slice(100, 112)], ["기본 (뒤)", nums.slice(112)]];
const line = (s) => `[style ${s.n}] ${SUBJ[s.id][0].toUpperCase() + SUBJ[s.id].slice(1)}. Style: ${s.p.replace(/^Style:\s*/, "").replace(/\.\s*$/, "")}.`;
const text = (a) => `Generate exactly ${a.length} separate 16:9 images, ONE image for each [style NNN] line below, in order. Images only, no video. Do not combine several lines into one image and do not ask questions, just generate them all. Each image must follow its own art style exactly and must not borrow the style of the others. Keep the main subject large and centered. Name each result exactly by its label, for example "style ${a[0].n}".\n\n${a.map(line).join("\n\n")}`;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "전체 123장.txt"), "\ufeff" + text(nums).replace(/\n/g, "\r\n"));
fs.writeFileSync(path.join(here, "style-samples.json"), JSON.stringify(Object.fromEntries(nums.map((s) => [s.n, s.id])), null, 1));
const esc = (x) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;"), box = (title, a) => `<section><header><b>${title}</b><span>${a[0].n}~${a.at(-1).n} · ${a.length}장</span><button>복사</button></header><textarea readonly>${esc(text(a))}</textarea></section>`;
fs.writeFileSync(path.join(out, "프롬프트 복사.html"), `<!doctype html><html lang="ko"><meta charset="utf-8"><title>이미지 스타일 견본 프롬프트</title><style>body{font-family:Pretendard,"Malgun Gothic",sans-serif;background:#faf9f7;color:#222;max-width:900px;margin:0 auto;padding:36px 20px}h1{font-size:24px;margin:0 0 6px}p{color:#666;margin:0 0 22px}section{background:#fff;border:1px solid #e4e1db;border-radius:12px;padding:14px 16px;margin-bottom:12px}header{display:flex;align-items:center;gap:10px;margin-bottom:8px}header span{color:#777;font-size:14px}button{margin-left:auto;border:0;border-radius:8px;background:#375a94;color:#fff;font:600 15px inherit;font-family:inherit;padding:9px 22px;cursor:pointer}button.ok{background:#2f7d4f}textarea{width:100%;box-sizing:border-box;height:76px;border:1px solid #eee;border-radius:8px;padding:8px;font-size:12.5px;color:#555;resize:vertical}</style><h1>이미지 스타일 견본 프롬프트</h1><p>[복사]를 누르고 Flow에 붙여 넣으세요. 그림 이름은 style 001 처럼 번호로 나와요.</p>${box("전체 한 번에", nums)}${groups.map(([k, a]) => box(k, a)).join("")}<script>document.querySelectorAll("button").forEach(b=>b.onclick=()=>{const t=b.closest("section").querySelector("textarea");t.focus();t.select();document.execCommand("copy");document.querySelectorAll("button").forEach(x=>{if(x.textContent==="복사했어요"){x.textContent="다시 복사"}});b.textContent="복사했어요";b.className="ok"})</script></html>`);
console.log(nums.length + "가지", groups.map(([k, a]) => `${k} ${a.length}`).join(" · "), "· 전체", text(nums).length + "자");
