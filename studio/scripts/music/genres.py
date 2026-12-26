# 장르 24 × 10곡 = 240곡 (2026-12-26 사장님 "400곡 정도 장르별로", "음악 다양하게") — ai-161 부터. "이름 | 악기·느낌 | 빠르기 | 조"
GENRES = [
("피아노", "solo or lead piano music, expressive, intimate recording", """
빈 방의 오후 | felt piano solo, soft pedal noise, slow and tender | 66 | D major
계단을 오르며 | rising arpeggio piano, light strings | 92 | A major
흰 건반 | minimal repeating piano pattern, hypnotic | 104 | F major
첫눈 오는 창가 | high register piano, music box, gentle reverb | 72 | E flat major
걷다가 멈춘 곳 | melancholic piano, solo cello answer | 70 | B minor
왈츠를 배우는 날 | playful piano waltz in three, light touch | 138 | G major
비 그친 뒤 | flowing piano, warm pad, hopeful modulation | 84 | C major
깊은 밤의 편지 | nocturne style piano, rubato, dark warm tone | 60 | C sharp minor
달리는 손가락 | fast virtuosic piano runs, light percussion | 142 | A minor
다시 만난 건반 | grand cinematic piano, wide low octaves, strings swell | 78 | F minor"""),
("어쿠스틱 기타", "acoustic guitar music, organic, wooden, natural room sound", """
마당 있는 집 | fingerstyle guitar, soft harmonica | 88 | G major
빨래 마르는 오후 | strummed guitar, ukulele, hand claps | 112 | C major
시골 버스 | slide guitar, light shaker, easygoing | 96 | D major
여섯 줄의 산책 | nylon guitar duet, gentle bass | 100 | E minor
모닥불 | slow fingerpicking, warm cello, crackling cozy mood | 72 | A minor
자전거 바구니 | bright picked guitar, glockenspiel, brushed snare | 124 | A major
바다 앞 벤치 | open tuning guitar, soft pad, waves like swell | 80 | D major
골목 끝 가게 | percussive fingerstyle guitar taps, groove | 108 | B minor
일요일 늦잠 | lazy guitar, mellow electric piano | 76 | F major
떠나는 아침 | driving folk guitar, kick drum, banjo | 128 | E major"""),
("발라드", "emotional Korean ballad style instrumental, lyrical melody, rich harmony", """
그대로인 이름 | piano, string section, slow build to big chorus | 70 | E flat major
우산 하나 | acoustic guitar, soft drums, saxophone melody | 74 | C major
못다 한 말 | piano, solo violin, restrained drums | 66 | G minor
겨울 정류장 | electric piano, warm strings, chimes | 72 | B flat major
십 년 뒤에도 | power ballad, electric guitar lead, big drums | 76 | D major
조용한 고백 | nylon guitar, flute melody, light strings | 68 | F major
마지막 열차 | piano octaves, cello, dramatic key change | 72 | A minor
너의 방 불빛 | soft rnb ballad, rhodes, finger snaps | 80 | A flat major
봄밤 | clarinet melody, piano, brushed drums | 78 | G major
돌아온 계절 | orchestra ballad, oboe, harp, timpani swell | 69 | E major"""),
("팝", "bright modern pop instrumental, catchy hook, polished production", """
월요일도 괜찮아 | synth plucks, claps, funky guitar | 118 | C major
새 신발 | bouncy bass, whistled hook, snaps | 110 | G major
버스 창가 자리 | dream pop guitar, soft drums, airy pads | 98 | D major
오늘의 기분 | tropical marimba, light kick, vocal like synth | 104 | A major
불 켜진 도시 | electropop, sidechained synths, big chorus | 124 | F minor
달콤한 계획 | piano pop, handclaps, brass hits | 120 | E flat major
풍선처럼 | indie pop, glockenspiel, driving toms | 132 | B flat major
주말 약속 | dance pop, slap bass, bright strings | 122 | A minor
한 걸음 더 | anthem pop, gang percussion, uplifting chords | 128 | E major
여름 끝자락 | mellow pop, chorus guitar, soft synth lead | 92 | F sharp minor"""),
("재즈", "authentic small group jazz, live room feel, swinging", """
지하 계단 아래 | piano trio, walking bass, brushes | 132 | B flat major
늦은 주문 | tenor sax ballad, soft piano, upright bass | 68 | E flat major
블루 간판 | muted trumpet, cool jazz, ride cymbal | 116 | D minor
빗소리와 커피 | jazz guitar, vibraphone, relaxed swing | 96 | F major
열두 시 십 분 | hard bop, trumpet and sax unison riff | 176 | C minor
모자 쓴 신사 | gypsy jazz, rhythm guitars, violin lead | 184 | G minor
창고 연습실 | hammond organ trio, bluesy groove | 108 | F minor
스윙 구두 | small big band, clarinet, hand claps | 160 | A flat major
푸른 연기 | slow modal jazz, soprano sax, open chords | 72 | D dorian
일요일 브런치 | light piano jazz waltz, brushes | 144 | C major"""),
("보사노바·라틴", "warm latin rhythm instrumental, organic percussion", """
이파네마 말고 우리 동네 | bossa nova nylon guitar, soft shaker, flute | 126 | F major
레몬 나무 | bossa piano, light rim shots, double bass | 118 | D major
오후의 삼바 | samba percussion, cavaquinho, whistle | 138 | G major
붉은 치마 | tango, bandoneon, staccato strings | 120 | A minor
항구의 저녁 | bolero, spanish guitar, maracas | 84 | E minor
살사 교실 | salsa piano montuno, congas, brass | 176 | C minor
야자수 그늘 | mambo light, vibraphone, bongos | 112 | B flat major
기타와 선풍기 | slow bossa, rhodes, warm bass | 100 | A major
불꽃 구두 | flamenco guitar, palmas claps, cajon | 128 | E phrygian
바다로 가는 길 | latin pop, acoustic guitar, trumpet hook | 104 | D minor"""),
("클래식 실내악", "classical chamber music style, elegant, acoustic ensemble, original composition", """
응접실 | string quartet, graceful, mozart era style | 120 | G major
회중시계 | harpsichord and strings, baroque counterpoint | 104 | D minor
호숫가 | flute, harp, viola, impressionist harmony | 72 | D flat major
초대장 | wind quintet, witty and light | 126 | F major
미뉴에트 연습 | piano and violin minuet, polite | 132 | A major
촛불 아래 | solo cello, slow prelude, deep resonance | 63 | G major
황금 액자 | string orchestra, noble processional | 84 | C major
겨울 정원 | sad string adagio, sustained lines | 56 | B minor
빠른 편지 | string quartet presto, running notes | 152 | E minor
작은 무도회 | viennese waltz, strings, clarinet | 168 | B flat major"""),
("오케스트라 시네마틱", "cinematic orchestral film score, wide, detailed, dynamic", """
성문이 열리면 | french horns, choir pad, war drums | 96 | D minor
별을 건너는 배 | soaring strings, celesta, brass theme | 88 | E flat major
마지막 언덕 | slow build, solo horn, massive finale | 74 | C minor
안개 속 행군 | low strings ostinato, snare, bassoon | 104 | G minor
처음 본 바다 | lush strings, harp glissando, flute | 80 | D major
영웅의 귀향 | triumphant brass, cymbals, full orchestra | 112 | B flat major
비밀의 방 | celesta, pizzicato, mysterious woodwinds | 92 | F sharp minor
폭풍의 눈 | aggressive low brass, taiko, racing strings | 144 | E minor
어린 왕의 노래 | boy choir like pad, harp, tender strings | 70 | A flat major
하늘 위에서 | aerial sweeping strings, light percussion, hope | 118 | G major"""),
("힙합·트랩", "instrumental hip hop beat, heavy groove, head nodding, clean mix", """
옥상 아지트 | boom bap drums, dusty piano sample feel | 90 | C minor
골목 대장 | trap 808 bass, bells, rolling hi-hats | 140 | F minor
현금 다발 말고 꿈 | brass stabs, big snare, confident | 94 | D minor
새벽 세 시 | dark trap, detuned synth, sparse | 132 | G minor
낡은 카세트 | jazzy hip hop, vinyl texture, sax loop | 86 | B flat minor
운동화 끈 | bouncy west coast synth lead, funky bass | 98 | A minor
마이크 테스트 | drumline hip hop, claps, siren synth | 102 | E minor
지하철 막차 | melodic trap guitar, emotional | 144 | C sharp minor
도장 깨기 | drill bass slides, orchestral hits | 142 | D minor
느긋한 걸음 | old school groove, flute loop, warm bass | 88 | F major"""),
("R&B·소울", "smooth rnb and soul instrumental, warm, tasteful musicianship", """
낮은 조명 | rhodes, silky bass, slow drums | 72 | E flat minor
두 번째 잔 | neo soul guitar chords, loose drums | 84 | D minor
벨벳 의자 | string pads, finger snaps, falsetto like synth | 78 | A flat major
창문 열린 차 | groovy bass, clavinet, tight drums | 96 | G minor
주말의 소울 | motown style tambourine, horns, piano | 116 | C major
느린 엘리베이터 | nineties rnb, electric piano, warm pads | 88 | F minor
손 편지를 받은 날 | gospel organ, piano, choir pad, uplifting | 80 | B flat major
달빛 주차장 | alternative rnb, reverb guitar, sub bass | 70 | C sharp minor
춤추는 부엌 | soul funk, wah guitar, horns | 108 | E minor
다정한 간격 | wurlitzer, brushed drums, soft trumpet | 76 | G major"""),
("펑크·디스코", "funk and disco instrumental, tight rhythm section, danceable", """
반짝이는 바닥 | disco strings, four on the floor, octave bass | 120 | A minor
회전문 | slap bass, clean funk guitar, clavinet | 106 | E minor
금색 재킷 | brass riffs, congas, groovy drums | 112 | G minor
롤러스케이트 | nu disco, filtered synths, claps | 122 | C minor
주유소 댄스 | heavy funk groove, organ, cowbell | 100 | D minor
엘리베이터 디스코 | light french disco, vocoder like synth | 118 | F major
계산기 두드리며 | quirky funk, muted guitar, synth bass | 110 | B flat major
축제 전날 | afro funk, horn section, percussion | 116 | A minor
별난 이웃 | seventies cop show funk, wah, flute | 124 | F minor
마지막 곡입니다 | euphoric disco piano, strings, handclaps | 126 | E flat major"""),
("하우스·EDM", "electronic dance music instrumental, clean powerful mix, club energy", """
해 뜨는 옥상 | deep house, warm chords, soft vocal like pads | 122 | A minor
네온 수영장 | tropical house, steel drum, plucks | 108 | C major
빌딩 사이로 | progressive house, long build, bright lead | 128 | F sharp minor
심장 박동 | driving techno, dark kick, metallic hats | 132 | D minor
무지개 버튼 | future bass, supersaw chords, cute lead | 150 | E flat major
출근길 하우스 | piano house, claps, uplifting | 124 | G minor
전광판 | big room festival synth, massive drums | 128 | F minor
유리 계단 | melodic techno, arpeggios, hypnotic | 123 | B minor
통통 | bouncy bass house, quirky synths | 126 | C minor
질주 본능 | drum and bass, airy pads, fast breaks | 174 | E minor"""),
("신스웨이브", "eighties synthwave instrumental, analog synths, gated drums, nostalgic", """
보라색 고속도로 | pulsing bass, neon lead, big snare | 104 | A minor
되감기 단추 | warm analog pads, chorus guitar | 96 | F major
오락실 문 닫을 때 | arcade arpeggio, bittersweet melody | 110 | D minor
미래에서 온 전화 | dark synth bass, robotic rhythm | 100 | E minor
해변의 컨버터블 | sunny synth lead, sax solo | 116 | G major
레이저 창고 | fast outrun, distorted bass | 130 | C minor
첫 컴퓨터 | playful analog bleeps, soft drums | 108 | B flat major
우주 정거장 무전 | slow ambient synthwave, wide pads | 80 | F sharp minor
체육관의 여름 | training montage rock synth, power toms | 122 | E major
엔딩 크레딧 | nostalgic ballad, bell synth, gated reverb | 86 | D major"""),
("록", "guitar driven rock instrumental, live drums, energetic band", """
차고 문을 열고 | garage rock riff, raw drums | 138 | E minor
맞바람 | alternative rock, wall of guitars, soaring lead | 124 | D major
고속도로 휴게소 | southern rock, slide guitar, organ | 112 | A major
한판 붙자 | hard rock riff, heavy drums | 104 | E minor
젖은 운동장 | emotional post rock, delay guitars, slow build | 96 | B minor
스무 살 | pop punk, fast power chords | 168 | G major
깃발 | stadium rock, stomps and claps | 86 | A minor
검은 가죽 | blues rock, gritty lead guitar | 92 | G minor
푸른 신호등 | indie rock, jangly guitars, driving bass | 144 | C major
철문 | metal riffs, double kick, dark | 150 | D minor"""),
("앰비언트", "ambient atmospheric music, slowly evolving textures, no strong beat", """
새벽 안개 | soft drones, distant piano notes | 60 | D major
물속 | submerged pads, gentle bubbles like synth | 64 | B flat major
별자리 지도 | shimmering bells, long reverb | 66 | E major
오래된 숲 | airy flute, low drone, organic textures | 60 | A minor
빙하 | cold glassy pads, slow bass swells | 62 | C sharp minor
숨 고르기 | meditation bowls, warm drone | 60 | F major
빈 활주로 | wide synth pads, faint radio like texture | 70 | G minor
느린 구름 | reversed guitar, soft strings | 68 | C major
잠들기 전 | lullaby pad, tiny music box | 63 | G major
깊은 동굴 | dark ambient, water resonance, low rumble | 60 | E minor"""),
("트로트·옛가요풍", "Korean trot and old Korean pop style instrumental, sentimental melody, original composition", """
장날 | lively trot, accordion, brass, two beat bass | 136 | A minor
신작로 | nostalgic trot, saxophone melody, strings | 124 | D minor
막걸리 한 사발 | cheerful trot, electric organ, claps | 140 | G major
부산행 완행열차 | slow trot, mournful trumpet, tremolo guitar | 96 | E minor
꽃분홍 치마 | disco trot, synth brass, upbeat | 146 | C minor
다방 커피 | seventies Korean pop, combo organ, light drums | 108 | F major
어머니의 재봉틀 | sentimental trot ballad, accordion, violin | 88 | G minor
잔치 났네 | festive trot, piccolo, tambourine | 150 | D major
항구의 이별 | blues trot, saxophone, brushed drums | 76 | A minor
청춘은 지금부터 | modern trot, edm drums, brass hook | 138 | B flat minor"""),
("국악 퓨전", "Korean traditional instruments blended with modern arrangement", """
백자 | gayageum, soft piano, spacious | 72 | G major pentatonic
북소리 | janggu and buk drums, taepyeongso, powerful | 120 | D minor
대숲 바람 | daegeum bamboo flute, ambient pad | 64 | A minor pentatonic
한옥 카페 | gayageum with lofi beat, warm bass | 84 | E minor
해금의 밤 | haegeum lead, cinematic strings | 70 | C minor
탈놀이 | playful samulnori rhythm, funky bass | 116 | F major pentatonic
단청 | geomungo riff, electronic drums | 104 | B minor
나루터 | piri and acoustic guitar, gentle | 78 | D major pentatonic
용마루 | grand orchestra with taepyeongso and buk | 98 | G minor
설날 아침 | bright gayageum ensemble, sogeum, light percussion | 108 | C major pentatonic"""),
("월드 뮤직", "world music inspired instrumental, authentic acoustic colors", """
사막의 별 | oud, darbuka, long flute, mysterious | 96 | D phrygian dominant
아일랜드 언덕 | celtic fiddle, tin whistle, bodhran | 120 | D major
초원의 북 | african djembe, kalimba, joyful | 112 | G major
작은 섬 | hawaiian ukulele, steel guitar | 92 | F major
설산 마을 | andean pan flute, charango | 104 | E minor
비단길 | erhu, dulcimer, caravan rhythm | 88 | A minor pentatonic
벚꽃 정원 | koto, shakuhachi, soft water mood | 70 | D minor pentatonic
파리의 골목 | french musette accordion waltz | 172 | A minor
인도의 아침 | sitar, tabla, warm drone | 90 | C major
발칸 결혼식 | fast brass band, clarinet, odd energy | 158 | D minor"""),
("블루스·컨트리", "american roots instrumental, blues and country, live players", """
비포장길 | country guitar, train beat drums, fiddle | 126 | G major
먼지 낀 기타 | slow delta blues, slide guitar | 68 | E minor
목장의 아침 | banjo, mandolin, upright bass, bright | 132 | D major
셔플 한 바퀴 | electric blues shuffle, harmonica | 118 | A major
낡은 트럭 | country rock, telecaster twang, organ | 108 | E major
현관 앞 흔들의자 | porch folk, dobro, brushed snare | 84 | C major
블루스를 아는 고양이 | playful blues piano, walking bass | 104 | F major
붉은 노을 들판 | pedal steel, spacious country ballad | 72 | D major
도박사의 부츠 | spaghetti western guitar, whistle, tambourine | 110 | A minor
도넛 가게 | rockabilly slap bass, twangy guitar | 172 | E major"""),
("키즈·동요풍", "cute childlike instrumental, playful, simple melody, safe and bright", """
뽀글뽀글 | xylophone, bubbles like synth, soft kick | 116 | C major
꼬마 기차 | chugging snare, piccolo, train whistle like flute | 124 | G major
구름 솜사탕 | music box, ukulele, gentle | 92 | F major
공룡 걸음 | tuba, big drum, funny march | 88 | C minor
숫자 놀이 | toy piano, claps, bouncing bass | 120 | D major
잘 자 곰돌이 | celesta lullaby, soft strings | 66 | A flat major
비눗방울 | harp, glockenspiel, light waltz | 144 | A major
줄넘기 | recorder, tambourine, fast and happy | 138 | G major
호기심 상자 | curious clarinet, pizzicato, shaker | 104 | B flat major
생일 아침 | kazoo like synth, brass, party drums | 128 | E flat major"""),
("계절·명절", "seasonal instrumental with clear seasonal mood, original composition", """
종소리 골목 | christmas sleigh bells, piano, strings | 108 | C major
눈사람 행진 | playful winter march, brass, bells | 124 | G major
벽난로 앞 | jazz christmas mood, brushes, celesta | 92 | F major
벚꽃 비 | spring piano, flute, light strings | 100 | D major
모내기 | early summer acoustic, whistle, hand percussion | 112 | G major
장마 | rainy rhodes, soft beat, vibraphone | 78 | E minor
수박 먹는 날 | summer ukulele, surf guitar, claps | 132 | A major
한가위 보름달 | warm gayageum, strings, family gathering | 80 | D major pentatonic
단풍길 | autumn cello, acoustic guitar, piano | 74 | B minor
새해 첫날 | hopeful orchestra, bells, rising brass | 96 | E flat major"""),
("광고·기업 홍보", "corporate and commercial background music, motivating, clean, professional", """
성장 곡선 | muted guitar, piano, steady kick, uplifting | 120 | C major
함께 만드는 길 | strings, claps, warm piano, inspiring | 112 | D major
신제품 발표 | sleek minimal synth, deep bass, premium | 104 | F minor
믿을 수 있는 이름 | noble piano, horn, soft strings | 84 | E flat major
기술의 온도 | glitchy electronics, warm pads | 110 | A minor
회의실 창밖 | light corporate house, plucks | 122 | G major
현장의 땀 | stomp percussion, electric guitar, determined | 100 | E minor
고객의 하루 | cheerful ukulele, whistle, handclaps | 118 | F major
수치로 증명 | precise marimba and synth sequence | 116 | B minor
다음 백 년 | cinematic corporate, big drums, brass finale | 92 | B flat major"""),
("짧은 시작·끝 음악", "short opening theme for a video, immediate strong start and clear final ending chord", """
방송 시작 | brass fanfare, timpani, strings, progressive news opening | 126 | D major
채널 열기 | bright synth hook, claps, modern | 120 | C major
자, 시작합니다 | funky guitar hit, drums, playful | 112 | G major
고급 인사 | piano and strings, elegant | 88 | E flat major
다큐의 문 | deep drum hit, horn theme, wide | 84 | D minor
퀴즈 시작 | game show synth brass, drum roll | 138 | F major
오늘의 이야기 | warm acoustic guitar, glockenspiel | 100 | A major
긴장 시작 | sub hits, ticking, riser, sudden stop | 110 | C minor
구독 고마워요 | happy ukulele outro, whistle | 116 | G major
다음 시간에 | mellow lofi outro, rhodes | 80 | F major"""),
("하이브리드·실험", "genre blending instrumental, surprising but usable as background music", """
바흐와 비트 | baroque harpsichord over hip hop drums | 92 | D minor
첼로 전기 | distorted cello, electronic percussion | 108 | C minor
민속 로봇 | folk accordion with glitch beats | 118 | G minor
재즈 우주선 | space synths with swinging drums and bass | 124 | F minor
오페라 하우스 뒷문 | dramatic strings with deep house beat | 122 | A minor
물방울 악단 | water percussion like sounds, marimba, clicks | 100 | E major
태엽 도시 | clockwork percussion, music box, dark strings | 96 | B minor
서부의 네온 | western guitar with synthwave bass | 106 | E minor
합창과 저음 | wordless choir pad with heavy sub bass | 74 | F sharp minor
종이 접기 | paper like percussion, kalimba, soft synth | 110 | D major"""),
]
