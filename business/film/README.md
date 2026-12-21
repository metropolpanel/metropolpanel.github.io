# Metropol Business – 30 sn dikey reklam filmi (2160×3840, 30 fps)

Film, tarayıcıda kare kare hesaplanan bir sahnedir (`index.html`). Telefon, tablet ve dizüstü ekranlarında
gerçek uygulama (`../index.html?film=...`) çalışır. `render.js` her kareyi 4K yakalayıp ffmpeg ile MP4'e çevirir.
Müzik ve efektler `audio.py` içinde sıfırdan sentezlenir (özgün, lisans gerektirmez).

## Çalıştırma
```
npm i playwright react@18.3.1 react-dom@18.3.1 htm@3.1.1 @fontsource/outfit@5 @fontsource/inter@5
pip install numpy scipy
node render.js --scale 2 --out video_raw.mp4      # 900 kare, ~20 dk; sfx.json da yazılır
python3 audio.py music                           # music.wav + sfx.wav
python3 vo.py eleven                             # ElevenLabs ile seslendirme (veya: python3 vo.py file kayit.wav)
./final.sh video_raw.mp4                         # metropol_business_reklam_4k.mp4
```
Önizleme için: `node render.js --scale 0.5 --stills 3,9,12,20,28` belirtilen saniyelerin PNG karelerini üretir.

## Sahne planı
0–5 sn sektör sahneleri (nalbur, yapı, mobilya, otomotiv) · 5–10 telefonun ortaya çıkışı ve panelin açılışı ·
10–17 hızlı satış, canlı stok, sipariş akışı, personel (uygulamada gerçek dokunuşlar) · 17–24 sektör panelleri
arasında geçiş · 24–30 telefon, tablet, dizüstü ve logo kapanışı.
