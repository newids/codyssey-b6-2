"""효과음. 장면이 남긴 cue 이름마다 함수 하나가 있다. 음은 배경 음악과 같은 라장조 5음에서 고른다."""

import numpy as np

from synth import RATE, band, bell, fade, noise, place, sweep, timeline

SCALE = (74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98)  # D E F# A B
KEYS_PER_SECOND = 13


def _note(step: int) -> int:
    return SCALE[min(step, len(SCALE) - 1)]


def _click(seed: int) -> np.ndarray:
    t = timeline(0.05)
    tone = 0.5 * np.sin(2 * np.pi * (190 + 25 * (seed % 5)) * t) * np.exp(-t * 90)
    return band(noise(0.05, seed) * np.exp(-t * 190), 1400, 7000) + tone


def typing(cue: dict) -> np.ndarray:
    count = max(2, round(cue["duration"] * KEYS_PER_SECOND))
    rng = np.random.default_rng(int(cue["at"] * 1000))
    track = np.zeros((2, int((cue["duration"] + 0.1) * RATE)))
    for index in range(count):
        at = cue["duration"] * (index + rng.uniform(-0.2, 0.2)) / count
        place(track, _click(int(rng.integers(1, 9999))), max(0, at), rng.uniform(0.55, 1))
    return track[0]


def key(cue: dict) -> np.ndarray:
    t = timeline(0.14)
    return 1.3 * np.pad(_click(3), (0, len(t) - int(0.05 * RATE))) + 0.7 * np.sin(2 * np.pi * 120 * t) * np.exp(-t * 45)


def pop(cue: dict) -> np.ndarray:
    return bell(_note(cue["step"]), 0.4, 0.4) * np.exp(-timeline(0.4) * 9)


def tick(cue: dict) -> np.ndarray:
    return bell(_note(cue["step"] + 5), 0.09, 0.2) * np.exp(-timeline(0.09) * 40)


def link(cue: dict) -> np.ndarray:
    t = timeline(0.3)
    glide = sweep(420 + 70 * cue["step"], 700 + 110 * cue["step"], 0.3)
    return fade(glide * np.sin(np.pi * t / 0.3) ** 2, 0.01, 0.05)


def _air(seconds: float, peak: float, seed: int) -> np.ndarray:
    """peak(0~1) 지점에서 가장 커지고 높아지는 바람 소리."""
    t = timeline(seconds) / seconds
    shape = np.where(t < peak, (t / peak) ** 2, ((1 - t) / (1 - peak)) ** 2)
    raw = noise(seconds, seed)
    return shape * ((1 - shape) * band(raw, 200, 900) * 1.6 + shape * band(raw, 500, 3200))


def whoosh(cue: dict) -> np.ndarray:
    return _air(0.8, 0.5, 21)


def rise(cue: dict) -> np.ndarray:
    return 0.7 * _air(0.5, 0.65, 22)


def cut(cue: dict) -> np.ndarray:
    """필름 한 칸. 화면은 cue 0.2초 전부터 움직인다."""
    track = np.zeros((2, int(0.5 * RATE)))
    place(track, _air(0.5, 0.45, 23), 0, 0.8)
    place(track, key(cue), 0.2, 0.6)
    return track[0]


def _thud(low: float, seconds: float) -> np.ndarray:
    t = timeline(seconds)
    return sweep(low * 2.2, low, seconds) * np.exp(-t * 16) + 0.25 * band(noise(seconds, 31), 300, 1800) * np.exp(-t * 70)


def hit(cue: dict) -> np.ndarray:
    return fade(_thud(70 + 9 * cue["step"], 0.35), 0.002, 0.05)


def dock(cue: dict) -> np.ndarray:
    """단계가 탑에 쌓일 때. 단계가 오를수록 음도 오른다."""
    tone = bell(_note(cue["step"]) - 12, 0.9, 0.7)
    return 0.55 * tone + np.pad(_thud(80, 0.3), (0, len(tone) - int(0.3 * RATE)))


def error(cue: dict) -> np.ndarray:
    track = np.zeros((2, int(0.5 * RATE)))
    for index, midi in enumerate((66, 62)):
        place(track, bell(midi, 0.3, 1.4) * np.exp(-timeline(0.3) * 8), index * 0.13)
    return track[0]


def _arpeggio(notes: tuple, gap: float, seconds: float) -> np.ndarray:
    track = np.zeros((2, int((gap * len(notes) + seconds) * RATE)))
    for index, midi in enumerate(notes):
        place(track, bell(midi, seconds, 0.8), index * gap)
    return track[0]


def success(cue: dict) -> np.ndarray:
    return 0.7 * _arpeggio((74, 78, 81, 86), 0.07, 0.9)


def finale(cue: dict) -> np.ndarray:
    return 0.6 * _arpeggio((62, 69, 74, 78, 81, 86, 90), 0.05, 2.6)


# 이름: (함수, 크기, cue보다 앞서 시작하는 시간)
EFFECTS = {
    "type": (typing, 0.20, 0), "key": (key, 0.42, 0), "pop": (pop, 0.20, 0), "tick": (tick, 0.13, 0),
    "link": (link, 0.11, 0), "whoosh": (whoosh, 0.50, 0), "rise": (rise, 0.42, 0), "cut": (cut, 0.5, 0.2),
    "hit": (hit, 0.55, 0), "dock": (dock, 0.42, 0), "error": (error, 0.30, 0), "success": (success, 0.32, 0),
    "finale": (finale, 0.42, 0),
}


def effects_track(cues: list, length: int) -> np.ndarray:
    track = np.zeros((2, length))
    for index, cue in enumerate(cues):
        build, gain, lead = EFFECTS[cue["name"]]
        pan = 0.35 * (-1) ** index if cue["name"] in ("pop", "link", "tick") else 0
        place(track, build(cue), cue["at"] - lead, gain, pan)
    return track
