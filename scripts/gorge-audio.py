"""Prepare the original Starfall Gorge score and effects for both Vite and offline play."""
import io
import json
from pathlib import Path
import subprocess
import wave

import numpy as np

root = Path(__file__).resolve().parents[1]
takes = root / 'audio-source/starfall'
out = root / 'public/audio/gorge'
out.mkdir(parents=True, exist_ok=True)
rate = 48000


def read(seconds):
    with wave.open(str(next(takes.glob(f'music-{seconds}s-*.wav'))), 'rb') as src:
        assert (src.getframerate(), src.getnchannels(), src.getsampwidth()) == (rate, 2, 2)
        return np.frombuffer(src.readframes(src.getnframes()), '<i2').reshape(-1, 2).astype(float)


def encode(name, frames):
    wav = io.BytesIO()
    with wave.open(wav, 'wb') as dst:
        dst.setparams((2, 2, rate, 0, 'NONE', ''))
        dst.writeframes(np.rint(frames).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '-',
                    '-codec:a', 'libmp3lame', '-q:a', '2', str(out / name)],
                   input=wav.getvalue(), check=True)


# The opening string figure returns here, 28 bars later. Retain a 420 ms
# handle to crossfade *after* MP3 decoding so the seam stays sample-continuous.
encode('moonrun.mp3', read(80)[:2689781 + round(.42 * rate)])

wind, foley, storm, river = (read(n) for n in (12, 18, 14, 9.6))
bank, cues = [], {}


def cut(label, take, start, end):
    clip = take[round(start * rate):round(end * rate)].copy()
    clip *= 22600 / np.max(np.abs(clip))
    clip[:144] *= np.linspace(0, 1, 144)[:, None]
    clip[-1200:] *= np.linspace(1, 0, 1200)[:, None]
    cues[label] = [round(sum(map(len, bank)) / rate, 4), round(len(clip) / rate, 4)]
    bank.extend([clip, np.zeros((2400, 2))])


cut('latch', river, .665, 1.53)
cut('pass', foley, 6.4, 7.46)
cut('dash', foley, 10.3, 11.98)
cut('gate', foley, 8.29, 10.05)
cut('chime', foley, 8.55, 10.05)
cut('thump', foley, 4.636, 6.1)
cut('scrape', river, 1.704, 3.44)
cut('storm', storm, .133, 2.67)
cut('dragon', storm, 3.52, 6.18)
cut('wood', storm, 7.173, 9)
cut('stone', storm, 10.563, 12.53)
cut('splash', river, 4.22, 8.56)
cut('wind', wind, .12, 9.28)
encode('flight.mp3', np.concatenate(bank))
(out / 'cues.json').write_text(json.dumps(cues, indent=2)+'\n')
