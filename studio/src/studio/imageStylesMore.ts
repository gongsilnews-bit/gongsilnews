/**
 * 큐시트 이미지 스타일 100가지 더 (2026-12-26 사장님 "카메라 화질 소니 캐논 · 점토 · 신비한 건축사전 등등, 유튜브에서 많이 보는 스타일로 100개, 다양하게")
 *  - 원래 23가지는 @/lib/studio-video/imageStyles (여러 화면이 함께 씀) 그대로, 여기 것은 새 studio 큐시트에서만 쓴다
 *  - 회사·작가·작품 이름은 쓰지 않고 그림 모양을 설명하는 말로 (카메라·필름 이름은 화질 조건이라 씀)
 *  - 글자·숫자·내용을 막는 말은 넣지 않는다 (2026-12-26 사장님 "글씨 안 들어가게 되어 있는데 규제 두지 말고, 다양한 종류의 이미지를 만들도록")
 *  - 새 것은 종류 칸 끝에 붙인다. id 는 프로젝트에 저장되니 바꾸지 않는다
 */
import { IMAGE_STYLES, type ImageStyle } from "@/lib/studio-video/imageStyles";

type Row = [id: string, label: string, desc: string, from: string, to: string, prompt: string];
export type StyleKind = { id: string; title: string; ids: string[] };

const MORE: [id: string, title: string, rows: Row[]][] = [
  ["camera", "카메라 화질", [
    ["cam-sony", "소니 선명", "또렷한 초점·사실 그대로의 색", "#1f2937", "#64748b", "photorealistic photo shot on Sony A1 with 50mm f/1.2 G Master lens, razor-sharp focus on the subject, fine detail, neutral true-to-life colors, clean shadows, natural light, smooth background separation"],
    ["cam-canon", "캐논 따뜻한 색", "부드러운 피부색·따뜻한 빛", "#7f1d1d", "#f59e0b", "photorealistic photo shot on Canon EOS R5 with 85mm f/1.2 lens, warm flattering skin tones, soft golden light, creamy background bokeh, gentle contrast, rich reds and oranges"],
    ["cam-nikon", "니콘 풍경", "깊은 색·멀리까지 또렷", "#14532d", "#facc15", "photorealistic landscape photo shot on Nikon Z8 with 14-24mm lens at f/11, sharp from foreground to horizon, wide dynamic range, deep greens and blues, crisp morning air"],
    ["cam-fuji", "후지 필름색", "은은한 초록·감성 일상", "#365314", "#d9f99d", "photorealistic photo shot on Fujifilm X-T5 with 35mm f/1.4 lens, classic chrome film simulation, muted greens and soft highlights, quiet everyday mood, light natural grain"],
    ["cam-leica", "라이카 거리", "대비 강한 거리 스냅", "#111827", "#b91c1c", "candid street photograph shot on Leica M11 with 35mm Summilux lens, strong contrast, decisive moment, layered composition, natural available light, subtle micro-contrast and depth"],
    ["cam-hassel", "중형 카메라", "잡지 화보 같은 깊이", "#44403c", "#e7e5e4", "medium format editorial photograph shot on Hasselblad X2D with 80mm lens, immense detail, smooth tonal gradation, controlled studio-quality light, elegant magazine composition"],
    ["cam-cinema", "영화 카메라", "극장 영화 한 장면", "#0f172a", "#0d9488", "cinematic film still shot on ARRI Alexa 35 with anamorphic lens, oval bokeh, subtle horizontal flares, moody motivated lighting, teal and warm amber color grade, widescreen framing"],
    ["cam-action", "액션캠", "넓게 휘는 1인칭 현장감", "#0369a1", "#f97316", "action camera photo, ultra-wide fisheye first-person view, slight barrel distortion, everything in focus, bright outdoor sunlight, energetic motion, on-the-spot feeling"],
    ["cam-drone", "드론 항공", "하늘에서 내려다본 전경", "#0c4a6e", "#a7f3d0", "aerial drone photograph from high above, sweeping bird's-eye view, long soft shadows, clear geometric patterns of land and roads, crisp detail, light atmospheric haze"],
    ["cam-phone", "스마트폰 일상", "꾸밈없는 휴대폰 사진", "#334155", "#fca5a5", "casual smartphone photo, unposed everyday moment, natural indoor light, slight wide-angle look, realistic imperfections, honest amateur framing"],
  ]],
  ["film", "필름·영화", [
    ["film-portra", "부드러운 컬러필름", "크림빛 살결·은은한 입자", "#fcd34d", "#fda4af", "35mm color negative film photograph, Kodak Portra 400 look, creamy skin tones, soft pastel highlights, fine organic grain, gentle warm daylight"],
    ["film-chrome", "진한 옛 슬라이드", "1960년대 잡지 같은 진한 색", "#b91c1c", "#1d4ed8", "vintage Kodachrome slide photograph, saturated reds and deep blues, 1960s magazine travel story look, crisp contrast, slight color fade at the edges"],
    ["film-tungsten", "네온 밤 필름", "붉게 번지는 도시 불빛", "#1e1b4b", "#fb7185", "night photograph on tungsten-balanced cinema film, red halation glow around lights, neon reflections on wet asphalt, cool shadows, visible grain, lonely urban mood"],
    ["film-bw", "흑백 필름", "거친 입자·강한 명암", "#0a0a0a", "#d4d4d4", "black and white 35mm film photograph, Tri-X look, strong contrast, pronounced grain, dramatic side light, timeless documentary feeling, monochrome only"],
    ["film-instant", "즉석 사진", "바랜 색의 즉석 카메라", "#fef3c7", "#67e8f9", "instant film photograph, faded low-contrast colors, soft focus, milky blacks, slight vignetting and chemical color shifts, nostalgic snapshot, no border"],
    ["film-disposable", "일회용 카메라", "플래시 터진 옛날 파티", "#78350f", "#fde047", "disposable camera photo with harsh direct flash, dark background falloff, strong grain, slightly tilted candid framing, late 1990s party snapshot"],
    ["film-vhs", "VHS 비디오", "줄 지직거리는 옛 비디오", "#4c1d95", "#22d3ee", "still from an old VHS home video, scan lines, color bleeding, soft low resolution, tracking noise at the edges, washed-out 1990s camcorder look"],
    ["film-noir", "느와르 영화", "그림자 짙은 탐정 영화", "#020617", "#94a3b8", "classic 1940s film noir still, black and white, venetian blind shadows, hard single key light, cigarette-smoke haze, wet streets, suspenseful low angle"],
    ["film-pastel", "대칭 파스텔 영화", "반듯한 대칭·인형의 집 색감", "#f9a8d4", "#fde68a", "whimsical storybook film still, perfectly symmetrical centered composition, flat frontal camera, pastel pink and mustard palette, meticulous dollhouse-like set design, even soft light"],
    ["film-epic", "대작 예고편", "거대한 규모·압도하는 빛", "#1c1917", "#ea580c", "epic blockbuster movie still, colossal scale with tiny human silhouettes, dramatic backlight, dust and embers in the air, towering clouds, high contrast cinematic grade"],
  ]],
  ["clay", "점토·모형·3D", [
    ["clay-stop", "점토 애니", "손자국 남은 찰흙 인형극", "#ea580c", "#fde68a", "claymation stop-motion still, handmade plasticine characters with visible fingerprints and tool marks, miniature handcrafted set, warm practical lighting, slightly uneven charming shapes"],
    ["clay-soft", "말랑 점토 3D", "매끈한 파스텔 클레이", "#fbcfe8", "#a5b4fc", "soft matte clay 3D render, smooth rounded chunky shapes, pastel palette, gentle studio lighting, soft contact shadows, simple uncluttered background, cute and modern"],
    ["felt", "양모 펠트", "보송한 털실 인형", "#fda4af", "#fef3c7", "needle-felted wool diorama, fuzzy fiber texture, tiny handmade felt characters and buildings, soft diffuse light, cozy handmade warmth, shallow depth of field"],
    ["brick", "블록 장난감", "조립 블록으로 만든 세상", "#dc2626", "#facc15", "scene built entirely from generic plastic toy building bricks, brick-built buildings and blocky toy figures, glossy plastic reflections, macro photography, bright primary colors"],
    ["voxel", "네모 복셀 세계", "네모난 게임 세상", "#16a34a", "#38bdf8", "voxel art world made of small cubes, blocky terrain, trees and people, isometric-leaning camera, bright daylight with soft ambient occlusion, clean playful game look"],
    ["lowpoly", "로우폴리", "각진 면의 게임 그래픽", "#0ea5e9", "#a3e635", "low-poly 3D render, faceted triangular surfaces, flat shaded planes, simplified shapes, soft gradient sky, warm rim light, clean minimal composition"],
    ["diorama", "미니어처 디오라마", "책상 위 정교한 모형", "#92400e", "#86efac", "photograph of a highly detailed handmade miniature diorama on a wooden base, tiny figures and model trees, macro lens, shallow depth of field, warm tabletop lamp light"],
    ["tiltshift", "장난감 도시", "진짜 도시가 모형처럼", "#0891b2", "#fdba74", "tilt-shift aerial photograph of a real place looking like a tiny toy model, narrow band of focus, blurred top and bottom, vivid saturated colors, bright sunlight"],
    ["figure", "수집 피규어", "진열대 위 캐릭터 인형", "#7c3aed", "#fcd34d", "collectible vinyl figure photographed on a clean display stand, glossy paint, big head and small body proportions, studio product lighting, simple background"],
    ["balloon", "풍선 3D", "빵빵하게 부푼 광택", "#f472b6", "#60a5fa", "inflated balloon-style 3D render, puffy air-filled shapes with seams and wrinkles, glossy foil and latex reflections, bold candy colors, plain bright background"],
  ]],
  ["arch", "건축·단면 해설", [
    ["cutaway", "건물 단면", "반으로 자른 건물 속", "#475569", "#fbbf24", "detailed cutaway cross-section of a building, front wall removed to reveal every floor, room and structure inside, realistic 3D render, warm interior lights, small people for scale, neutral background"],
    ["whitemodel", "하얀 건축 모형", "흰 모형에 한 곳만 주황", "#f5f5f4", "#ff5a1f", "pure white architectural scale model photographed in soft studio light, matte white blocks and trees, precise clean edges, one key element highlighted in vivid orange, pale grey background"],
    ["exploded", "분해도", "층층이 띄워 보여 주기", "#cbd5e1", "#0ea5e9", "exploded axonometric 3D view, layers and components separated and floating in vertical alignment, clean technical render, soft shadows, light grey background, precise engineering look"],
    ["xray", "투명 엑스레이", "속이 비치는 푸른 구조", "#082f49", "#67e8f9", "x-ray style translucent 3D visualization, glassy semi-transparent outer shell revealing glowing inner structure, cool cyan light on dark navy background, scientific and precise"],
    ["construct", "공사 과정 재현", "크레인·철골 짓는 현장", "#b45309", "#7dd3fc", "realistic 3D reconstruction of a construction process, exposed steel frame and concrete, tower cranes and workers, half-finished structure, aerial three-quarter view, clear daylight, documentary realism"],
    ["ruins", "유적 복원", "무너진 유적이 옛 모습으로", "#a16207", "#fde68a", "historical reconstruction CG, ancient monument restored to its original glory with accurate materials and colors, bustling people of the era, low sun, cinematic aerial angle, archaeological documentary quality"],
    ["satmap", "위성 지도 3D", "땅의 높낮이가 보이는 지도", "#166534", "#93c5fd", "3D relief map seen from space, satellite imagery draped over exaggerated terrain, rivers and coastlines clearly visible, oblique angle, soft low sunlight, one region gently highlighted"],
    ["blueprint", "청사진", "파란 바탕 흰 설계선", "#1e3a8a", "#dbeafe", "technical blueprint drawing, fine white construction lines on deep blue paper, precise orthographic and perspective linework, subtle grid, faint paper creases"],
    ["strata", "땅속 단면", "지층·지하 시설 보기", "#451a03", "#84cc16", "underground cross-section illustration, surface scene on top and layered soil, rock, tunnels and pipes below, realistic textures, clean cut face, educational 3D render, balanced lighting"],
    ["archsketch", "건축 스케치", "펜 선에 옅은 물감", "#fafaf9", "#a8a29e", "architect's hand sketch, loose confident ink lines with light watercolor wash, visible construction lines, perspective street view, textured sketch paper, airy white space"],
  ]],
  ["paper", "종이·공예", [
    ["papercut", "오린 종이", "겹겹이 붙인 색종이", "#c2410c", "#fef3c7", "layered cut-paper collage, matte textured paper with visible fibers, crisp scissor-cut edges, distinct flat paper layers with short drop shadows between them, limited warm palette of cream, terracotta and olive"],
    ["puppet", "옛 종이 인형극", "낡은 종이 위 오린 인물", "#78716c", "#d6c7a1", "vintage paper puppet theatre, detailed cut-out figures standing on aged parchment background, sepia and muted earth tones, worn paper texture, soft vignette, museum storybook documentary mood"],
    ["popup", "팝업북", "펼치면 일어서는 그림책", "#0d9488", "#fecaca", "open pop-up book scene, folded paper buildings and characters rising from the pages, visible folds and tabs, soft tabletop light, delicate shadows, charming handmade paper engineering"],
    ["origami", "종이접기", "반듯하게 접은 종이", "#e11d48", "#fff1f2", "origami scene, everything folded from crisp colored paper, sharp creases and geometric folds, clean minimal background, soft side light showing paper texture"],
    ["shadowbox", "빛나는 종이 상자", "뒤에서 빛이 비치는 겹종이", "#312e81", "#fdba74", "paper-cut light box, many layers of cut paper receding in depth, warm backlight glowing through from behind, dark silhouettes in front, dreamy atmospheric gradient"],
    ["embroid", "자수", "실로 한 땀 한 땀", "#be123c", "#d1fae5", "hand embroidery on linen fabric, dense satin stitches and visible colored threads, slightly raised texture, natural fabric weave background, soft daylight, folk-craft charm"],
    ["knit", "뜨개질", "털실로 짠 포근한 세상", "#b91c1c", "#fef9c3", "knitted and crocheted yarn world, chunky wool stitches on characters and buildings, soft fibers, cozy winter palette, gentle warm lighting, macro handmade look"],
    ["stained", "스테인드글라스", "색유리에 빛이 비침", "#1d4ed8", "#f59e0b", "stained glass window art, jewel-toned translucent glass pieces, bold dark lead outlines, sunlight streaming through, radiant glow, simplified iconic shapes"],
    ["woodcarve", "나무 조각", "결이 살아 있는 목각", "#713f12", "#fde68a", "hand-carved wooden relief sculpture, visible wood grain and chisel marks, layered depth, warm oiled wood tones, raking side light, folk craftsmanship"],
    ["mosaic", "타일 모자이크", "작은 돌조각을 붙인 벽화", "#0e7490", "#fcd34d", "ancient mosaic made of small stone and glass tiles, visible grout lines, slightly irregular tesserae, golden accents, Byzantine-inspired richness, frontal composition"],
  ]],
  ["anime", "애니·만화·게임", [
    ["citypop", "시티팝 애니", "80년대 밤바다·야자수", "#db2777", "#22d3ee", "1980s city pop anime illustration, sunset gradient sky, seaside highway and palm trees, clean cel shading, pink and turquoise palette, breezy nostalgic summer mood"],
    ["cel90", "90년대 셀 애니", "손으로 칠한 옛 만화영화", "#a16207", "#c4b5fd", "1990s hand-drawn cel animation still, painted backgrounds, slightly muted colors, film grain and tiny dust, bold ink outlines, nostalgic television anime look"],
    ["shonen", "액션 소년만화", "기합·속도선·폭발", "#dc2626", "#fde047", "high-energy action anime frame, dynamic foreshortening, speed lines, glowing energy effects, intense expression, strong rim light, vivid saturated colors"],
    ["romance", "순정만화", "꽃·반짝임·큰 눈", "#f9a8d4", "#fef2f2", "romantic shoujo manga illustration, large sparkling eyes, delicate thin lines, floating flower petals and soft sparkles, pastel watercolor tints, tender emotional mood"],
    ["manga", "흑백 만화책", "펜 선과 스크린톤", "#171717", "#f5f5f5", "black and white manga panel art, expressive ink linework, screentone shading, strong blacks, dramatic composition, printed paper texture, monochrome only"],
    ["comic", "미국 만화책", "굵은 선·망점 색", "#1d4ed8", "#ef4444", "classic American comic book art, bold black ink outlines, halftone dot shading, flat primary colors, heroic poses, dramatic perspective"],
    ["darktoon", "다크 웹툰", "긴장감 있는 스릴러 웹툰", "#0f172a", "#7f1d1d", "dark cinematic Korean webtoon style, sharp clean linework, deep shadows with a single accent color, tense thriller atmosphere, realistic proportions, detailed urban backgrounds"],
    ["fantasytoon", "판타지 웹소설 표지", "빛나는 주인공·화려한 갑옷", "#4338ca", "#fcd34d", "Korean fantasy web novel cover illustration, highly polished digital painting, elegant hero in ornate costume, glowing magical particles, dramatic backlight, luxurious detail"],
    ["chibi", "귀여운 꼬마 캐릭터", "머리 크고 몸 작은 2등신", "#fb7185", "#bae6fd", "cute chibi illustration, two-heads-tall characters with big heads and tiny bodies, simple rounded shapes, thick soft outlines, bright cheerful flat colors, sticker-like charm"],
    ["pixel", "픽셀 아트", "옛날 오락실 게임", "#4c1d95", "#34d399", "detailed 16-bit pixel art scene, limited color palette, crisp square pixels, side-view retro game composition, atmospheric dithering"],
  ]],
  ["paint", "그림·회화", [
    ["inkwash", "수묵화", "먹 번짐과 여백", "#262626", "#e7e5e4", "East Asian ink wash painting, flowing black ink gradations, expressive brush strokes, generous empty space, misty mountains, rice paper texture, one small touch of muted red"],
    ["minhwa", "민화 병풍", "모란·호랑이 진한 오방색", "#b91c1c", "#15803d", "Korean minhwa folk painting, bold outlines, vivid mineral pigments in red, blue, yellow and green, flat stylized perspective, decorative peonies, clouds and tigers, aged silk texture"],
    ["ukiyo", "일본 목판화", "파도 물결·납작한 색면", "#1e40af", "#fed7aa", "traditional Japanese woodblock print, flat areas of color, flowing contour lines, stylized waves and clouds, indigo and vermilion palette, visible wood grain and paper texture"],
    ["impress", "인상파 유화", "빛이 부서지는 짧은 붓질", "#7dd3fc", "#fbcfe8", "impressionist oil painting, short broken brush strokes, shimmering outdoor light, vibrant complementary colors, soft edges, sunlit atmosphere, canvas texture"],
    ["swirl", "소용돌이 유화", "꿈틀대는 두꺼운 물감", "#1e3a8a", "#facc15", "expressive post-impressionist oil painting, thick impasto paint, swirling rhythmic brush strokes, intense cobalt blue and golden yellow, emotional night energy"],
    ["baroque", "명화 초상", "어둠 속 한 줄기 빛", "#1c1917", "#b45309", "baroque chiaroscuro oil painting, single warm light source emerging from deep darkness, realistic faces and fabrics, theatrical composition, varnished old-master finish"],
    ["pencil", "연필 스케치", "섬세한 흑연 명암", "#e5e5e5", "#737373", "realistic graphite pencil drawing, fine hatching and smooth shading, careful light and shadow, slightly smudged edges, white textured drawing paper, monochrome"],
    ["colorpencil", "색연필", "포근한 그림일기", "#fca5a5", "#fef08a", "colored pencil illustration, layered visible pencil strokes, gentle warm colors, simple friendly drawing, white paper showing through, picture-diary feeling"],
    ["gouache", "구아슈 그림책", "보송한 불투명 물감", "#0f766e", "#fecdd3", "gouache children's book illustration, opaque matte paint, soft dry-brush texture, simplified shapes, harmonious muted colors, cozy storytelling composition"],
    ["engrave", "옛 동판화", "촘촘한 선으로 새긴 옛 책", "#57534e", "#f5e6c8", "antique 19th-century engraving, fine cross-hatched black lines, encyclopedic detail, aged cream paper, scientific book illustration, subtle sepia tint"],
  ]],
  ["explain", "유튜브 해설", [
    ["stickman", "졸라맨 해설", "막대 사람·단순한 상황극", "#ffffff", "#94a3b8", "simple stick figure explainer drawing, round heads with minimal funny faces, thick black marker lines on plain white background, one or two flat accent colors, clear single idea"],
    ["chalk", "칠판 분필", "초록 칠판에 분필 그림", "#14532d", "#fefce8", "chalk drawing on a dark green classroom blackboard, dusty white and pastel chalk lines, smudges and eraser marks, simple educational diagram-like scene"],
    ["marker", "화이트보드 마커", "마커로 쓱쓱 그린 설명", "#f8fafc", "#2563eb", "whiteboard marker drawing, clean black outlines with blue and red marker accents, simple confident strokes, bright white glossy board, friendly explainer composition"],
    ["spaceflat", "과학 플랫", "어두운 우주·빛나는 도형", "#312e81", "#f472b6", "science explainer flat vector illustration, dark indigo background with vivid glowing gradients, simplified round shapes, cute tiny characters, cosmic scale, clean smooth edges"],
    ["collagedoc", "콜라주 다큐", "흑백 인물 + 색종이 조각", "#facc15", "#171717", "editorial documentary collage, black and white cut-out photographs with rough white edges, torn paper, tape and bold flat color blocks, halftone texture, dynamic layout"],
    ["doodle", "노트 낙서", "줄 공책에 볼펜 낙서", "#dbeafe", "#1e40af", "ballpoint pen doodle on lined notebook paper, playful sketchy lines, little arrows and stars, blue ink with yellow highlighter accents, student-notes charm"],
    ["isoinfo", "입체 인포그래픽", "비스듬히 본 깔끔한 도시", "#38bdf8", "#e0e7ff", "clean isometric vector infographic illustration, precise 30-degree projection, simplified buildings, roads and people, cool blue palette with one orange accent, light background"],
    ["neonline", "검정 바탕 네온선", "빛나는 선만으로 그림", "#020617", "#a3e635", "glowing neon line art on pure black background, thin luminous outlines, minimal shapes, lime and white light, subtle bloom, high contrast, modern tech explainer look"],
    ["silhouette", "실루엣 이야기", "검은 그림자와 노을 바탕", "#0c0a09", "#fb923c", "silhouette storytelling illustration, solid black figures and landscape against a glowing gradient sky, clear readable poses, layered depth, dramatic and simple"],
    ["animalman", "동물 상황극", "옷 입은 동물이 사람처럼", "#a16207", "#bbf7d0", "photorealistic anthropomorphic animals wearing everyday human clothes and acting out the scene, expressive faces, detailed fur, natural cinematic light, gentle humor"],
  ]],
  ["era", "시대·다큐", [
    ["joseon", "조선 사극", "한복·궁궐·등잔불", "#7f1d1d", "#fcd34d", "Joseon dynasty historical drama still, accurate hanbok and tiled-roof palaces, lantern and candle light, rich silk colors, cinematic shallow focus, dignified atmosphere"],
    ["rome", "고대 로마", "대리석·군단·먼지 이는 햇빛", "#b45309", "#f5f5f4", "ancient Rome historical epic still, marble columns and crowded forum, period-accurate togas and armor, dusty golden sunlight, wide cinematic composition"],
    ["medieval", "중세 기사", "성·횃불·안개", "#3f3f46", "#ca8a04", "medieval Europe film still, stone castles, chainmail and wool cloaks, torchlight and morning mist, muted earthy colors, gritty realistic detail"],
    ["korea80", "80년대 한국", "골목·구멍가게·빛바랜 색", "#0f766e", "#fdba74", "1980s Korean neighborhood photograph, narrow alleys, small corner shops, period cars and clothes, faded film colors, warm afternoon light, nostalgic realism"],
    ["wararchive", "전쟁 기록 흑백", "낡은 기록 필름", "#292524", "#a8a29e", "mid-20th-century archival documentary style photograph, black and white, scratches and dust, soft focus, heavy sky, solemn human moment"],
    ["industrial", "산업혁명", "증기·톱니·공장 굴뚝", "#292524", "#d97706", "industrial revolution scene, steam engines, iron gears and brick factories, smoky amber light, workers in period clothing, painterly realistic detail"],
    ["naturedoc", "자연 다큐", "야생을 가까이서", "#166534", "#fde68a", "wildlife documentary photograph, super telephoto lens, animal in natural habitat, crisp fur and feather detail, soft early light, blurred foreground grass"],
    ["deepspace", "우주 다큐", "행성·우주선 사실적으로", "#020617", "#6366f1", "photorealistic space documentary visualization, planets, nebulae and spacecraft, physically accurate sunlight, crisp black shadows, vast scale, awe-inspiring composition"],
    ["crime", "사건 다큐", "어두운 방·한 줄기 불빛", "#0f172a", "#ca8a04", "true crime documentary reenactment still, dark interior with a single practical lamp, anonymous figure seen from behind, desaturated cold tones, tense quiet mood"],
    ["mystery", "안개 미스터리", "으스스한 숲과 폐가", "#1e293b", "#4d7c0f", "eerie mystery scene, thick fog, abandoned house and bare trees, dim moonlight, muted green-grey palette, unsettling stillness, cinematic wide shot"],
  ]],
  ["trend", "유행·미래", [
    ["hologram", "홀로그램", "무지갯빛 투명 막", "#a78bfa", "#99f6e4", "holographic iridescent 3D render, translucent chrome surfaces shifting pink, cyan and violet, soft light refraction, floating objects, sleek futuristic background"],
    ["glass3d", "유리 3D", "맑은 유리·부드러운 빛", "#bfdbfe", "#fbcfe8", "frosted and clear glass 3D render, smooth thick glass shapes, realistic refraction and caustics, soft gradient background, premium modern interface aesthetic"],
    ["synthwave", "신스웨이브", "보랏빛 격자·네온 태양", "#581c87", "#fb7185", "synthwave retro-futuristic scene, neon grid floor stretching to the horizon, glowing striped sun, purple and hot pink sky, chrome highlights, 1980s arcade energy"],
    ["y2k", "Y2K", "2000년대 반짝이 크롬", "#e879f9", "#e2e8f0", "Y2K aesthetic, shiny liquid chrome, bubbly translucent plastic, icy blue and pink, lens sparkles, early-2000s pop magazine energy, playful composition"],
    ["popart", "팝아트", "원색·굵은 점무늬", "#ef4444", "#fde047", "pop art print, bold black outlines, large halftone dots, flat vivid primary colors, graphic high-contrast composition, screen-printed texture"],
    ["riso", "리소 인쇄", "두 색이 어긋난 인쇄 느낌", "#fb7185", "#0ea5e9", "risograph print illustration, two or three spot colors overlapping, slight misregistration, grainy ink texture, simple bold shapes, off-white paper"],
    ["travelposter", "옛 여행 포스터", "납작한 풍경·따뜻한 색", "#0e7490", "#fdba74", "mid-century travel poster illustration, simplified landscape in flat color planes, strong light and shadow shapes, elegant composition, slightly aged print"],
    ["bauhaus", "기하학 포스터", "원·네모·세모 원색", "#dc2626", "#1d4ed8", "Bauhaus-inspired geometric composition, circles, squares and diagonal bars, red, blue, yellow and black on cream, balanced modernist layout, flat print texture"],
    ["doubleexp", "이중 노출", "사람 속에 겹친 풍경", "#334155", "#fed7aa", "double exposure photograph, human silhouette filled with a landscape or city scene, clean pale background, soft blended edges, poetic cinematic mood"],
    ["scifi", "SF 콘셉트아트", "거대한 구조물·미래 도시", "#0c4a6e", "#fb923c", "science fiction concept art, monumental futuristic architecture, tiny figures for scale, atmospheric perspective, painterly digital brushwork, cool haze with warm light accents"],
  ]],
];

const toStyle = ([id, label, desc, from, to, prompt]: Row): ImageStyle => ({ id, label, desc, bg: `linear-gradient(135deg,${from},${to})`, prompt: `Style: ${prompt}.` });

/** 큐시트에서 고르는 모든 스타일 — 원래 것 + 100가지 */
export const CUE_STYLES: ImageStyle[] = [...IMAGE_STYLES, ...MORE.flatMap(([, , rows]) => rows.map(toStyle))];
/** 종류 칸 */
export const STYLE_KINDS: StyleKind[] = [
  { id: "basic", title: "기본", ids: IMAGE_STYLES.map((x) => x.id) },
  ...MORE.map(([id, title, rows]) => ({ id, title, ids: rows.map((r) => r[0]) })),
];

/** 그림 AI 에 보낼 글 = 장면 설명 + 스타일. 다른 화면의 imagePrompt 와 달리 글자 금지 같은 규칙을 붙이지 않는다 */
export const cueImagePrompt = (scene: string, style: ImageStyle) => `${scene.trim()} ${style.prompt}`;
