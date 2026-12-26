# 주문한 곡 하나씩 만들기 — cd C:/Users/user/ace-step/app && ../uvenv/Scripts/uv run --no-sync python <이 파일> 주문.json 저장폴더
#  주문: [{"name","caption","bpm","key","seed","sec"}]
import os, sys, json, subprocess, time
sys.path[:0] = [os.getcwd()]
from acestep.handler import AceStepHandler
from acestep.llm_inference import LLMHandler
from acestep.inference import GenerationParams, GenerationConfig, generate_music
jobs = json.load(open(sys.argv[1], encoding="utf8")); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
raw = "C:/Users/user/ace-step/raw"; os.makedirs(raw, exist_ok=True)
dit, lm = AceStepHandler(), LLMHandler()
print(dit.initialize_service(project_root=os.getcwd(), config_path="acestep-v15-turbo", device="cuda", offload_to_cpu=True)[0][:300], flush=True)
for s in jobs:
    t = time.time(); sec = float(s["sec"])
    r = generate_music(dit, lm, GenerationParams(caption=s["caption"][:510], lyrics="[Instrumental]", instrumental=True, bpm=s["bpm"], keyscale=s["key"], timesignature="4", duration=sec, inference_steps=8, shift=3.0, seed=s["seed"], thinking=False, use_cot_metas=False, use_cot_caption=False, use_cot_language=False), GenerationConfig(batch_size=1, use_random_seed=False, seeds=[s["seed"]], audio_format="wav"), save_dir=raw)
    if not r.success: print("실패", s["name"], r.error, flush=True); continue
    w = r.audios[0]["path"]
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-af", f"loudnorm=I=-15:TP=-1.5:LRA=11,afade=t=out:st={sec-2}:d=2", "-ar", "44100", "-b:a", "192k", os.path.join(out, s["name"] + ".mp3")], check=True)
    os.remove(w); print("완료", s["name"], round(time.time() - t), "초 걸림", flush=True)
