"""배경 음악, 효과음, 한국어 나레이션을 섞어 soundtrack.m4a 를 만든다.

    node demo/video/render.cjs --cues            # 장면 시각을 바꿨다면 먼저 실행
    uv run --no-project --python 3.12 --with-requirements demo/video/sound/requirements.txt python demo/video/sound/build_sound.py

웹 버전(index.html)과 render.cjs 가 같은 soundtrack.m4a 를 쓴다. ffmpeg 가 필요하다.
"""

import json
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d

from effects import effects_track
from music import music_track
from synth import RATE, place, reverb
from voice import speak

HERE = Path(__file__).resolve().parent
OUTPUT = HERE / "soundtrack.m4a"
LOUDNESS, PEAK = -16, -1.5
VOICE_LEVEL = 0.11  # 말하는 구간의 평균 크기(RMS)
MUSIC_GAIN, MUSIC_DUCK, EFFECTS_DUCK = 0.62, 0.42, 0.62
BREATH = 0.15  # 문장 사이에 비워 둘 시간


def spoken_lines(plan: dict, lines: list) -> list:
    """(시작 시각, 문장, 쓸 수 있는 시간). 장면 0은 제목, 1부터는 0단계다."""
    starts = (0, *plan["chapters"])
    begins = [starts[line["scene"]] + line["at"] for line in lines]
    return [(at, line["text"], after - at - BREATH) for at, line, after in zip(begins, lines, [*begins[1:], plan["duration"]])]


def check_lines(plan: dict, lines: list) -> None:
    """문장이 순서대로 있고 자기 장면 안에서 시작하는지 확인한다."""
    edges = (0, *plan["chapters"], plan["duration"])
    for line in lines:
        if not 0 <= line["at"] < edges[line["scene"] + 1] - edges[line["scene"]]:
            raise ValueError(f"장면 {line['scene']} 밖에서 시작하는 문장입니다: {line['text']}")
    order = [(line["scene"], line["at"]) for line in lines]
    if order != sorted(order):
        raise ValueError("narration.json 의 문장이 시간 순서가 아닙니다")


def level(wave: np.ndarray) -> np.ndarray:
    loud = wave[np.abs(wave) > 0.05 * np.abs(wave).max()]
    return wave * VOICE_LEVEL / np.sqrt(np.mean(loud ** 2))


def voice_track(plan: dict, lines: list, length: int) -> np.ndarray:
    track = np.zeros((2, length))
    for at, text, room in spoken_lines(plan, lines):
        place(track, level(speak(text, room)), at)
    return track


def speaking(voice: np.ndarray) -> np.ndarray:
    """말하는 동안 1, 쉬는 동안 0. 짧은 쉼에는 배경이 출렁이지 않게 넓게 잡고 부드럽게 넘긴다."""
    active = maximum_filter1d((np.abs(voice[0]) > 0.01).astype(np.float32), int(0.5 * RATE))
    return uniform_filter1d(active, int(0.3 * RATE))


def encode(mix: np.ndarray) -> None:
    """크기를 재서 LOUDNESS에 맞춘 뒤 AAC로 저장한다."""
    with tempfile.TemporaryDirectory() as folder:
        raw = Path(folder) / "mix.wav"
        soundfile.write(raw, mix.T, RATE, subtype="FLOAT")
        target = f"loudnorm=I={LOUDNESS}:TP={PEAK}:LRA=11"
        report = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw, "-af", f"{target}:print_format=json", "-f", "null", "-"],
                                capture_output=True, text=True, check=True).stderr
        seen = json.loads(re.findall(r"\{[^{}]*\}", report)[-1])
        measured = ":".join(f"measured_{name}={seen[key]}" for name, key in
                            (("I", "input_i"), ("TP", "input_tp"), ("LRA", "input_lra"), ("thresh", "input_thresh")))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", f"{target}:{measured}:offset={seen['target_offset']}:linear=true",
                        "-ar", str(RATE), "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", OUTPUT], check=True)


def build_mix(plan: dict, lines: list) -> dict:
    length = int(round(plan["duration"] * RATE))
    voice = voice_track(plan, lines, length)
    talk = speaking(voice)
    effects = effects_track(plan["cues"], length)
    return {
        "voice": voice + 0.05 * reverb(voice, 0.7),
        "music": music_track(plan, length) * MUSIC_GAIN * (1 - (1 - MUSIC_DUCK) * talk),
        "effects": (effects + 0.2 * reverb(effects, 1.2)) * (1 - (1 - EFFECTS_DUCK) * talk),
    }


def main() -> None:
    plan = json.loads((HERE / "cues.json").read_text(encoding="utf-8"))
    lines = json.loads((HERE / "narration.json").read_text(encoding="utf-8"))
    check_lines(plan, lines)
    stems = build_mix(plan, lines)
    mix = sum(stems.values())
    ending = np.clip((plan["duration"] - np.arange(mix.shape[1]) / RATE) / 1.2, 0, 1)
    encode(mix * ending)
    levels = ", ".join(f"{name} {20 * np.log10(np.sqrt(np.mean(stem ** 2))):.1f} dB" for name, stem in stems.items())
    print(f"{OUTPUT}: {OUTPUT.stat().st_size / 1e6:.1f} MB ({levels})")


if __name__ == "__main__":
    main()
