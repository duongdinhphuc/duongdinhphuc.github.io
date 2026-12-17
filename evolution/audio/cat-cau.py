# Tách mỗi file giọng đọc thành từng câu theo khoảng lặng, ghi ra ../voice.js.
# Chạy (máy Mac, cần afconvert có sẵn):  python3 -I audio/cat-cau.py
# Nghỉ giữa hai câu của giọng Anh Khôi dài 0,5 – 0,6 giây, nghỉ dấu phẩy khoảng 0,35 giây.
import array, glob, json, math, os, subprocess, tempfile, wave
HERE = os.path.dirname(os.path.abspath(__file__)); WIN = 0.01; SENT_GAP = 0.48
out = {}
for mp3 in sorted(glob.glob(os.path.join(HERE, '*.mp3'))):
    name = os.path.basename(mp3)[:-4]
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, 'a.wav')
        subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@22050', '-c', '1', mp3, wav], check=True)
        w = wave.open(wav); sr = w.getframerate(); a = array.array('h', w.readframes(w.getnframes()))
    n = int(sr * WIN)
    e = [math.sqrt(sum(x * x for x in a[i:i + n]) / n) for i in range(0, len(a) - n, n)]
    loud = [v > max(e) * 0.04 for v in e]
    first = loud.index(True); last = len(loud) - 1 - loud[::-1].index(True)
    cues, s, i = [], first, first
    while i <= last:
        if loud[i]: i += 1; continue
        j = i
        while not loud[j]: j += 1
        if (j - i) * WIN >= SENT_GAP: cues.append([round(s * WIN - 0.05, 2), round(i * WIN + 0.05, 2)]); s = j
        i = j
    cues.append([round(s * WIN - 0.05, 2), round((last + 1) * WIN + 0.08, 2)])
    out[name] = [[max(0, x), y] for x, y in cues]
body = ',\n'.join(f"  '{k}': {json.dumps(v)}" for k, v in out.items())
open(os.path.join(HERE, '..', 'voice.js'), 'w').write(
    '// Tự sinh bởi audio/cat-cau.py: mỗi file giọng đọc → [giây bắt đầu, giây kết thúc] của từng câu.\n'
    '// Giọng: Vbee AIVoice, "HN - Anh Khôi" (hn_male_phuthang_stor80dt_48k-fhg), tốc độ 0,95.\n'
    f'export const CLIPS = {{\n{body},\n}};\n')
print({k: len(v) for k, v in out.items()})
