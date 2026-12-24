"""소리의 재료: 음 하나, 잡음, 필터, 울림. 모든 함수는 새 배열을 돌려준다."""

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 44100


def timeline(seconds: float) -> np.ndarray:
    return np.arange(int(seconds * RATE)) / RATE


def pitch(midi: float) -> float:
    return 440 * 2 ** ((midi - 69) / 12)


def noise(seconds: float, seed: int) -> np.ndarray:
    return np.random.default_rng(seed).uniform(-1, 1, int(seconds * RATE))


def band(wave: np.ndarray, low: float | None = None, high: float | None = None) -> np.ndarray:
    """low Hz 아래와 high Hz 위를 깎는다."""
    if low and high:
        return sosfilt(butter(2, [low, high], "bandpass", fs=RATE, output="sos"), wave)
    if low:
        return sosfilt(butter(2, low, "highpass", fs=RATE, output="sos"), wave)
    return sosfilt(butter(2, high, "lowpass", fs=RATE, output="sos"), wave)


def fade(wave: np.ndarray, start: float, end: float) -> np.ndarray:
    """처음 start초, 마지막 end초를 부드럽게 여닫는다."""
    t = np.arange(len(wave)) / RATE
    return wave * np.clip(t / max(start, 1e-4), 0, 1) * np.clip((t[-1] - t) / max(end, 1e-4), 0, 1)


def bell(midi: float, seconds: float, bright: float = 1.0) -> np.ndarray:
    """전자 피아노처럼 부드럽게 울리는 음."""
    t, f = timeline(seconds), pitch(midi)
    shimmer = bright * np.exp(-t * 7) * np.sin(2 * np.pi * f * 2 * t)
    body = np.sin(2 * np.pi * f * t + 0.9 * shimmer) + 0.22 * np.exp(-t * 5) * np.sin(2 * np.pi * f * 4 * t)
    return fade(body * np.exp(-t * 2.6), 0.004, 0.05)


def pad(midi: float, seconds: float) -> np.ndarray:
    """길게 깔리는 음. 살짝 어긋난 세 음을 겹쳐 두껍게 만든다."""
    t = timeline(seconds)
    layers = (np.sin(2 * np.pi * pitch(midi + cents / 100) * t * k + k) / k ** 1.8
              for cents in (-7, 0, 6) for k in (1, 2, 3, 4))
    return fade(sum(layers) / 3, 0.9, 1.1)


def sweep(low: float, high: float, seconds: float) -> np.ndarray:
    """low에서 high로 미끄러지는 음."""
    t = timeline(seconds)
    return np.sin(2 * np.pi * np.cumsum(low * (high / low) ** (t / seconds)) / RATE)


def reverb(stereo: np.ndarray, seconds: float) -> np.ndarray:
    t = timeline(seconds)
    rooms = [band(noise(seconds, seed) * np.exp(-t * 6 / seconds), 250, 5200) for seed in (11, 12)]
    return np.stack([fftconvolve(side, room / np.sqrt(np.sum(room ** 2)))[: len(side)]
                     for side, room in zip(stereo, rooms)])


def place(track: np.ndarray, wave: np.ndarray, at: float, gain: float = 1.0, pan: float = 0.0) -> None:
    """track(2×N)의 at초에 wave를 더한다. 길이가 수백만 샘플이라 여기서만 제자리에서 더한다."""
    start = int(round(at * RATE))
    skip, start = max(0, -start), max(0, start)
    piece = wave[skip: skip + track.shape[1] - start]
    angle = (pan + 1) * np.pi / 4
    track[0, start: start + len(piece)] += piece * gain * np.cos(angle) * np.sqrt(2)
    track[1, start: start + len(piece)] += piece * gain * np.sin(angle) * np.sqrt(2)
