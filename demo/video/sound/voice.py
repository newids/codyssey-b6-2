"""나레이션 음성을 만든다. Supertonic 3 모델을 이 컴퓨터에서 실행하고, 만든 음성은 .voice/ 에 두고 다시 쓴다."""

import hashlib
from pathlib import Path

import numpy as np
import soundfile

RATE = 44100
VOICE = "F1"
STEPS = 12
SPEEDS = (1.05, 1.15, 1.25)
SILENCE = 0.01
CACHE = Path(__file__).resolve().parent / ".voice"

_engine = None


def _synthesize(text: str, speed: float) -> np.ndarray:
    global _engine
    if _engine is None:
        from supertonic import TTS

        _engine = TTS(auto_download=True)
    np.random.seed(7)
    wave, _ = _engine.synthesize(text, voice_style=_engine.get_voice_style(voice_name=VOICE), lang="ko",
                                 total_steps=STEPS, speed=speed)
    return np.asarray(wave, dtype=np.float32).reshape(-1)


def _trim(wave: np.ndarray) -> np.ndarray:
    """앞뒤 무음을 잘라 낸다."""
    loud = np.flatnonzero(np.abs(wave) > SILENCE * np.abs(wave).max())
    pad = int(0.03 * RATE)
    return wave[max(0, loud[0] - pad): loud[-1] + pad * 3]


def _cached(text: str, speed: float) -> np.ndarray:
    key = hashlib.sha256(f"{VOICE}|{STEPS}|{speed}|{text}".encode()).hexdigest()[:16]
    path = CACHE / f"{key}.wav"
    if not path.exists():
        CACHE.mkdir(exist_ok=True)
        soundfile.write(path, _trim(_synthesize(text, speed)), RATE)
    return soundfile.read(path, dtype="float32")[0]


def speak(text: str, room: float) -> np.ndarray:
    """text를 읽은 음성. room초 안에 끝나지 않으면 조금 빠르게 읽고, 그래도 넘치면 오류로 알린다."""
    for speed in SPEEDS:
        wave = _cached(text, speed)
        if len(wave) / RATE <= room:
            return wave
    raise ValueError(f"나레이션이 {room:.1f}초 안에 끝나지 않습니다({len(wave) / RATE:.1f}초): {text}")
