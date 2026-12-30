#!/usr/bin/env python3
"""Turn Hebrew phrases into natural-sounding MP3 clips for an app.

  python make_voice.py audition     the same sentence in every voice -> auditions/index.html
  python make_voice.py build        phrases.json -> voice/*.mp3, voice/manifest.json, voice/review.html
  python make_voice.py build --retake KEY [KEY ...]     a new take of clips you did not like

Uses BlueTTS (MIT licence), https://github.com/maxmelichov/BlueTTS. Runs on your computer; no API key.
"""
import argparse, hashlib, html, json, re, subprocess, sys, tempfile
from pathlib import Path

VOICES = ["maya", "noa", "lily", "tamar", "shira", "yael", "emma", "sara",
          "adam", "daniel", "david", "jonathan", "ethan", "michael", "ariel"]
SAMPLE = "שלום! איזה כיף שבאת. היום נלמד מילה חדשה, ואחר כך נשחק ביחד. מוכנים?"
MODEL_REPO, MODEL_VERSION = "notmax123/BlueV3-onnx", "BlueV3-3.0.1"


def model_dir(path):
    path = Path(path)
    if not (path / "onnx").is_dir():
        from huggingface_hub import snapshot_download
        print("Downloading the voice model (first time only)...")
        snapshot_download(MODEL_REPO, allow_patterns=["onnx/*", "voices/*", "frontend/*"], local_dir=str(path))
    return path


def engine(model, voice):
    from blue_onnx import BlueTTS
    return BlueTTS(onnx_dir=str(model / "onnx"), style_json=str(model / "voices" / f"{voice}.json"))


def save_mp3(samples, rate, out):
    """Even loudness, no dead air at the ends, small mono MP3."""
    import soundfile as sf
    trim = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05"
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "a.wav"
        sf.write(wav, samples, rate)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af",
                        f"{trim},areverse,{trim},areverse,loudnorm=I=-17:TP=-1.5,apad=pad_dur=0.1",
                        "-ac", "1", "-ar", "44100", "-b:a", "96k", str(out)], check=True)


def page(title, rows, out):
    body = "".join(f"<section><h2>{html.escape(k)}</h2><p>{html.escape(t)}</p>"
                   f"<audio controls preload=none src='{html.escape(f)}'></audio></section>" for k, t, f in rows)
    out.write_text(f"<!doctype html><html lang=he dir=rtl><meta charset=utf-8>"
                   f"<meta name=viewport content='width=device-width'><title>{title}</title><style>"
                   "body{font:18px system-ui;max-width:40rem;margin:2rem auto;padding:0 1rem}"
                   "h2{font-size:1rem;margin:1.5rem 0 0}p{margin:.3rem 0}audio{width:100%}</style>"
                   f"<h1>{title}</h1>{body}</html>", encoding="utf-8")


def load(path):
    cfg = json.loads(Path(path).read_text(encoding="utf-8"))
    items = {}
    for key, value in cfg["phrases"].items():
        if not re.fullmatch(r"[A-Za-z0-9_-]+", key):
            sys.exit(f"Phrase key {key!r}: use only English letters, digits, _ and -")
        value = {"text": value} if isinstance(value, str) else value
        items[key] = {"text": value["text"], "say": value.get("say", value["text"]),
                      "voice": value.get("voice", cfg.get("voice", "noa")),
                      "speed": value.get("speed", cfg.get("speed", 1.0))}
        if items[key]["voice"] not in VOICES:
            sys.exit(f"{key}: unknown voice {items[key]['voice']!r}. Choose from: {', '.join(VOICES)}")
    return items


def audition(args):
    out = Path("auditions"); out.mkdir(exist_ok=True)
    model, rows = model_dir(args.model), []
    for voice in VOICES:
        samples, rate = engine(model, voice).synthesize(args.text, lang="he", seed=1)
        save_mp3(samples, rate, out / f"{voice}.mp3")
        rows.append((voice, args.text, f"{voice}.mp3")); print("made", voice)
    page("Voices", rows, out / "index.html")
    print("Open auditions/index.html and pick a voice")


def build(args):
    items, out = load(args.phrases), Path(args.out)
    unknown = set(args.retake) - set(items)
    if unknown:
        sys.exit(f"No such phrase: {', '.join(sorted(unknown))}")
    out.mkdir(parents=True, exist_ok=True)
    mf = out / "manifest.json"
    old = json.loads(mf.read_text(encoding="utf-8")) if mf.exists() else {}
    engines, new, made = {}, {}, 0
    for key, it in items.items():
        take = old.get(key, {}).get("take", 1) + (key in args.retake)
        digest = hashlib.sha256(json.dumps([MODEL_VERSION, it["say"], it["voice"], it["speed"], take],
                                           ensure_ascii=False).encode()).hexdigest()[:8]
        name = f"{key}.{digest}.mp3"
        if not (out / name).exists():
            if it["voice"] not in engines:
                engines[it["voice"]] = engine(model_dir(args.model), it["voice"])
            samples, rate = engines[it["voice"]].synthesize(it["say"], lang="he", speed=it["speed"], seed=take)
            save_mp3(samples, rate, out / name); made += 1; print("made", key)
        new[key] = {"file": name, "text": it["text"], "say": it["say"], "take": take}
    mf.write_text(json.dumps(new, ensure_ascii=False, indent=1), encoding="utf-8")
    keep = {v["file"] for v in new.values()}
    for v in old.values():                      # only removes clips this script made earlier
        if v["file"] not in keep:
            (out / v["file"]).unlink(missing_ok=True)
    page("Review", [(k, v["say"], v["file"]) for k, v in new.items()], out / "review.html")
    print(f"{made} new, {len(new) - made} unchanged. Listen in {out / 'review.html'}")


p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("--model", default="bluev3_onnx")
s = p.add_subparsers(dest="cmd", required=True)
a = s.add_parser("audition"); a.add_argument("--text", default=SAMPLE); a.set_defaults(run=audition)
b = s.add_parser("build"); b.add_argument("--phrases", default="phrases.json"); b.add_argument("--out", default="voice")
b.add_argument("--retake", nargs="+", default=[]); b.set_defaults(run=build)
if __name__ == "__main__":
    args = p.parse_args(); args.run(args)
