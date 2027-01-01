"""Audio-first voiceover + studio SFX builder for the Eigenvectors Short (pure 1.00x pace).

Matches the published @OzzyTutorials Shorts speaking cadence (~123-126 WPM, natural pauses,
zero time compression) using the Ozzy Tutorials ElevenLabs cloned voice defaults.

All intermediate clips, timing manifest, master WAV, and final MP4s stay inside
.local-only/manim-media/.

Usage:
  # 1. Synthesize 1.00x clips & write timing_manifest.json (drives Manim timing)
  D:\\Anaconda3\\envs\\manim_env\\python.exe shorts/build_eigenvectors_audio.py --phase tts

  # 2. Render Manim scene (reads timing_manifest.json)
  # 3. Synthesize manifest-synced SFX, mix & mux final MP4s
  D:\\Anaconda3\\envs\\manim_env\\python.exe shorts/build_eigenvectors_audio.py --phase mix
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request
import wave
from pathlib import Path

import numpy as np
from scipy import ndimage, signal

# ---------------------------------------------------------------------------
# Paths & constants
# ---------------------------------------------------------------------------
ROOT_DIR = Path(__file__).resolve().parents[1]
MEDIA_DIR = ROOT_DIR / ".local-only" / "manim-media"
AUDIO_DIR = MEDIA_DIR / "audio" / "eigenvectors_short"
MANIFEST_PATH = AUDIO_DIR / "timing_manifest.json"
CACHE_PATH = AUDIO_DIR / "vo_cache.json"
MASTER_WAV = AUDIO_DIR / "master_eigenvectors.wav"

PROD_VIDEO = MEDIA_DIR / "videos" / "eigenvectors_short" / "1920p60" / "EigenvectorsShort.mp4"
PREV_VIDEO = MEDIA_DIR / "videos" / "eigenvectors_short" / "960p15" / "EigenvectorsShort.mp4"
PROD_FINAL = PROD_VIDEO.with_name("EigenvectorsShort_final.mp4")
PREV_FINAL = PREV_VIDEO.with_name("EigenvectorsShort_final.mp4")

ELEVENLABS_API_BASE = "https://api.elevenlabs.io/v1"
DEFAULT_VOICE_ID = "lC0wX1GPfBBce3qxajoJ"  # Ozzy Tutorials (professional cloned voice)
DEFAULT_MODEL_ID = "eleven_multilingual_v2"
SAMPLE_RATE = 48000

# Exact saved ElevenLabs defaults for Ozzy Tutorials (no artificial speedup)
VOICE_SETTINGS = {
    "stability": 0.50,
    "similarity_boost": 0.75,
    "style": 0.0,
    "use_speaker_boost": True,
    "speed": 1.0,
}

# (key, voice_lead_in_s, pause_after_s, spoken_text)
BEATS: list[tuple[str, float, float, str]] = [
    (
        "b1_hook",
        0.15,
        0.55,
        "Multiply almost any vector by a matrix, and it gets knocked off its line — stretched and rotated.",
    ),
    (
        "b1_tease",
        0.10,
        0.50,
        "Almost any vector.",
    ),
    (
        "b2_lock1",
        0.05,
        0.60,
        "Keep sweeping. Right there, at forty-five degrees, the output locks straight onto the input line, stretched by three.",
    ),
    (
        "b2_lock2",
        0.05,
        0.60,
        "Sweep to one-thirty-five, and it locks a second time — scaled by one, length completely unchanged.",
    ),
    (
        "b2_def",
        0.10,
        0.65,
        "Those unbendable directions are eigenvectors, and their stretch factors are eigenvalues: A times v equals lambda times v.",
    ),
    (
        "b3_split",
        0.10,
        0.60,
        "Now apply the matrix over and over. Split any starting vector along those two hidden axes.",
    ),
    (
        "b3_powers",
        0.10,
        0.70,
        "Along lambda equals one, nothing grows. Along lambda equals three, it explodes — three, nine, twenty-seven, eighty-one — pulling every trajectory onto the dominant eigenvector.",
    ),
    (
        "b4_markov_intro",
        0.10,
        0.55,
        "Swap in a Markov transition matrix, with eigenvalues one and one-half.",
    ),
    (
        "b4_markov_steps",
        0.10,
        0.60,
        "Start anywhere — all state A, or all state B — and the error halves each step, pulling every path onto sixty-forty.",
    ),
    (
        "b4_pagerank",
        0.10,
        0.70,
        "That single lambda-equals-one eigenvector is steady state — and the core idea behind how Google PageRank ranked the web.",
    ),
    (
        "b5_twist",
        0.10,
        0.85,
        "Quick check: what happens if a matrix rotates every vector ninety degrees? Drop your answer below — and subscribe for more hidden math made visual.",
    ),
]


# ---------------------------------------------------------------------------
# ElevenLabs REST API helpers (stdlib urllib)
# ---------------------------------------------------------------------------
def get_elevenlabs_api_key() -> str:
    """Read ELEVENLABS_API_KEY, preferring a fresh Windows User sk_ key over stale process env."""
    proc_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    reg_key = ""
    if sys.platform == "win32":
        try:
            import winreg

            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Environment") as reg:
                val, _ = winreg.QueryValueEx(reg, "ELEVENLABS_API_KEY")
                if isinstance(val, str):
                    reg_key = val.strip()
        except OSError:
            pass
    if proc_key.startswith("sk_"):
        return proc_key
    if reg_key.startswith("sk_"):
        return reg_key
    if proc_key:
        return proc_key
    if reg_key:
        return reg_key
    raise RuntimeError(
        "ELEVENLABS_API_KEY is not set. Set it in PowerShell with: "
        'setx ELEVENLABS_API_KEY "<your_sk_key>"'
    )


def _explain_elevenlabs_error(err: urllib.error.HTTPError, context: str) -> RuntimeError:
    body = ""
    try:
        body = err.read().decode("utf-8", errors="replace").strip()
    except Exception:
        pass
    detail = f": {body[:260]}" if body else ""
    return RuntimeError(f"ElevenLabs HTTP {err.code} ({context}){detail}")


def decode_to_mono_f32(audio_path: Path) -> np.ndarray:
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(audio_path),
        "-f",
        "f32le",
        "-ac",
        "1",
        "-ar",
        str(SAMPLE_RATE),
        "-",
    ]
    res = subprocess.run(cmd, capture_output=True, check=True)
    return np.frombuffer(res.stdout, dtype=np.float32).copy()


def trim_silence(samples: np.ndarray, thresh: float = 0.004) -> np.ndarray:
    active = np.where(np.abs(samples) > thresh)[0]
    if active.size == 0:
        return samples
    pad = int(0.030 * SAMPLE_RATE)
    start = max(0, int(active[0]) - pad)
    end = min(len(samples), int(active[-1]) + pad)
    out = samples[start:end].copy()
    fade_n = min(int(0.015 * SAMPLE_RATE), len(out) // 4)
    if fade_n > 0:
        ramp = 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, fade_n, dtype=np.float32)))
        out[:fade_n] *= ramp
        out[-fade_n:] *= ramp[::-1]
    return out


def synthesize_tts_and_manifest(voice_id: str, model_id: str) -> dict:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    cache: dict[str, str] = {}
    if CACHE_PATH.exists():
        try:
            cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        except Exception:
            cache = {}

    api_key: str | None = None
    url = f"{ELEVENLABS_API_BASE}/text-to-speech/{voice_id}?output_format=mp3_44100_128"
    settings_sig = json.dumps(VOICE_SETTINGS, sort_keys=True)

    beats_out: dict[str, dict] = {}
    cursor_s = 0.0
    total_words = 0

    print(f"Synthesizing {len(BEATS)} beats at pure 1.00x pace (voice={voice_id}, model={model_id})...")
    print("\nBeat             | Start  | Voice  | V.End  | Slot   | Words | Text")
    print("-" * 102)

    for key, lead_in_s, pause_after_s, text in BEATS:
        mp3_path = AUDIO_DIR / f"{key}.mp3"
        sig = f"{voice_id}|{model_id}|{settings_sig}|{text}"
        if not (mp3_path.exists() and mp3_path.stat().st_size > 0 and cache.get(key) == sig):
            if api_key is None:
                api_key = get_elevenlabs_api_key()
            payload = json.dumps(
                {
                    "text": text,
                    "model_id": model_id,
                    "voice_settings": VOICE_SETTINGS,
                }
            ).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=payload,
                method="POST",
                headers={
                    "xi-api-key": api_key,
                    "Content-Type": "application/json",
                    "Accept": "audio/mpeg",
                },
            )
            try:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    audio_bytes = resp.read()
            except urllib.error.HTTPError as err:
                raise _explain_elevenlabs_error(err, f"POST /v1/text-to-speech [{key}]") from err
            if not audio_bytes:
                raise RuntimeError(f"Empty audio returned for beat '{key}'")
            mp3_path.write_bytes(audio_bytes)
            cache[key] = sig
            CACHE_PATH.write_text(json.dumps(cache, indent=2), encoding="utf-8")

        clip = trim_silence(decode_to_mono_f32(mp3_path))
        voice_dur_s = len(clip) / SAMPLE_RATE
        slot_dur_s = round(lead_in_s + voice_dur_s + pause_after_s, 3)
        start_s = round(cursor_s, 3)
        voice_start_s = round(start_s + lead_in_s, 3)
        voice_end_s = round(voice_start_s + voice_dur_s, 3)
        end_s = round(start_s + slot_dur_s, 3)
        cursor_s = end_s

        words = len([w for w in text.replace("—", " ").split() if w.strip()])
        total_words += words
        beats_out[key] = {
            "start_s": start_s,
            "voice_start_s": voice_start_s,
            "voice_dur_s": round(voice_dur_s, 3),
            "voice_end_s": voice_end_s,
            "lead_in_s": lead_in_s,
            "pause_after_s": pause_after_s,
            "slot_dur_s": slot_dur_s,
            "end_s": end_s,
            "words": words,
            "mp3": mp3_path.name,
            "text": text,
        }
        print(
            f"{key:16s} | {start_s:6.2f} | {voice_start_s:6.2f} | {voice_end_s:6.2f} "
            f"| {slot_dur_s:6.2f} | {words:5d} | {text[:42]}"
        )

    total_duration_s = round(cursor_s, 3)
    wpm = total_words / (total_duration_s / 60.0) if total_duration_s > 0 else 0.0

    # Visual + SFX cue timestamps strictly derived from exact 1.00x beat boundaries
    b2l1 = beats_out["b2_lock1"]
    b2l2 = beats_out["b2_lock2"]
    b2def = beats_out["b2_def"]
    b3s = beats_out["b3_split"]
    b3p = beats_out["b3_powers"]
    b4i = beats_out["b4_markov_intro"]
    b4st = beats_out["b4_markov_steps"]
    b4pr = beats_out["b4_pagerank"]
    b5 = beats_out["b5_twist"]

    snap1_s = round(b2l1["start_s"] + 0.90, 3)
    snap2_s = round(b2l2["start_s"] + 1.20, 3)

    # 4 power steps start ~2.6s into b3_powers (after "Along lambda equals one, nothing grows.")
    p_start = b3p["start_s"] + min(2.60, b3p["slot_dur_s"] * 0.24)
    p_end = b3p["end_s"] - 1.55
    power_steps_s = [round(float(x), 3) for x in np.linspace(p_start, p_end, 4)]

    # 6 Markov convergence ticks evenly spread across b4_markov_steps
    mk_start = b4st["start_s"] + 0.45
    mk_end = b4st["end_s"] - 0.70
    markov_ticks_s = [round(float(x), 3) for x in np.linspace(mk_start, mk_end, 6)]

    manifest = {
        "voice_id": voice_id,
        "model_id": model_id,
        "voice_settings": VOICE_SETTINGS,
        "sample_rate": SAMPLE_RATE,
        "total_words": total_words,
        "total_duration_s": total_duration_s,
        "effective_wpm": round(wpm, 1),
        "beats": beats_out,
        "sfx_cues": {
            "cold_open_s": 0.02,
            "lock1_s": snap1_s,
            "lock2_s": snap2_s,
            "eq_shimmer_s": b2def["start_s"],
            "proj_ticks_s": [round(b3s["start_s"] + 0.95, 3), round(b3s["start_s"] + 1.45, 3)],
            "power_steps_s": power_steps_s,
            "power_lock_s": round(b3p["end_s"] - 1.05, 3),
            "markov_morph_s": b4i["start_s"],
            "markov_dots_s": round(b4i["start_s"] + 1.75, 3),
            "markov_ticks_s": markov_ticks_s,
            "pagerank_chord_s": b4pr["start_s"],
            "twist_cut_s": b5["start_s"],
        },
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"\nTotal words: {total_words} | Duration: {total_duration_s:.2f}s | Effective WPM: {wpm:.1f} (1.00x pure)")
    print(f"Timing manifest written: {MANIFEST_PATH}")
    return manifest


# ---------------------------------------------------------------------------
# Procedural 48 kHz stereo SFX & ducked ambient bed
# ---------------------------------------------------------------------------
def pan_gains(pan: float) -> tuple[float, float]:
    p = float(np.clip(pan, -1.0, 1.0))
    angle = (p + 1.0) * (np.pi / 4.0)
    return float(np.cos(angle)), float(np.sin(angle))


def add_stereo(bus: np.ndarray, start_s: float, mono_sig: np.ndarray, gain: float = 1.0, pan: float = 0.0) -> None:
    idx = int(round(start_s * SAMPLE_RATE))
    if idx >= bus.shape[0]:
        return
    end = min(bus.shape[0], idx + len(mono_sig))
    n = end - idx
    if n <= 0:
        return
    gl, gr = pan_gains(pan)
    sig = (mono_sig[:n] * gain).astype(np.float32)
    bus[idx:end, 0] += sig * gl
    bus[idx:end, 1] += sig * gr


def synth_bell_chord(freqs: list[float], dur_s: float, decay_s: float, brightness: float = 0.16) -> np.ndarray:
    t = np.arange(int(dur_s * SAMPLE_RATE), dtype=np.float32) / SAMPLE_RATE
    out = np.zeros_like(t)
    attack = np.minimum(1.0, t / 0.008)
    env = attack * np.exp(-t / decay_s)
    for f in freqs:
        out += np.sin(2.0 * np.pi * f * t)
        out += brightness * np.sin(2.0 * np.pi * 2.0 * f * t) * np.exp(-t / (decay_s * 0.45))
    out /= max(1.0, len(freqs) * (1.0 + brightness))
    fade_out = min(int(0.03 * SAMPLE_RATE), len(out) // 4)
    if fade_out > 0:
        out[-fade_out:] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)
    return (out * env).astype(np.float32)


def synth_mag_click() -> np.ndarray:
    t = np.arange(int(0.018 * SAMPLE_RATE), dtype=np.float32) / SAMPLE_RATE
    env = np.exp(-t / 0.0032)
    click = np.sin(2.0 * np.pi * 1950.0 * t) * 0.55 + np.sin(2.0 * np.pi * 340.0 * t) * 0.45
    return (click * env).astype(np.float32)


def synth_sweep(f0: float, f1: float, dur_s: float) -> np.ndarray:
    t = np.arange(int(dur_s * SAMPLE_RATE), dtype=np.float32) / SAMPLE_RATE
    phase = 2.0 * np.pi * f0 * ((f1 / f0) ** (t / dur_s) - 1.0) * (dur_s / np.log(f1 / f0))
    env = np.maximum(0.0, np.sin(np.pi * t / dur_s)) ** 0.85
    return (np.sin(phase) * env).astype(np.float32)


def synth_tick(freq: float, dur_s: float = 0.095, decay_s: float = 0.022) -> np.ndarray:
    t = np.arange(int(dur_s * SAMPLE_RATE), dtype=np.float32) / SAMPLE_RATE
    attack = np.minimum(1.0, t / 0.0025)
    env = attack * np.exp(-t / decay_s)
    sig = np.sin(2.0 * np.pi * freq * t) + 0.25 * np.sin(2.0 * np.pi * 2.0 * freq * t) * np.exp(-t / 0.012)
    return (sig * env / 1.25).astype(np.float32)


def synth_pulse(freq: float, dur_s: float = 0.24) -> np.ndarray:
    t = np.arange(int(dur_s * SAMPLE_RATE), dtype=np.float32) / SAMPLE_RATE
    attack = np.minimum(1.0, t / 0.012)
    env = attack * np.exp(-t / 0.085)
    sig = 0.72 * np.sin(2.0 * np.pi * freq * t) + 0.28 * np.sin(2.0 * np.pi * 1.5 * freq * t)
    return (sig * env).astype(np.float32)


def synth_whoosh(dur_s: float = 0.56) -> np.ndarray:
    rng = np.random.default_rng(42)
    n = int(dur_s * SAMPLE_RATE)
    noise = rng.standard_normal(n).astype(np.float32)
    sos = signal.butter(4, [380.0, 2400.0], btype="bandpass", fs=SAMPLE_RATE, output="sos")
    filtered = signal.sosfilt(sos, noise).astype(np.float32)
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    env = np.maximum(0.0, np.sin(np.pi * t)) ** 1.4
    filtered /= max(1e-6, float(np.max(np.abs(filtered))))
    return (filtered * env).astype(np.float32)


def build_ambient_pad(total_samples: int) -> np.ndarray:
    t = np.arange(total_samples, dtype=np.float32) / SAMPLE_RATE
    lfo = 0.5 + 0.5 * np.sin(2.0 * np.pi * 0.07 * t)
    d2 = np.sin(2.0 * np.pi * 73.42 * t)
    a2 = np.sin(2.0 * np.pi * 110.0 * t)
    d3 = 0.25 * np.sin(2.0 * np.pi * 146.83 * t) * lfo
    left = 0.55 * d2 + 0.35 * a2 + d3
    right = 0.55 * d2 + 0.35 * np.sin(2.0 * np.pi * 110.16 * t) + 0.25 * np.sin(2.0 * np.pi * 146.83 * t) * (1.0 - lfo)
    pad = np.stack([left, right], axis=1).astype(np.float32)
    sos = signal.butter(3, 260.0, btype="lowpass", fs=SAMPLE_RATE, output="sos")
    pad[:, 0] = signal.sosfilt(sos, pad[:, 0])
    pad[:, 1] = signal.sosfilt(sos, pad[:, 1])
    pad /= max(1e-6, float(np.max(np.abs(pad))))
    fade_n = int(0.045 * SAMPLE_RATE)
    ramp = np.linspace(0.0, 1.0, fade_n, dtype=np.float32)[:, None]
    pad[:fade_n] *= ramp
    pad[-fade_n:] *= ramp[::-1]
    return pad * 0.036


def build_sfx_bus(total_samples: int, cues: dict) -> np.ndarray:
    sfx = np.zeros((total_samples, 2), dtype=np.float32)

    add_stereo(sfx, cues["cold_open_s"], synth_sweep(80.0, 175.0, 0.55), gain=0.14, pan=0.0)

    click = synth_mag_click()
    l1 = cues["lock1_s"]
    add_stereo(sfx, l1, click, gain=0.20, pan=0.0)
    add_stereo(sfx, l1, synth_bell_chord([587.33, 880.0, 1479.98], 0.95, 0.34, 0.14), gain=0.19, pan=-0.10)
    add_stereo(sfx, l1, synth_bell_chord([587.33, 1174.66], 0.95, 0.32, 0.10), gain=0.11, pan=0.18)

    l2 = cues["lock2_s"]
    add_stereo(sfx, l2, click, gain=0.18, pan=0.0)
    add_stereo(sfx, l2, synth_bell_chord([440.0, 659.25, 1108.73], 0.85, 0.30, 0.14), gain=0.18, pan=0.10)
    add_stereo(sfx, l2, synth_bell_chord([440.0, 880.0], 0.85, 0.28, 0.10), gain=0.11, pan=-0.18)

    add_stereo(sfx, cues["eq_shimmer_s"], synth_bell_chord([587.33, 739.99, 880.0], 0.72, 0.26, 0.08), gain=0.12, pan=0.0)

    p1, p2 = cues["proj_ticks_s"]
    add_stereo(sfx, p1, synth_tick(740.0), gain=0.12, pan=-0.28)
    add_stereo(sfx, p2, synth_tick(880.0), gain=0.12, pan=0.28)

    for (ts, freq, pan) in zip(
        cues["power_steps_s"],
        [293.66, 369.99, 440.00, 587.33],
        [-0.22, -0.08, 0.08, 0.20],
    ):
        add_stereo(sfx, ts, synth_pulse(freq, 0.24), gain=0.13, pan=pan)
    add_stereo(sfx, cues["power_lock_s"], synth_bell_chord([587.33, 880.0, 1174.66], 0.80, 0.26, 0.12), gain=0.14, pan=0.0)

    add_stereo(sfx, max(0.0, cues["markov_morph_s"] - 0.02), synth_whoosh(0.56), gain=0.12, pan=0.0)
    ds = cues["markov_dots_s"]
    add_stereo(sfx, ds, synth_tick(523.25, 0.12, 0.032), gain=0.11, pan=-0.55)
    add_stereo(sfx, ds + 0.12, synth_tick(659.25, 0.12, 0.032), gain=0.11, pan=0.0)
    add_stereo(sfx, ds + 0.24, synth_tick(783.99, 0.12, 0.032), gain=0.11, pan=0.55)

    for k, ts in enumerate(cues["markov_ticks_s"], start=1):
        spread = 0.65 * (0.5 ** (k - 1))
        freq = 587.33 + 22.0 * (k - 1)
        tick = synth_tick(freq, 0.11, 0.028)
        add_stereo(sfx, ts, tick, gain=0.085, pan=-spread)
        add_stereo(sfx, ts, tick, gain=0.085, pan=spread)

    add_stereo(
        sfx,
        cues["pagerank_chord_s"],
        synth_bell_chord([146.83, 220.0, 369.99, 440.0, 659.25], 1.85, 0.68, 0.10),
        gain=0.21,
        pan=0.0,
    )

    tc = cues["twist_cut_s"]
    add_stereo(sfx, tc, synth_sweep(520.0, 155.0, 0.24), gain=0.14, pan=0.0)
    add_stereo(sfx, tc + 0.06, synth_bell_chord([293.66, 392.0, 440.0], 1.35, 0.48, 0.12), gain=0.14, pan=0.0)

    return sfx


def write_wav_stereo_16(path: Path, data: np.ndarray) -> None:
    pcm = np.clip(data * 32767.0, -32768.0, 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())


def get_video_duration(video_path: Path) -> float:
    cmd = ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(video_path)]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return float(json.loads(res.stdout)["format"]["duration"])


def mux_video(video_in: Path, audio_wav: Path, video_out: Path) -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-i",
        str(video_in),
        "-i",
        str(audio_wav),
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "256k",
        "-ar",
        str(SAMPLE_RATE),
        "-shortest",
        "-movflags",
        "+faststart",
        str(video_out),
    ]
    subprocess.run(cmd, check=True)


def mix_and_mux(manifest: dict) -> None:
    target_dur_s = float(manifest["total_duration_s"])
    if PROD_VIDEO.exists():
        vid_dur_s = get_video_duration(PROD_VIDEO)
        print(f"Video duration: {vid_dur_s:.3f}s | Manifest duration: {target_dur_s:.3f}s")
        target_dur_s = max(target_dur_s, vid_dur_s)

    total_samples = int(round(target_dur_s * SAMPLE_RATE))
    vo_mono = np.zeros(total_samples, dtype=np.float32)

    for key, info in manifest["beats"].items():
        mp3_path = AUDIO_DIR / info["mp3"]
        clip = trim_silence(decode_to_mono_f32(mp3_path))
        rms = float(np.sqrt(np.mean(clip * clip) + 1e-12))
        if rms > 1e-5:
            clip = np.clip(clip * (0.145 / rms), -0.95, 0.95)
        idx = int(round(float(info["voice_start_s"]) * SAMPLE_RATE))
        n = min(len(clip), total_samples - idx)
        if n > 0:
            vo_mono[idx : idx + n] += clip[:n]

    vo_peak = float(np.max(np.abs(vo_mono)))
    if vo_peak > 1e-5:
        vo_mono *= 0.82 / vo_peak

    env_win = int(0.20 * SAMPLE_RATE)
    vo_env = ndimage.uniform_filter1d(np.abs(vo_mono), size=env_win)
    vo_active = np.clip(vo_env / 0.06, 0.0, 1.0)
    duck_gain = (1.0 - 0.55 * vo_active)[:, None]

    pad = build_ambient_pad(total_samples) * duck_gain
    sfx = build_sfx_bus(total_samples, manifest["sfx_cues"])
    vo_stereo = np.stack([vo_mono, vo_mono], axis=1)

    mix = vo_stereo + pad + sfx
    assert np.isfinite(mix).all(), "Master mix contains NaN or Inf values!"
    mix = np.tanh(mix * 1.05) / np.tanh(1.05)
    peak = float(np.max(np.abs(mix)))
    if peak > 1e-6:
        mix *= 0.891 / peak

    write_wav_stereo_16(MASTER_WAV, mix)
    print(f"Master WAV written: {MASTER_WAV} (peak={float(np.max(np.abs(mix))):.3f}, dur={target_dur_s:.2f}s)")

    if PROD_VIDEO.exists():
        mux_video(PROD_VIDEO, MASTER_WAV, PROD_FINAL)
        print(f"Muxed production MP4: {PROD_FINAL}")
    if PREV_VIDEO.exists():
        mux_video(PREV_VIDEO, MASTER_WAV, PREV_FINAL)
        print(f"Muxed preview MP4:    {PREV_FINAL}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Build natural 1.00x voiceover + timing manifest + SFX for the Eigenvectors Short."
    )
    parser.add_argument("--phase", choices=("tts", "mix", "all"), default="all")
    parser.add_argument("--voice-id", default=os.environ.get("ELEVENLABS_VOICE_ID", DEFAULT_VOICE_ID))
    parser.add_argument("--model-id", default=os.environ.get("ELEVENLABS_MODEL_ID", DEFAULT_MODEL_ID))
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    if args.phase in ("tts", "all"):
        manifest = synthesize_tts_and_manifest(args.voice_id, args.model_id)
    else:
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    if args.phase in ("mix", "all"):
        mix_and_mux(manifest)


if __name__ == "__main__":
    main()
