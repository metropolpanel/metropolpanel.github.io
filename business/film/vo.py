"""Seslendirme: ElevenLabs API ile her cümleyi ayrı üretip filmdeki yerine oturtur -> vo.wav (48 kHz)
   python3 vo.py eleven            (anahtar: ortam ayarlarında api.elevenlabs.io için 'xi-api-key' ağ sırrı
                                    ya da ELEVENLABS_API_KEY ortam değişkeni)
   python3 vo.py file kayit.wav    (hazır bir seslendirme kaydı; 0,4. saniyeden başlatılır)
   VOICE_ID ortam değişkeni ile ses seçilebilir (varsayılan: tok, anlatıcı tipi erkek ses)."""
import os, sys, json, subprocess, urllib.request, numpy as np
from scipy.io import wavfile
SR = 48000; N = SR * 30; HERE = os.path.dirname(os.path.abspath(__file__))
# (başlangıç sn, en fazla süre sn, metin)
LINES = [
 (0.45, 4.2, "İşletmenizi yönetmek artık dört duvarla sınırlı değil."),
 (5.6, 5.4, "Satışlarınız, stoklarınız, siparişleriniz ve personeliniz… Hepsi tek bir panelde."),
 (11.6, 11.6, "Sektörünüze özel geliştirilen akıllı otomasyon sistemiyle iş süreçlerinizi hızlandırın, kontrolü elinizde tutun."),
 (24.45, 1.9, "Metropol Biznıs."),
 (26.75, 3.0, "İşletmeniz cebinizde. Kontrol tamamen sizde."),
]
VOICE = os.environ.get('VOICE_ID', 'nPczCjzI2devNBz1zQrb')
def eleven(text):
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=pcm_48000",
        data=json.dumps({"text": text, "model_id": "eleven_multilingual_v2", "language_code": "tr",
                         "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.25, "use_speaker_boost": True}}).encode(),
        headers={"xi-api-key": os.environ.get('ELEVENLABS_API_KEY', 'proxy-replaces-this'), "content-type": "application/json"})
    pcm = urllib.request.urlopen(req, timeout=120).read()
    return np.frombuffer(pcm, dtype='<i2').astype(np.float32) / 32768
def fit(x, maxd):
    x = x[np.argmax(np.abs(x) > 0.01):]; x = x[: len(x) - np.argmax(np.abs(x[::-1]) > 0.01)]
    d = len(x) / SR
    if d > maxd:  # gerekirse doğal sınırlar içinde hafif hızlandır
        r = min(d / maxd, 1.12); tmp = os.path.join(HERE, '_t.wav'); wavfile.write(tmp, SR, x)
        x = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', tmp, '-af', f'atempo={r:.3f}', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
        x = np.frombuffer(x, dtype=np.float32); os.remove(tmp)
    return x
out = np.zeros(N, np.float32)
if sys.argv[1] == 'eleven':
    for at, mx, txt in LINES:
        x = fit(eleven(txt), mx); i = int(at * SR); out[i:i + len(x)] += x[: N - i]
        print(f"{at:5.2f}s  {len(x)/SR:4.2f}s  {txt}")
elif sys.argv[1] == 'parts':  # python3 vo.py parts kayit.mp3 "0-3.29@0.45,3.55-9.14@5.6,..."
    x = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', sys.argv[2], '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
    x = np.frombuffer(x, dtype=np.float32)
    for p in sys.argv[3].split(','):
        rg, at = p.split('@'); a, b = map(float, rg.split('-'))
        seg = x[int(a * SR):int(b * SR)].copy(); f = int(0.012 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
        i = int(float(at) * SR); out[i:i + len(seg)] += seg[: N - i]
else:
    x = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', sys.argv[2], '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
    x = np.frombuffer(x, dtype=np.float32); i = int(0.4 * SR); out[i:i + len(x)] += x[: N - i]
# ses rengi: hafif alçak kesme + varlık
tmp = os.path.join(HERE, '_vo.wav'); wavfile.write(tmp, SR, out)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', 'highpass=f=70,equalizer=f=180:t=q:w=1:g=2,equalizer=f=3500:t=q:w=1.2:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-16:TP=-2', '-ar', str(SR), os.path.join(HERE, 'vo.wav')], check=True)
os.remove(tmp); print('vo.wav hazır')
