# 배경음악 만들기 — ACE-Step 1.5(MIT) 를 이 컴퓨터에서 돌린다. 이용: cd C:/Users/user/ace-step/app && ../uvenv/Scripts/uv run --no-sync python <이 파일> [번호…|all]
#  저장: DEST(기본 바탕화면\음악 400곡)\분류\번호 이름.mp3 — 이미 있는 곡은 건너뛰므로 멈췄다 다시 돌려도 된다
import os, sys, time, subprocess, warnings
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.getcwd()]
from songs import songs, picks
RAW = "C:/Users/user/ace-step/raw"; os.makedirs(RAW, exist_ok=True)
SEC = float(os.environ.get("SEC", "120")); DEST = os.environ.get("DEST", "C:/Users/user/Desktop/음악 400곡"); LM = os.environ.get("LM", "")
want = set(sys.argv[1:])
def out(s): return os.path.join(DEST, s["kind"] + " - " + s["mood"].replace("·", " "), f'{s["id"][3:]} {s["name"].replace("?", "")}.mp3')
jobs = [s for s in (picks() if "all" in want else songs()) if ("all" in want or s["id"] in want) and (os.environ.get("FORCE") or not os.path.exists(out(s)))]
# 순서는 picks() 가 정한다
if not jobs: print("만들 것 없음"); sys.exit()
from acestep.handler import AceStepHandler
from acestep.llm_inference import LLMHandler
from acestep.inference import GenerationParams, GenerationConfig, generate_music
root = os.getcwd(); dit = AceStepHandler(); lm = LLMHandler()
print(dit.initialize_service(project_root=root, config_path="acestep-v15-turbo", device="cuda", offload_to_cpu=True, offload_dit_to_cpu=os.environ.get("DIT_CPU") == "1")[0][:300], flush=True)
if LM: print(lm.initialize(checkpoint_dir=os.path.join(root, "checkpoints"), lm_model_path=LM, backend="pt", device="cuda", offload_to_cpu=True)[0][:300], flush=True)
for s in jobs:
    t0 = time.time(); sec = s["sec"] or SEC; f = out(s); os.makedirs(os.path.dirname(f), exist_ok=True)
    try:
        p = GenerationParams(caption=s["caption"][:510], lyrics="[Instrumental]", instrumental=True, bpm=s["bpm"], keyscale=s["key"], timesignature=s["beat"], duration=sec, inference_steps=8, shift=3.0, seed=s["seed"], thinking=bool(LM), use_cot_metas=bool(LM), use_cot_caption=bool(LM), use_cot_language=False)
        r = generate_music(dit, lm, p, GenerationConfig(batch_size=1, use_random_seed=False, seeds=[s["seed"]], audio_format="wav"), save_dir=RAW)
        if not r.success: raise RuntimeError(r.error)
        w = r.audios[0]["path"]
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-af", f"loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st={sec - 3}:d=3", "-ar", "44100", "-b:a", "192k", "-metadata", f"title={s['name']}", "-metadata", f"genre={s['mood']}", f + ".part.mp3"], check=True)
        os.replace(f + ".part.mp3", f); os.remove(w); print("완료", s["id"], s["mood"], s["name"], round(time.time() - t0), "초 걸림", flush=True)
    except Exception as e: print("실패", s["id"], str(e)[:300], flush=True)
