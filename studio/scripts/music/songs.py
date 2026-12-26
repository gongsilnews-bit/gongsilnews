# 직접 만드는 배경음악 목록 (2026-12-26 사장님) — 분위기 16 × 10곡 + 장르 24 × 10곡(genres.py) = 400곡. 이어 경쾌·희망 20 × 10곡(bright.py). 실제로 만들 400곡은 picks() (이름, 악기·느낌, 빠르기, 조)
MOODS = [
("뉴스 긴박", "urgent broadcast news underscore, tense pulsing, driving, serious, clean modern production", [
 ("속보", "staccato strings, ticking percussion, low synth pulse", 126, "D minor"), ("마감 10분 전", "fast marimba ostinato, tight snare, sub bass", 132, "C minor"), ("현장 연결", "electronic arpeggio, taiko hits, brass swells", 124, "E minor"), ("긴급 브리핑", "piano ostinato, cinematic drums, string stabs", 118, "G minor"), ("쟁점", "muted electric guitar pulse, hybrid drums, dark pad", 112, "A minor"),
 ("오늘의 헤드라인", "bright brass motif, orchestral snare, timpani, confident", 120, "C major"), ("추적", "plucked synth bass, hi-hats, tension risers", 128, "F minor"), ("숫자가 말한다", "glassy synth sequence, clicks, deep kick", 116, "B minor"), ("밤 뉴스", "low cello pulse, piano notes, sparse drums", 100, "D minor"), ("한 줄 속보", "short energetic synth stabs, breakbeat, bass drops", 135, "E minor")]),
("뉴스 차분", "calm news and information background, neutral, trustworthy, steady, unobtrusive", [
 ("아침 신문", "soft piano, light acoustic guitar, brushed drums", 96, "C major"), ("정리해 드립니다", "warm electric piano, soft kick, plucked strings", 92, "G major"), ("쉬운 설명", "pizzicato strings, marimba, gentle bass", 102, "F major"), ("세 줄 요약", "clean guitar pattern, shaker, warm pad", 98, "D major"), ("오후 브리핑", "mellow synth pulse, soft claps, round bass", 100, "A major"),
 ("차근차근", "felt piano, vibraphone, soft strings", 84, "E minor"), ("생활 정보", "ukulele, glockenspiel, light percussion", 108, "C major"), ("자료 화면", "ambient electronic, minimal clicks, soft arpeggio", 90, "B minor"), ("해설자", "acoustic bass, brushed snare, muted piano", 94, "D minor"), ("알아 두세요", "bright piano chords, light hand claps, soft synth", 104, "G major")]),
("경제·데이터", "modern business and finance documentary underscore, smart, precise, forward moving", [
 ("그래프", "minimal techno pulse, crisp plucks, deep bass", 118, "A minor"), ("돈의 흐름", "funky clean guitar, tight bass groove, electric piano", 106, "E minor"), ("시장이 열리면", "bright synth arpeggio, punchy drums, optimistic", 122, "D major"), ("금리 이야기", "dark piano, electronic pulse, low strings", 100, "C minor"), ("계산기", "playful plucks, finger snaps, walking bass", 110, "G minor"),
 ("큰손", "slow hip hop beat, jazzy piano chords, upright bass", 86, "F minor"), ("경기 곡선", "evolving synth sequence, soft kick, airy pad", 112, "B minor"), ("월급날", "groovy bass, bright keys, hand claps, cheerful", 114, "F major"), ("장부", "clock-like percussion, pizzicato, muted trumpet", 98, "D minor"), ("새 산업", "uplifting electronic, driving bass, wide pads", 120, "C major")]),
("고급·분양", "elegant luxury real estate film music, refined, spacious, premium, sophisticated", [
 ("펜트하우스", "smooth deep house, soft piano, silky pad", 112, "F minor"), ("한강 전망", "cinematic piano, warm strings, slow build", 78, "D major"), ("로비", "lounge jazz piano trio, brushed drums, upright bass", 88, "E flat major"), ("모델하우스", "minimal elegant electronic, soft plucks, airy vocals pads without words", 104, "A minor"), ("시그니처", "solo cello, piano, gentle orchestral swell", 72, "G major"),
 ("저녁 테라스", "nylon guitar, soft bossa percussion, warm bass", 96, "A major"), ("대리석", "slow downtempo beat, deep bass, crystalline bells", 84, "C minor"), ("스카이라운지", "chill house, rhodes chords, smooth bass", 116, "B minor"), ("준공식", "graceful strings, harp, hopeful horns", 80, "C major"), ("품격", "string quartet, delicate piano, waltz feel", 90, "D minor")]),
("밝은 집 소개", "bright friendly home tour music, sunny, light, welcoming, positive", [
 ("햇살 드는 거실", "acoustic guitar, soft claps, whistling melody", 108, "C major"), ("새 집 냄새", "ukulele, light drums, glockenspiel", 112, "F major"), ("문을 열면", "bright piano, tambourine, warm bass", 116, "G major"), ("창문 활짝", "indie folk guitar, stomps, cheerful hum", 120, "D major"), ("첫 이사", "happy piano pop, light synth, shaker", 110, "A major"),
 ("베란다 화분", "soft bossa guitar, flute, gentle percussion", 100, "E major"), ("부엌에서", "jazzy guitar, walking bass, brushed snare", 118, "B flat major"), ("골목 끝 집", "accordion touch, acoustic guitar, light waltz", 104, "C major"), ("두 식구", "warm electric piano, soft beat, sweet melody", 94, "G major"), ("좋은 자리", "funky light guitar, finger snaps, bright keys", 114, "D major")]),
("동네·산책", "relaxed neighborhood stroll music, warm, local, everyday, gentle groove", [
 ("동네 한 바퀴", "acoustic guitar fingerpicking, soft percussion, harmonica", 96, "G major"), ("시장 골목", "gypsy jazz guitar, light swing, clarinet", 124, "A minor"), ("버스 창가", "lo-fi guitar, soft beat, vinyl warmth", 82, "E minor"), ("벚꽃 길", "piano and strings, light bells, spring feeling", 92, "D major"), ("퇴근길", "mellow soul groove, rhodes, warm bass", 88, "F major"),
 ("주말 아침", "ukulele, light whistling, soft claps", 106, "C major"), ("오래된 가게", "retro jazz guitar, upright bass, brushes", 98, "B flat major"), ("강변 자전거", "breezy indie pop, clean guitars, steady drums", 118, "A major"), ("언덕 위 학교", "soft piano, recorder-like flute, nostalgic", 86, "F major"), ("밤 산책", "soft synth pads, slow beat, muted guitar", 80, "C minor")]),
("경쾌·꿀팁", "upbeat catchy background for tips and how-to video, playful, energetic, light", [
 ("바로 써먹기", "claps, bright plucks, bouncy bass", 122, "C major"), ("한 번에 끝", "funky guitar, punchy drums, brass hits", 118, "E minor"), ("쏙쏙", "marimba, finger snaps, cute synth", 116, "G major"), ("1분 요리", "gypsy jazz, fast acoustic guitar, brushes", 138, "D minor"), ("정리의 기술", "tropical plucks, light kick, airy synth", 110, "A major"),
 ("체크 체크", "electro pop, claps, bubbly bass", 124, "F major"), ("고수의 비법", "swing beat, muted trumpet, piano stabs", 128, "B flat major"), ("착착", "stomp clap folk, banjo, handclaps", 120, "D major"), ("오늘의 꿀팁", "happy piano house, bright chords", 122, "G major"), ("따라 하세요", "ukulele, kazoo-like synth, tambourine", 114, "C major")]),
("힙한·로파이", "trendy hip hop and lo-fi instrumental, cool, laid back, stylish groove", [
 ("성수동", "boom bap drums, jazzy piano sample, deep bass", 88, "D minor"), ("새벽 두 시", "lo-fi beats, dusty rhodes, vinyl crackle", 76, "A minor"), ("루프탑", "chill trap, airy synth, 808 bass", 140, "F minor"), ("카페 구석", "lo-fi guitar, soft drums, warm tape", 80, "E major"), ("퇴근 후", "r&b groove, smooth keys, finger snaps", 92, "B minor"),
 ("힙지로", "funk bass, crunchy drums, retro synth", 104, "G minor"), ("네온 간판", "synth bass, slow trap drums, dreamy pads", 130, "C minor"), ("골목 비트", "old school hip hop, scratch feel, horn sample", 94, "E minor"), ("비 오는 날", "lo-fi piano, rain-like texture, slow beat", 72, "F major"), ("출근 플레이리스트", "nu disco groove, clean guitar, punchy bass", 116, "A minor")]),
("미스터리·긴장", "dark mystery thriller underscore, suspenseful, eerie, slow tension, cinematic", [
 ("사라진 단서", "low drones, plucked strings, distant piano", 70, "D minor"), ("빈집", "creaking textures, music box, dark ambient pad", 64, "A minor"), ("낙찰의 함정", "ticking clock, pulsing bass, tense strings", 96, "C minor"), ("지하 2층", "deep sub drone, metallic hits, sparse piano", 60, "E minor"), ("마지막 통화", "cold synth pulse, reversed piano, heartbeat drum", 84, "F minor"),
 ("미제 사건", "noir jazz, muted trumpet, upright bass, brushes", 76, "G minor"), ("붉은 문", "high string tremolo, low cello, slow build", 72, "B minor"), ("안개 낀 항구", "ambient guitar, foghorn-like brass, dark pad", 66, "D minor"), ("밀실", "pizzicato strings, bassoon, sneaky rhythm", 92, "C minor"), ("진실 앞에서", "piano motif, rising strings, deep drums", 80, "E minor")]),
("웅장한 다큐", "epic cinematic documentary score, grand, sweeping, emotional, orchestral", [
 ("문명의 시작", "full orchestra, ethnic flute, deep drums", 84, "D minor"), ("산맥", "soaring strings, french horns, timpani", 78, "C major"), ("백 년의 도시", "piano ostinato, strings, building percussion", 96, "A minor"), ("바다를 건너", "sweeping orchestra, choir pads without words, big drums", 88, "E minor"), ("왕의 길", "solemn brass, war drums, low strings", 82, "G minor"),
 ("거인들", "hybrid orchestral, synth bass, massive drums", 100, "F minor"), ("지구의 아침", "warm strings, harp, gentle horns", 72, "D major"), ("건설의 시대", "driving strings, anvil hits, brass", 108, "C minor"), ("마지막 전투", "fast strings, taiko, choir pads without words", 128, "D minor"), ("별이 된 사람들", "solo violin, piano, emotional orchestra", 70, "B minor")]),
("국악풍", "traditional Korean instrumental music, gayageum, daegeum bamboo flute, janggu drum, pentatonic, Korean folk", [
 ("한옥 마당", "solo gayageum plucked zither, soft wind chimes, calm", 72, "A minor"), ("장터", "lively janggu and kkwaenggwari percussion, taepyeongso, folk dance", 126, "G major"), ("대숲", "daegeum bamboo flute solo, ambient pad, breathy", 60, "D minor"), ("궁궐의 아침", "elegant court music feeling, haegeum fiddle, gayageum", 66, "C major"), ("달항아리", "gayageum with soft piano, modern fusion, gentle", 80, "E minor"),
 ("사물놀이", "energetic Korean drums, buk, jing gong, driving rhythm", 140, "D minor"), ("먹빛", "geomungo low zither, sparse, contemplative", 58, "A minor"), ("단오", "cheerful gayageum, hand drum, light flute melody", 110, "F major"), ("조선의 밤", "haegeum fiddle, dark pad, slow janggu", 76, "G minor"), ("새 가락", "gayageum with hip hop beat, modern Korean fusion", 90, "A minor")]),
("슬픔·감동", "sad emotional instrumental, tender, heartfelt, slow, cinematic", [
 ("어머니", "solo felt piano, soft strings", 62, "C major"), ("빈 의자", "solo cello, sparse piano", 58, "D minor"), ("마지막 편지", "acoustic guitar, violin, quiet", 68, "A minor"), ("그해 겨울", "piano, cold ambient pad, light bells", 64, "E minor"), ("고향 집", "nostalgic strings, piano, gentle oboe", 70, "F major"),
 ("늦은 고백", "soft piano ballad, warm strings swell", 72, "G major"), ("기다림", "music box, piano, distant strings", 66, "B minor"), ("사진 한 장", "fingerpicked guitar, soft pad, hum", 74, "D major"), ("괜찮아", "hopeful piano, gentle strings, slow build", 76, "C major"), ("돌아오는 길", "solo violin, piano arpeggio, melancholic", 68, "G minor")]),
("따뜻한 사연", "warm heartwarming acoustic background, cozy, gentle, storytelling, kind", [
 ("난로 앞", "acoustic guitar, soft piano, warm bass", 84, "G major"), ("이웃", "light folk guitar, glockenspiel, brushed drums", 98, "C major"), ("도시락", "sweet piano melody, pizzicato, soft shaker", 96, "F major"), ("할머니 손", "accordion, acoustic guitar, tender waltz", 88, "D major"), ("작은 가게", "jazz guitar, soft brushes, upright bass", 92, "B flat major"),
 ("고마운 사람", "piano and strings, gentle uplifting", 80, "E flat major"), ("라디오 사연", "nylon guitar, warm rhodes, slow groove", 78, "A minor"), ("첫눈", "celesta, soft piano, light strings", 82, "C major"), ("같이 걷자", "indie folk, hand claps, warm hum", 102, "G major"), ("저녁 밥상", "soft marimba, guitar, cozy bass", 90, "D major")]),
("과학·우주", "futuristic science and space ambient underscore, curious, vast, clean synths", [
 ("궤도", "slow synth arpeggio, deep pad, distant bells", 80, "D minor"), ("현미경", "tiny plucks, glitch percussion, airy pad", 104, "A minor"), ("빛의 속도", "driving synthwave pulse, wide pads", 120, "E minor"), ("심해", "dark ambient, sonar pings, deep bass", 62, "C minor"), ("실험실", "quirky electronic, marimba, bubbles", 112, "G major"),
 ("인공지능", "clean digital arpeggio, soft kick, modern", 110, "B minor"), ("행성의 노래", "ethereal pads, choir texture without words, slow", 66, "F major"), ("원자", "minimal pulses, crisp clicks, evolving synth", 116, "D minor"), ("탐사선", "cinematic synth, heroic horns, steady pulse", 96, "C major"), ("우주정거장", "floating ambient piano, granular pad", 70, "A minor")]),
("레트로·시티팝", "retro 1980s city pop and synthwave instrumental, nostalgic, groovy, colorful", [
 ("88년 여름", "city pop, slap bass, bright electric piano, sax", 112, "F major"), ("오락실", "chiptune, 8-bit arpeggio, fast beat", 140, "C major"), ("카세트", "warm tape synth pop, drum machine", 104, "A minor"), ("한남대교 드라이브", "synthwave, gated drums, neon lead", 108, "E minor"), ("롤러장", "disco funk, strings, four on the floor", 120, "G minor"),
 ("다방", "old lounge organ, bossa rhythm box", 100, "D minor"), ("비디오 가게", "vhs synth, slow groove, dreamy", 88, "B minor"), ("해변의 라디오", "breezy city pop guitar, soft sax", 102, "D major"), ("통기타 시절", "70s folk rock, strummed guitar, tambourine", 116, "G major"), ("토요일 밤", "funk guitar, slap bass, brass section", 114, "E minor")]),
("재미·코믹", "funny quirky comedic background, silly, light, bouncy, cartoonish", [
 ("엉뚱한 상상", "tuba, pizzicato strings, woodblock", 112, "C major"), ("몰래몰래", "sneaky bassoon, plucks, triangle", 98, "D minor"), ("우당탕", "fast ragtime piano, slide whistle feel", 150, "F major"), ("눈치 게임", "finger snaps, upright bass, muted trumpet", 108, "G minor"), ("아이고", "slow comedic trombone, sad funny piano", 80, "E flat major"),
 ("장난감 병정", "toy piano, snare march, piccolo", 116, "C major"), ("두근두근", "bouncy synth, claps, cute melody", 126, "A major"), ("동네 대회", "circus organ, polka rhythm", 132, "G major"), ("허둥지둥", "xylophone run, staccato strings", 144, "A minor"), ("고양이 마음대로", "jazzy clarinet, lazy swing, brushes", 100, "B flat major")]),
]
def songs():
    from genres import GENRES
    from bright import BRIGHT
    from drive import DRIVE
    out = []
    def add(kind, group, name, base, ins, bpm, key, sec=0):
        n = len(out) + 1
        w = key.split()  # 작곡 AI 가 아는 조 이름으로 (E flat major → Eb major). 5음계·선법은 설명글로
        note = w.pop(0) + ({"flat": "b", "sharp": "#"}[w.pop(0)] if w[0] in ("flat", "sharp") else "")
        mode = {"dorian": "minor", "phrygian": "minor"}.get(w[0], w[0])
        if len(w) > 1 or w[0] != mode: ins += ", " + " ".join(w) + " scale"
        key = f"{note} {mode}"
        out.append(dict(id=f"ai-{n:03d}", kind=kind, mood=group, name=name, caption=f"Instrumental, {base}. {ins}. no vocals", bpm=int(bpm), key=key, seed=20261226 + n, sec=sec, beat="3" if "waltz" in f"{base} {ins}" else "4"))
    for mood, base, items in MOODS:
        for name, ins, bpm, key in items: add("분위기", mood, name, base, ins, bpm, key)
    for g, base, rows in GENRES:
        for r in rows.strip().split("\n"):
            name, ins, bpm, key = [x.strip() for x in r.split("|")]
            add("장르", g, name, base, ins, bpm, key, 20 if g.startswith("짧은") else 0)
    for g, base, rows in BRIGHT:  # ai-401 부터
        for r in rows.strip().split("\n"):
            name, ins, bpm, key = [x.strip() for x in r.split("|")]
            add("경쾌 희망", g, name, base, ins, bpm, key)
    for g, base, rows in DRIVE:  # ai-601 부터
        for r in rows.strip().split("\n"):
            name, ins, bpm, key = [x.strip() for x in r.split("|")]
            add("긴장 진취", g, name, base, ins, bpm, key)
    return out

# 만들 400곡 — 돌려주는 순서가 만드는 순서: 긴장·진취 60 + 뉴스 긴박 10 → 경쾌·희망(빠른 곡부터 묶음마다 한 곡씩) → 옛 목록의 밝고 빠른 곡 → 나머지 조금
DARK = {"뉴스 긴박", "미스터리·긴장", "슬픔·감동", "앰비언트", "발라드", "하이브리드·실험"}
def picks(total=400):
    a = songs()
    def turn(xs):  # 묶음마다 빠른 곡부터, 묶음을 돌아가며 한 곡씩
        g = {}
        for s in sorted(xs, key=lambda s: -s["bpm"]): g.setdefault(s["mood"], []).append(s)
        return [q[i] for i in range(max(map(len, g.values()))) for q in g.values() if i < len(q)]
    drive = turn([s for s in a if s["kind"] == "긴장 진취" or s["mood"] == "뉴스 긴박"]); new = turn([s for s in a if s["kind"] == "경쾌 희망"])
    old = [s for s in a if s["kind"] in ("분위기", "장르") and s["mood"] != "뉴스 긴박"]
    ok = turn([s for s in old if s["mood"] not in DARK and s["key"].endswith("major") and (s["bpm"] >= 104 or s["sec"])])
    for s in ok: s["caption"] = s["caption"].replace(". no vocals", ". cheerful, uplifting, hopeful mood. no vocals")
    got = {s["id"] for s in ok}; rest = turn([s for s in old if s["id"] not in got and s["mood"] not in ("슬픔·감동", "앰비언트", "발라드")])
    return (drive + new + ok + rest)[:total]
