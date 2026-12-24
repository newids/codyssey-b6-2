"""배경 음악. 마지막 필름 장면의 한 동작(1.6초)이 두 박이 되도록 75 BPM으로 맞춘다."""

import numpy as np

from synth import RATE, band, bell, noise, pad, place, pitch, reverb, sweep, timeline

BEAT = 0.8
BAR = 4 * BEAT
# (베이스, 화음): Dmaj9, Bm7, Gmaj9, A7sus4
CHORDS = ((38, (62, 66, 69, 73, 76)), (35, (62, 66, 69, 71, 74)), (43, (62, 66, 67, 71, 74)), (45, (62, 64, 67, 69, 74)))
ARPEGGIO = (0, 2, 4, 1, 3, 2, 4, 3)


def _kick() -> np.ndarray:
    return sweep(115, 44, 0.32) * np.exp(-timeline(0.32) * 13)


def _hat(seed: int) -> np.ndarray:
    return band(noise(0.07, seed), 6500) * np.exp(-timeline(0.07) * 75)


def _bass(midi: int, seconds: float) -> np.ndarray:
    t = timeline(seconds)
    wave = np.sin(2 * np.pi * pitch(midi) * t) + 0.35 * np.sin(4 * np.pi * pitch(midi) * t)
    return wave * np.exp(-t * 1.4) * np.clip(t / 0.01, 0, 1) * np.clip((seconds - t) / 0.08, 0, 1)


def music_track(plan: dict, length: int) -> np.ndarray:
    """0단계부터 분주한 음, 2단계부터 베이스, 4단계부터 박자가 더해지고, 완성 순간에 첫 화음으로 돌아온다."""
    chapters = plan["chapters"]
    film = next(cue["at"] for cue in plan["cues"] if cue["name"] == "cut")
    finale = next(cue["at"] for cue in plan["cues"] if cue["name"] == "finale")
    quiet = finale - 1.1  # 완성 직전에 박자를 비운다
    soft, dry = np.zeros((2, length)), np.zeros((2, length))
    bars = int(np.ceil(film / BAR))
    for bar in range(-bars, int((finale - film) / BAR) + 1):
        start = film + bar * BAR
        root, chord = CHORDS[bar % 4]
        for index, midi in enumerate(chord):
            if start < quiet:
                place(soft, pad(midi - 12, min(BAR + 1, finale - start + 0.6)), start, 0.075, (index - 2) * 0.3)
        for step in range(8):
            at = start + step * BEAT / 2
            if at < 0 or at >= quiet:
                continue
            if at >= chapters[0]:
                octave = 12 if at >= film or (step == 6 and bar % 2) else 0
                place(soft, bell(chord[ARPEGGIO[step]] + octave, 1.3, 0.5), at, 0.085 if step % 2 else 0.12, 0.4 * (-1) ** step)
            if at >= chapters[2] and step in (0, 3, 6):
                place(dry, _bass(root, BEAT * (1.4 if step == 0 else 0.9)), at, 0.20 if step == 0 else 0.13)
            if at >= chapters[4]:
                if step in (0, 4) or (step == 7 and at >= chapters[8]):
                    place(dry, _kick(), at, 0.26)
                place(dry, _hat(step + 40), at + (0.03 if step % 2 else 0), 0.05 if step % 2 else 0.028, 0.25)
    place(dry, _bass(CHORDS[0][0], 3.6), finale, 0.26)
    for index, midi in enumerate(CHORDS[0][1]):
        place(soft, pad(midi - 12, length / RATE - finale), finale - 0.15, 0.13, (index - 2) * 0.3)
    return soft + 0.45 * reverb(soft, 2.4) + dry
