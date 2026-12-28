// Motor: medya çözümleme, önizleme, kare çizimi ve gerçek dışa aktarma (WebCodecs + Mediabunny)
import * as MB from './mediabunny.js';
import { S, on, emit, med, klip, iz, son, deger, kaynakT, sure, depo, uid, kis, OZ, ROL, diziAl, tumKlipler, gorunenP, kareDon } from './cekirdek.js';
import * as G from './gpu.js';
import { titrAl } from './titreme.js';
Object.assign(OZ, Object.fromEntries(Object.entries(G.RENK).map(([k, v]) => [k, v[4]])));
export { MB };
const girdi = b => new MB.Input({ source: new MB.BlobSource(b), formats: MB.ALL_FORMATS });
const TH = 48;

// ---- Medya ----
export async function medyaEkle(dosya, kaynakId, ek = {}) {
  const uz = (dosya.name || '').split('.').pop().toLowerCase(), k = S.p.kaynaklar.find(x => x.id === kaynakId);
  const t = /^image\//.test(dosya.type) || /^(png|jpe?g|webp|gif|svg|bmp)$/.test(uz) ? 'resim' : /^audio\//.test(dosya.type) || /^(mp3|wav|m4a|aac|flac|ogg|opus)$/.test(uz) ? 'ses' : /^video\//.test(dosya.type) || /^(mp4|mov|webm|mkv|m4v|ts|mts)$/.test(uz) ? 'video' : null;
  if (!t) throw new Error(`${dosya.name}: bu dosya türü desteklenmiyor`);
  const m = { id: uid('m'), ad: dosya.name || 'dosya', tur: t, kaynak: kaynakId, rol: k?.rol || 'diger', boyut: dosya.size, zaman: Date.now(), sure: 5, sesVar: t === 'ses', ...ek };
  const r = S.M[m.id] = { blob: dosya, url: URL.createObjectURL(dosya) };
  if (t === 'resim') { const im = await resim(r); m.g = im.naturalWidth || 1080; m.y = im.naturalHeight || 1080; }
  else {
    const g = girdi(dosya); let v, a;
    try { m.sure = await g.computeDuration(); v = t === 'video' && await g.getPrimaryVideoTrack(); a = await g.getPrimaryAudioTrack(); } catch (e) { throw new Error(`${m.ad}: dosya okunamadı (${e.message})`); }
    if (t === 'video' && !v) { if (!a) throw new Error(`${m.ad}: içinde görüntü yok`); m.tur = 'ses'; }
    if (v) { m.g = v.displayWidth; m.y = v.displayHeight; m.kodek = v.codec; m.cozulur = await v.canDecode(); try { const s = await v.computePacketStats(120); m.fps = Math.round(s.averagePacketRate * 100) / 100; } catch { } }
    m.sesVar = !!a && await a.canDecode().catch(() => false); m.sesKodek = a?.codec || null; if (a && !m.sesVar) m.not = 'ses bu cihazda açılamıyor';
    if (v && !m.cozulur) m.hata = `Bu tarayıcı ${m.kodek || 'bu'} kodeğini açamıyor. H.264 olarak ekle.`;
    g.dispose?.();
  }
  await sakla(m, dosya); S.p.medya.push(m); emit('medya'); coz(m); return m;
}
// Bilgisayarda dosyanın kopyası çıkarılmaz, yalnız yeri hatırlanır (Chrome/Edge). Yer bilgisi yoksa kopyası tarayıcıda saklanır
const sakla = async (m, dosya) => { if (dosya._h && await depo.koy('dosya', m.id, { h: dosya._h })) { m.yerinde = 1; return; } delete m.yerinde; await depo.koy('dosya', m.id, dosya); };
export const izinBekleyen = () => S.p.medya.filter(m => S.M[m.id]?.izin);
export async function izinAl() { for (const m of izinBekleyen()) { const h = S.M[m.id].izin; try { if (await h.requestPermission({ mode: 'read' }) === 'granted') delete S.M[m.id]; } catch { } } await medyaHazirla(); return izinBekleyen().length; }
// Eksik görünen medyayı aynı ad ve boyuttaki dosyayla yeniden bağlar
export const eksikBul = f => S.p.medya.find(m => S.M[m.id]?.yok && m.ad === f.name && (!m.boyut || m.boyut === f.size));
export async function yenidenBagla(m, f) { await sakla(m, f); delete S.M[m.id]; await medyaHazirla(); }
const resim = r => new Promise((ok, no) => { const i = new Image(); i.onload = () => { r.img = i; ok(i); }; i.onerror = () => no(new Error('resim açılamadı')); i.src = r.url; });
export async function medyaHazirla() { // proje açılınca dosyaları depodan bağlar
  await Promise.all(S.p.medya.map(async m => { if (S.M[m.id]?.blob) return; let b = await depo.al('dosya', m.id); if (b?.h) { const h = b.h; try { if (await h.queryPermission({ mode: 'read' }) !== 'granted') { S.M[m.id] = { yok: true, izin: h }; return; } b = await h.getFile(); } catch { S.M[m.id] = { yok: true, tasindi: 1 }; return; } } if (!b) { S.M[m.id] = { yok: true }; return; } const r = S.M[m.id] = { blob: b, url: URL.createObjectURL(b) };
    if (m.tur === 'resim') await resim(r).catch(() => r.yok = true); const a = await depo.al('analiz', m.id); if (a) await analizBagla(r, a); else coz(m); }));
  emit('medya'); kirlet();
}
async function analizBagla(r, a) { r.tepe = a.tepe; r.rms = a.rms; if (a.serit) { r.serit = await createImageBitmap(a.serit); r.adim = a.adim; r.kg = a.kg; r.n = a.n; } r.hazir = 1; }
let cozS = Promise.resolve(); // küçük kareler ve dalga formu sırayla, arka planda
const coz = m => { if (m.tur === 'resim') { S.M[m.id].hazir = 1; return; } cozS = cozS.then(() => cozumle(m)).catch(e => { console.warn(e); S.M[m.id].hazir = 1; emit('medya'); }); };
async function cozumle(m) {
  const r = S.M[m.id]; if (!r?.blob || r.hazir) return; const g = girdi(r.blob), a = {}; r.coz = 0;
  if (m.sesVar) { const tr = await g.getPrimaryAudioTrack(), n = Math.ceil(m.sure * 50) + 1; a.tepe = new Uint8Array(n); a.rms = new Float32Array(n).fill(-90); const top = new Float32Array(n), say = new Uint32Array(n); let z = 0;
    for await (const { buffer: b, timestamp: t } of new MB.AudioBufferSink(tr).buffers()) { const d = b.getChannelData(0), o = b.sampleRate / 50; for (let i = 0; i < d.length; i += 2) { const k = Math.floor((t + i / b.sampleRate) * 50); if (k < 0 || k >= n) continue; const v = Math.abs(d[i]) * 255; if (v > a.tepe[k]) a.tepe[k] = v; top[k] += d[i] * d[i]; say[k]++; } if (performance.now() - z > 200) { z = performance.now(); r.coz = t / m.sure * (m.tur === 'video' ? .5 : 1); emit('coz', m); await 0; } }
    for (let k = 0; k < n; k++) if (say[k]) a.rms[k] = 10 * Math.log10(top[k] / say[k] + 1e-9); r.tepe = a.tepe; r.rms = a.rms; }
  if (m.tur === 'video' && m.cozulur) { const tr = await g.getPrimaryVideoTrack(), n = kis(Math.ceil(m.sure), 2, 80), kg = Math.max(12, Math.round(TH * m.g / m.y)), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = kg * n; c.height = TH; let i = 0;
    for await (const w of new MB.CanvasSink(tr, { height: TH * 2, poolSize: 2 }).canvasesAtTimestamps(Array.from({ length: n }, (_, i) => (i + .3) * m.sure / n))) { if (w) x.drawImage(w.canvas, i * kg, 0, kg, TH); i++; r.coz = .5 + i / n / 2; emit('coz', m); }
    Object.assign(a, { serit: await new Promise(o => c.toBlob(o, 'image/jpeg', .72)), adim: m.sure / n, kg, n }); }
  g.dispose?.(); await analizBagla(r, a); await depo.koy('analiz', m.id, a); emit('medya'); emit('ciz');
}
export async function medyaSil(id) { S.p.medya = S.p.medya.filter(m => m.id !== id); const r = S.M[id]; if (r?.url) URL.revokeObjectURL(r.url); delete S.M[id]; const l = await depo.hepsi('proje'); if (!l.some(p => p.id !== S.p.id && p.medya.some(m => m.id === id))) { depo.sil('dosya', id); depo.sil('analiz', id); } emit('medya'); }

// ---- Çizim ----
const FNT = 'Tahoma, Verdana, "DejaVu Sans", sans-serif';
export const filtreVar = 'filter' in CanvasRenderingContext2D.prototype;
function sar(x, t, w) { const o = []; for (const p of String(t).split('\n')) { let s = ''; for (const k of p.split(' ')) { const d = s ? s + ' ' + k : k; if (s && x.measureText(d).width > w) { o.push(s); s = k; } else s = d; } o.push(s); } return o; }
const golge = (x, k) => { x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 10 * k; x.shadowOffsetY = 2 * k; };
function kjCiz(x, W, H, c) { const k = Math.min(W / 1080, H / 1920) || 1, v = c.v, X = 115 * k, g = x.createLinearGradient(0, H * .62, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.35, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,.95)'); x.fillStyle = g; x.fillRect(-W, H * .62, W * 3, H * .38);
  let y = H - 480 * k; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  if (v.isim) { x.save(); golge(x, k); x.fillStyle = '#fff'; x.font = `bold ${52 * k}px ${FNT}`; x.fillText(v.isim, X, y, W - X * 1.6); x.restore(); y += 16 * k; }
  if (v.unvan) { x.font = `${31 * k}px ${FNT}`; const t = Math.min(x.measureText(v.unvan).width, W - X * 1.8); x.fillStyle = 'rgba(0,0,0,.85)'; x.fillRect(X - 8 * k, y, t + 28 * k, 48 * k); x.fillStyle = '#fff'; x.fillText(v.unvan, X + 6 * k, y + 33 * k, t); y += 48 * k; }
  x.save(); golge(x, k); x.fillStyle = '#fff'; x.font = `${41 * k}px ${FNT}`; y += 48 * k; for (const s of [v.haber, v.haber2].filter(Boolean).flatMap(h => sar(x, h, W - X * 1.6)).slice(0, 3)) { x.fillText(s, X, y); y += 54 * k; } x.restore(); }
function yaziCiz(x, W, H, c) { const v = c.v, k = Math.min(W, H) / 1080, f = (v.boy || 64) * k; x.font = `${v.kalin === false ? '' : 'bold '}${f}px ${FNT}`; const l = sar(x, v.metin || '', W * .84), g = Math.max(...l.map(s => x.measureText(s).width)), h = l.length * f * 1.22, y = (v.yer ?? 60) / 100 * H - h / 2;
  if (v.zemin) { x.fillStyle = v.zeminRenk || 'rgba(0,0,0,.8)'; x.fillRect(W / 2 - g / 2 - f * .4, y - f * .22, g + f * .8, h + f * .34); } x.textAlign = 'center'; x.textBaseline = 'top'; x.save(); if (!v.zemin) golge(x, k); x.fillStyle = v.renk || '#ffffff'; l.forEach((s, i) => x.fillText(s, W / 2, y + i * f * 1.22 + f * .06)); x.restore(); }
function infCiz(x, W, H, c, t) { const v = c.v, k = Math.min(W, H) / 1080, w = 860 * k, X = W / 2 - w / 2, P = 52 * k, u = kis(t / .9, 0, 1), e = 1 - (1 - u) ** 3, d = String(v.deger || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 5); x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.font = `bold ${40 * k}px ${FNT}`; const b = sar(x, v.baslik || '', w - P * 2);
  const g = v.tur === 'sayi' ? 170 : d.length * (v.tur === 'liste' ? 78 : 112), h = P * 2 + b.length * 50 * k + g * k, Y = (v.yer ?? 48) / 100 * H - h / 2; x.fillStyle = 'rgba(9,11,11,.93)'; x.fillRect(X, Y, w, h); x.fillStyle = '#22a447'; x.fillRect(X, Y, w * e, 6 * k); let y = Y + P + 34 * k; x.fillStyle = '#fff'; b.forEach(s => { x.fillText(s, X + P, y); y += 50 * k; });
  if (v.tur === 'sayi') { const m = (d[0] || '').match(/^(\D*)([\d.,]+)(.*)$/), tam = m && m[2].replace(/\./g, '').replace(',', '.'), hane = m && (m[2].split(',')[1] || '').length; x.font = `bold ${138 * k}px ${FNT}`; x.fillStyle = '#4fd07a'; x.fillText(m && !isNaN(tam) && u < 1 ? m[1] + (tam * e).toLocaleString('tr-TR', { minimumFractionDigits: hane, maximumFractionDigits: hane }) + m[3] : d[0] || '', X + P, y + 108 * k, w - P * 2); }
  else if (v.tur === 'liste') d.forEach((s, i) => { const a = kis(t / .35 - i * .7, 0, 1); x.globalAlpha *= a || .001; x.fillStyle = '#4fd07a'; x.font = `bold ${38 * k}px ${FNT}`; x.fillText(i + 1, X + P, y + 40 * k); x.fillStyle = '#fff'; x.font = `${38 * k}px ${FNT}`; x.fillText(s, X + P + 54 * k, y + 40 * k, w - P * 2 - 54 * k); x.globalAlpha /= a || .001; y += 78 * k; });
  else { const s = d.map(q => { const m = q.match(/^(.*?)[:=]\s*(.+)$/) || [0, q, '']; return [m[1].trim(), m[2], parseFloat(String(m[2]).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')) || 0]; }), M = Math.max(...s.map(q => q[2]), 1); s.forEach(([a, b, n], i) => { x.font = `${34 * k}px ${FNT}`; x.fillStyle = '#fff'; x.fillText(a, X + P, y + 32 * k, w * .6); x.textAlign = 'right'; x.font = `bold ${34 * k}px ${FNT}`; x.fillText(b, X + w - P, y + 32 * k); x.textAlign = 'left'; x.fillStyle = '#2b3130'; x.fillRect(X + P, y + 48 * k, w - P * 2, 26 * k); x.fillStyle = n < M ? '#7d8a86' : '#22a447'; x.fillRect(X + P, y + 48 * k, (w - P * 2) * Math.max(.01, n / M) * e, 26 * k); y += 112 * k; }); } }
const kaynakBoyut = k => [k.videoWidth || k.naturalWidth || k.width, k.videoHeight || k.naturalHeight || k.height];
let bul; // bulanık arka plan için küçük tuval
function medyaCiz(x, W, H, c, k, tt) { const [g, y] = kaynakBoyut(k); if (!g) return; const kt = c.kutu; if (kt) return x.drawImage(k, kt.x * W / 1080, kt.y * H / 1920, kt.w * W / 1080, kt.h * H / 1920);
  const d = Math.max(W / g, H / y), s = Math.min(W / g, H / y); if (c.sig === 'bulanik') { bul = bul || document.createElement('canvas'); bul.width = 54; bul.height = Math.round(54 * H / W); const b = bul.getContext('2d'), q = Math.max(54 / g, bul.height / y); b.drawImage(k, 27 - g * q / 2, bul.height / 2 - y * q / 2, g * q, y * q); x.imageSmoothingQuality = 'high'; if (filtreVar) { const f = x.filter; x.filter = `blur(${W / 40}px) brightness(.6)`; x.drawImage(bul, -W * .06, -H * .06, W * 1.12, H * 1.12); x.filter = f; } else { x.drawImage(bul, 0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, 0, W, H); } }
  const o = c.sig === 'doldur' ? d : s; if (tt) { if (c.sig !== 'doldur') { x.beginPath(); x.rect(W / 2 - g * o / 2, H / 2 - y * o / 2, g * o, y * o); x.clip(); } x.translate(W / 2 + tt.x * g * o, H / 2 + tt.y * g * o); x.rotate(tt.r); x.scale(tt.s, tt.s); x.translate(-W / 2, -H / 2); } x.drawImage(k, W / 2 - g * o / 2, H / 2 - y * o / 2, g * o, y * o); }
export const onceki = (c, p = S.p) => p.klipler.find(k => k.iz === c.iz && k !== c && Math.abs(son(k) - c.s) < .02), sonraki = (c, p = S.p) => p.klipler.find(k => k.iz === c.iz && k !== c && Math.abs(k.s - son(c)) < .02);
// Geçişin kesime göre yeri: 0 kesimde başlar, .5 kesimi ortalar, 1 kesimde biter
export const hiza = g => ({ orta: .5, son: 1 })[g.hiza] ?? 0;
const pencere = c => { const a = c.s - hiza(c.gir) * c.gir.d; return [a, a + c.gir.d]; };
// t anında çizilecek katmanlar, alttan üste. Geçişte a = giden, b = gelen klip, u = ilerleme
export function katmanlar(p, t) { const l = []; for (let i = p.izler.length - 1; i >= 0; i--) { const z = p.izler[i]; if (z.tur === 'a' || z.gizli) continue; let k = null; for (const c of p.klipler) { if (c.iz !== z.id || c.kapali) continue;
      if (c.gir) { const o = onceki(c, p); if (o && !o.kapali) { const [a, b] = pencere(c); if (t >= a - 1e-5 && t < b - 1e-5) { k = { a: o, b: c, g: c.gir, u: (t - a) / c.gir.d }; break; } } else if (t >= c.s - 1e-5 && t < c.s + c.gir.d) { k = { a: null, b: c, g: c.gir, u: (t - c.s) / c.gir.d }; continue; } }
      if (t >= c.s - 1e-5 && t < c.s + c.d - 1e-5 && !k) k = c.cik && t > son(c) - c.cik.d ? { a: c, b: null, g: c.cik, u: (t - son(c) + c.cik.d) / c.cik.d } : { b: c }; } if (k) l.push(k); } return l; }
export const gorunen = (p, t) => katmanlar(p, t).flatMap(k => [k.a, k.b]).filter(Boolean);
const tv_ = new Map(), tuvalAl = (ad, w, h) => { let c = tv_.get(ad); if (!c) tv_.set(ad, c = document.createElement('canvas')); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); } return c; };
export const KARIS = { '': 'Normal', darken: 'Koyulaştır', multiply: 'Çoğalt', 'color-burn': 'Renk yakma', lighten: 'Açıklaştır', screen: 'Ekran', 'color-dodge': 'Renk soldurma', lighter: 'Toplama', overlay: 'Kaplama', 'soft-light': 'Yumuşak ışık', 'hard-light': 'Sert ışık', difference: 'Fark', exclusion: 'Dışlama', hue: 'Ton', saturation: 'Doygunluk', color: 'Renk', luminosity: 'Parlaklık' };
const temel = (c, d) => d('par') !== 100 || d('kon') !== 100 || d('doy') !== 100;
export const renkVar = () => filtreVar || G.gpuVar();
// Bir klibi x üstüne çizer (konum, ölçek, efekt, renk, karışım dahil)
function klipCiz(x, W, H, c, t, p, al, yol) { const l = kis(t - c.s, 0, c.d), d = o => deger(c, o, l), m = c.tip === 'medya', kt = kaynakT(c, t); let k = m ? al(c, kt, yol) : null; if (m && !k) return; const isl = (temel(c, d) || G.gerek(c, d)) && G.gpuVar();
  if (c.tip === 'ayar') { if (!isl) return; const a = tuvalAl(yol + 'ayar', W, H); a.getContext('2d').drawImage(x.canvas, 0, 0); x.save(); x.globalAlpha = kis(d('opak') / 100, 0, 1); x.drawImage(G.isle(a, W, H, c, d, t, W / p.w), 0, 0, W, H); return x.restore(); }
  if (c.tip === 'dizi') { const q = diziAl(p, c.did) || diziAl(S.p, c.did); if (!q || yol.length > 200) return; const w = Math.max(2, Math.round(q.w * W / p.w)), h = Math.max(2, Math.round(q.h * W / p.w)); k = tuvalAl(yol + c.id, w, h); kareCiz(k.getContext('2d'), w, h, kt, p === q ? p : { ...q, dizi: c.did, diziler: { ...p.diziler, [p.dizi]: p } }, al, yol + c.id + '/'); }
  if (isl) { if (k) { const [g, y] = kaynakBoyut(k), en = Math.min(g, Math.ceil(Math.max(W, H * g / y) * Math.max(1, d('olcek') / 100))); k = G.isle(k, en, en * y / g, c, d, t, en / g); } else { k = tuvalAl(yol + 'yazi', W, H); grafik(k.getContext('2d'), W, H, c, l); k = G.isle(k, W, H, c, d, t, W / p.w); } }
  x.save(); x.globalAlpha *= kis(d('opak') / 100, 0, 1); if (c.karis) x.globalCompositeOperation = c.karis; const o = d('olcek') / 100, r = d('don'), dx = d('x') * W / p.w, dy = d('y') * H / p.h; if (o !== 1 || r || dx || dy) { x.translate(W / 2 + dx, H / 2 + dy); x.rotate(r * Math.PI / 180); x.scale(o, o); x.translate(-W / 2, -H / 2); }
  if (!isl && temel(c, d) && filtreVar) x.filter = `brightness(${d('par')}%) contrast(${d('kon')}%) saturate(${d('doy')}%)`;
  try { if (k && !m && c.tip !== 'dizi') x.drawImage(k, 0, 0, W, H); else if (k) medyaCiz(x, W, H, c, k, c.titre && m ? titrAl(c, kt) : null); else grafik(x, W, H, c, l); } catch (e) { console.warn(e); } x.restore(); }
const grafik = (x, W, H, c, l) => c.tip === 'kj' ? kjCiz(x, W, H, c) : c.tip === 'inf' ? infCiz(x, W, H, c, l) : c.tip === 'renk' ? (x.fillStyle = c.v?.renk || '#000', x.fillRect(0, 0, W, H)) : yaziCiz(x, W, H, c);
export function kareCiz(x, W, H, t, p, al, yol = '') { const ust = !yol; x.save(); x.globalAlpha = 1; if (filtreVar) x.filter = 'none'; if (ust) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); }
  for (const k of katmanlar(p, t)) { if (!k.g) { klipCiz(x, W, H, k.b, t, p, al, yol); continue; } const g = k.g, u = kis(k.u, 0, 1), tek = !k.a || !k.b;
    if (g.tur === 'capraz' || !G.gpuVar() || tek && g.tur === 'karart') { const e = tek ? u * u * (3 - 2 * u) : u; if (k.a) { x.save(); if (tek) x.globalAlpha = 1 - e; klipCiz(x, W, H, k.a, t, p, al, yol); x.restore(); } if (k.b) { x.save(); x.globalAlpha = e; klipCiz(x, W, H, k.b, t, p, al, yol); x.restore(); } continue; }
    const A = tuvalAl(yol + 'ga', W, H), B = tuvalAl(yol + 'gb', W, H); if (k.a) klipCiz(A.getContext('2d'), W, H, k.a, t, p, al, yol + '<'); if (k.b) klipCiz(B.getContext('2d'), W, H, k.b, t, p, al, yol + '>'); x.drawImage(G.gecisYap(A, B, g, u, W, H), 0, 0, W, H); }
  x.restore(); }
// t anında dosyadan okunması gereken bütün görüntüler (iç içe diziler dahil). kay: dış zaman -> kaynak zamanı
export function gerekli(p, t, yol = '', kay = q => q, hz = 1, o = []) { for (const { a, b } of katmanlar(p, t)) { [a, b].forEach(c => { if (!c) return; const K = q => kaynakT(c, kay(q)); if (c.tip === 'medya') o.push({ key: yol + c.id, c, kt: kaynakT(c, t), kay: K, hiz: hz * (c.dondur != null ? 0 : c.hiz || 1) }); else if (c.tip === 'dizi') { const q = diziAl(p, c.did) || diziAl(S.p, c.did); if (q) gerekli(p === q ? p : { ...q, dizi: c.did, diziler: { ...p.diziler, [p.dizi]: p } }, kaynakT(c, t), yol + c.id + '/', K, hz * (c.hiz || 1), o); } }); } return o; }

// ---- Ses ---- Bütün izleri ve iç içe dizileri düz parça listesine çevirir. Önizleme de dışa aktarma da bunu kullanır
export const sesDuzey = (c, l) => { let v = deger(c, 'ses', l) / 100; if (c.gir && !c._g && l < c.gir.d) v *= Math.max(0, l / c.gir.d); if (c.cik && l > c.d - c.cik.d) v *= Math.max(0, (c.d - l) / c.cik.d); return v; };
const guc = (u, ters) => Math.sin(kis(ters ? 1 - u : u, 0, 1) * Math.PI / 2); // sabit güç geçişi
export function sesParcalari(p, yol = '', dis = t => t, ic_ = t => t, h0 = 1, kaz = () => 1, pan0 = 0, sinir = [0, 1e9], anaIz = null, o = []) { const solo = p.izler.some(i => i.tur === 'a' && i.solo); for (const z of p.izler) { if (z.tur !== 'a' || z.sessiz || solo && !z.solo) continue; for (const c of p.klipler) { if (c.iz !== z.id || c.kapali || c.dondur != null) continue; let a = c.s, b = son(c); const on_ = c.gir && onceki(c, p), sn = sonraki(c, p), sg = sn?.gir && !sn.kapali ? sn : null; let w1, w2; if (on_ && !on_.kapali) { w1 = pencere(c); a = Math.min(a, w1[0]); } if (sg) { w2 = pencere(sg); b = Math.max(b, w2[1]); }
      const hz = c.hiz || 1, kt = q => c.ic + (q - c.s) * hz, sr = c.tip === 'medya' ? med(c.mid)?.sure ?? 0 : 1e9; if (kt(a) < 0) a = c.s - c.ic / hz; if (kt(b) > sr) b = c.s + (sr - c.ic) / hz; const da = Math.max(sinir[0], dis(a)), db = Math.min(sinir[1], dis(b)); if (db - da < .004) continue;
      const sev = T => { const q = ic_(T), l = kis(q - c.s, 0, c.d); let v = w1 ? deger(c, 'ses', l) / 100 * guc((q - w1[0]) / c.gir.d) : sesDuzey(c, l); if (w1 && c.cik && l > c.d - c.cik.d) v *= Math.max(0, (c.d - l) / c.cik.d); if (w2) v *= guc((q - w2[0]) / sg.gir.d, true); return v * (z.ses ?? 100) / 100 * kaz(T); }, pan = kis((c.oz.pan || 0) + (z.pan || 0) + pan0, -100, 100);
      if (c.tip === 'medya') o.push({ key: yol + c.id, c, mid: c.mid, a: da, b: db, kay: T => kt(ic_(T)), hiz: h0 * hz, sev, pan, iz: anaIz || z.id, deg: !!(w1 || w2 || c.gir || c.cik || c.kf?.ses?.length || yol) }); else if (c.tip === 'dizi') { const q = diziAl(p, c.did) || diziAl(S.p, c.did); if (q && yol.length < 200) sesParcalari({ ...q, dizi: c.did, diziler: { ...p.diziler, [p.dizi]: p } }, yol + c.id + '/', t => dis(c.s + (t - c.ic) / hz), T => kt(ic_(T)), h0 * hz, sev, pan, [da, db], anaIz || z.id, o); } } } return o; }

// ---- Önizleme oynatıcı ----
let tuval = [], kirli = true, bas = 0, basT = 0, ac, analiz, ana; const havuz = new Map(), IZS = {}; export const oynat = { hiz: 1, dongu: false, kalite: .5, seviye: [-60, -60], iz: {} };
export const tuvalBagla = c => { tuval.push(c); boyutla(); }; export const tuvalCoz = c => { tuval = tuval.filter(q => q !== c); kirlet(); }; export const kirlet = () => { kirli = true; };
export const boyutla = () => { tuval.forEach(c => { const w = Math.round(S.p.w * oynat.kalite), h = Math.round(S.p.h * oynat.kalite); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }); kirlet(); };
const sesAc = () => { if (!ac) { ac = new AudioContext(); ana = ac.createGain(); ana.channelCount = 2; ana.channelCountMode = 'explicit'; analiz = [ac.createAnalyser(), ac.createAnalyser()]; const s = ac.createChannelSplitter(2); ana.connect(ac.destination); ana.connect(s); analiz.forEach((a, i) => { a.fftSize = 1024; s.connect(a, i); }); } ac.resume(); };
const izHat = id => IZS[id] ||= (() => { const g = ac.createGain(), a = ac.createAnalyser(); a.fftSize = 1024; g.connect(ana); g.connect(a); return { g, a }; })();
function eleman(a, mid, ses) { let e = havuz.get(a); if (e && e.mid === mid) return e; const r = S.M[mid]; if (!r?.url) return null; if (e) birak(a); const el = (!ses && gorunenP()?.d || document).createElement(ses ? 'audio' : 'video'); el.preload = 'auto'; el.playsInline = true; el.muted = !ses; el.src = r.url; el.preservesPitch = false; e = { el, mid, ses }; el.addEventListener('seeked', kirlet); el.addEventListener('loadeddata', () => { e.hedef = null; kirlet(); }); if (ses && ac) { try { e.g = ac.createGain(); e.p = ac.createStereoPanner(); ac.createMediaElementSource(el).connect(e.g).connect(e.p); } catch { } } havuz.set(a, e); return e; }
const birak = a => { const e = havuz.get(a); if (!e) return; e.el.pause(); e.g?.disconnect(); e.p?.disconnect(); e.el.removeAttribute('src'); e.el.load(); havuz.delete(a); };
document.addEventListener('visibilitychange', () => { for (const [k, e] of [...havuz]) if (!e.ses && (gorunenP() || e.el.ownerDocument !== document)) birak(k); kirlet(); });
export const havuzBosalt = () => [...havuz.keys()].forEach(birak);
let sesL = null, sesK; on('proje surukle medya sesdegis', () => sesL = null); const sesler = () => { if (!sesL || sesK !== S.p.klipler) { sesL = sesParcalari(S.p); sesK = S.p.klipler; } return sesL; };
function esle(t) { const tut = new Set(), oy = S.oynuyor && oynat.hiz > 0;
  const kur = (key, mid, ses, h, hz, aktif, q) => { const e = eleman(key, mid, ses); if (!e) return; tut.add(key); h = kis(h, 0, Math.max(0, (med(mid)?.sure || 1e9) - .02)); const el = e.el; if (hz) el.playbackRate = kis(hz * oynat.hiz, .0625, 16); el.preservesPitch = !!q?.c.perde;
    if (oy && aktif && hz) { if (Math.abs(el.currentTime - h) > (ses ? .12 : .2)) el.currentTime = h; if (el.paused) el.play().catch(() => { }); if (e.g) { e.g.gain.value = Math.min(4, q.sev(t)); e.p.pan.value = q.pan / 100; if (e.iz !== q.iz) { e.p.disconnect(); e.p.connect(izHat(q.iz).g); e.iz = q.iz; } } } else { if (!el.paused) el.pause(); if (e.hedef !== h && el.readyState >= 1) { e.hedef = h; if (Math.abs(el.currentTime - h) > .004) el.currentTime = h; } } };
  for (const g of gerekli(S.p, t)) if (med(g.c.mid)?.tur === 'video') kur(g.key, g.c.mid, false, g.kt, g.hiz, true);
  if (oy) { ana.gain.value = (S.p.anaSes ?? 100) / 100; for (const q of sesler()) if (t >= q.a && t < q.b || q.a > t && q.a < t + 1.6) kur('s' + q.key, q.mid, true, q.kay(Math.max(t, q.a)), q.hiz, t >= q.a, q); for (const g of gerekli(S.p, t + 1.4)) if (!tut.has(g.key) && med(g.c.mid)?.tur === 'video') kur(g.key, g.c.mid, false, g.c.dondur ?? g.c.ic, g.hiz, false); }
  for (const a of [...havuz.keys()]) if (!tut.has(a)) { if (oy || S.oynuyor || havuz.size > 8) birak(a); else if (!havuz.get(a).el.paused) havuz.get(a).el.pause(); } }
const onKare = (c, kt, yol) => { const m = med(c.mid); if (m?.tur === 'resim') return S.M[c.mid]?.img; const e = havuz.get(yol.replace(/[<>]/g, '') + c.id); return e && e.el.readyState >= 2 ? e.el : null; };
// Klibin o an yüklü, işlenmemiş karesi (görünüm küçük resimleri için)
export const elemanKare = c => { const m = med(c.mid); if (m?.tur === 'resim') return S.M[c.mid]?.img; const e = havuz.get(c.id); return e && e.el.readyState >= 2 ? e.el : null; };
export function git(t, y) { S.t = kis(t, 0, Math.max(sure(), t)); if (S.oynuyor) { bas = performance.now(); basT = S.t; } kirlet(); emit('zaman', y); }
export function oynaDur(z) { const o = z ?? !S.oynuyor; if (o) { sesAc(); if (S.t >= sure() - .05 && oynat.hiz > 0) S.t = 0; bas = performance.now(); basT = S.t; } S.oynuyor = o; kirlet(); emit('oynat'); }
const dizi = new Float32Array(1024);
function dongu(n) { if (document.hidden && !gorunenP()) return; if (S.oynuyor) { S.t = basT + (n - bas) / 1000 * oynat.hiz; const a = oynat.dongu ? S.p.giris ?? 0 : 0, b = oynat.dongu && S.p.cikis || sure(); if (S.t >= b) { if (oynat.dongu) git(a); else { S.t = b; oynaDur(false); } } else if (oynat.hiz < 0 && S.t <= 0) { S.t = 0; oynaDur(false); } emit('zaman'); kirli = true;
    if (analiz) { const ol = x => { x.getFloatTimeDomainData(dizi); let m = 0; for (const v of dizi) m = Math.max(m, Math.abs(v)); return 20 * Math.log10(m + 1e-4); }; oynat.seviye = analiz.map(ol); for (const i in IZS) oynat.iz[i] = ol(IZS[i].a); } }
  if (!kirli) return; kirli = false; esle(S.t); let ilk; for (const c of tuval) if (c.offsetParent) { const x = c.getContext('2d'); if (ilk && ilk.width === c.width && ilk.height === c.height) { x.drawImage(ilk, 0, 0); } else kareCiz(x, c.width, c.height, S.t, S.p, onKare); ilk ||= c; emit('cizildi', c); } }
kareDon(dongu); on('proje medya', kirlet); setInterval(() => { if (!S.oynuyor && [...havuz.values()].some(e => e.el.readyState < 2)) kirlet(); }, 300);
document.addEventListener('visibilitychange', () => document.hidden && S.oynuyor && oynaDur(false));

// ---- Dışa aktarma ----
export const KODEK = { avc: 'H.264', hevc: 'H.265 (HEVC)', av1: 'AV1', vp9: 'VP9', vp8: 'VP8' }, BICIM = { mp4: ['avc', 'hevc', 'av1', 'vp9'], mov: ['avc', 'hevc'], webm: ['vp9', 'av1', 'vp8'], wav: [] };
export const kodekVar = async o => { try { return o.bicim === 'wav' || typeof VideoEncoder !== 'undefined' && await MB.canEncodeVideo(o.kodek, { width: o.w, height: o.h, bitrate: o.kbps * 1000 }); } catch { return false; } };
const cift = n => Math.max(2, Math.round(n / 2) * 2);
export async function* disaAktar(o, p) { // p: projenin o anki kopyası
  if (o.bicim !== 'wav' && !await kodekVar(o)) throw new Error(`Bu cihaz ${KODEK[o.kodek]} ile ${o.w}×${o.h} çıktı üretemiyor. Başka kodek ya da çözünürlük seç.`);
  const A = p.giris ?? 0, B = Math.min(p.cikis ?? 1e9, sure(p)), D = B - A; if (!(D > .04)) throw new Error('Zaman çizelgesi boş, aktarılacak bir şey yok.');
  const eksik = tumKlipler(p).filter(c => c.tip === 'medya' && !c.kapali && !S.M[c.mid]?.blob && p.klipler.includes(c) && c.s < B && son(c) > A); if (eksik.length) throw new Error('Medya dosyası eksik: ' + eksik[0].ad);
  const F = { mp4: () => new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), mov: () => new MB.MovOutputFormat({ fastStart: 'in-memory' }), webm: () => new MB.WebMOutputFormat(), wav: () => new MB.WavOutputFormat() }[o.bicim](), hedef = new MB.BufferTarget(), out = new MB.Output({ format: F, target: hedef });
  const W = cift(o.w), H = cift(o.h), tv = document.createElement('canvas'), x = tv.getContext('2d', { alpha: false }); tv.width = W; tv.height = H; const ayni = Math.abs(W / H - p.w / p.h) < .01, ara = ayni ? tv : document.createElement('canvas'); if (!ayni) { const k = Math.min(1, Math.max(W / p.w, H / p.h)); ara.width = cift(p.w * k); ara.height = cift(p.h * k); }
  let vs, as; if (o.bicim !== 'wav') { vs = new MB.CanvasSource(tv, { codec: o.kodek, bitrate: o.kbps * 1000, keyFrameInterval: 2 }); out.addVideoTrack(vs, { frameRate: o.fps }); }
  const sesler = sesParcalari(p).filter(q => q.a < B && q.b > A);
  let sk = o.bicim === 'wav' ? 'pcm-s16' : await MB.getFirstEncodableAudioCodec(o.bicim === 'webm' ? ['opus', 'vorbis'] : ['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: o.ses * 1000 });
  if (o.bicim === 'wav' && !sesler.length) throw new Error('Projede ses yok.'); if (sesler.length && !sk) throw new Error('Bu tarayıcı ses kodlayamıyor.'); if (sesler.length) { as = new MB.AudioBufferSource(o.bicim === 'wav' ? { codec: sk } : { codec: sk, bitrate: o.ses * 1000 }); out.addAudioTrack(as); }
  const GR = new Map(), gir = async id => { if (!GR.has(id)) GR.set(id, girdi(S.M[id].blob)); return GR.get(id); }, akis = new Map(), FD = 1 / o.fps, N = Math.max(1, Math.round(D * o.fps)); let bitti = false;
  try {
    await out.start();
    const kareAl = async t => { const al = new Map(); for (const g of gerekli(p, t)) { const { c, key } = g, m = p.medya.find(q => q.id === c.mid); if (m.tur === 'resim') { al.set(key, S.M[c.mid].img); continue; } let a = akis.get(key); if (!a) { const tr = await (await gir(c.mid)).getPrimaryVideoTrack(), bs = t, hesap = c.kutu || c.oz.olcek > 100 || c.kf?.olcek || c.titre, kg = hesap ? undefined : Math.min(m.g, Math.ceil(Math.max(ara.width, ara.height * m.g / m.y))), bit = Math.min(B, bs + (son(c) - c.s) / Math.max(.05, g.hiz ? g.hiz / (c.hiz || 1) : 1) + 6); a = { it: new MB.CanvasSink(tr, { width: kg, poolSize: 3, alpha: !!c.kutu || /vp[89]/.test(m.kodek || '') }).canvasesAtTimestamps((function* () { const n = Math.ceil((bit - bs) * o.fps) + 2; for (let i = 0; i < n; i++) yield kis(g.kay(bs + i * FD), 0, Math.max(0, m.sure - .001)); })()) }; akis.set(key, a); } const w = (await a.it.next()).value; if (w) a.son = w.canvas; al.set(key, a.son); }
      for (const [id, a] of akis) if (!al.has(id)) { await a.it.return(); akis.delete(id); } kareCiz(ara.getContext('2d'), ara.width, ara.height, t, p, (c, _, yol) => al.get(yol.replace(/[<>]/g, '') + c.id)); if (!ayni) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); medyaCiz(x, W, H, { sig: o.uyum }, ara); } };
    const PAR = 10; for (let b = 0; b < D; b += PAR) { const bs = A + b, bt = Math.min(B, bs + PAR);
      if (as) { const oc = new OfflineAudioContext(2, Math.max(1, Math.round((bt - bs) * 48000)), 48000); const an = oc.createGain(); an.gain.value = (p.anaSes ?? 100) / 100; an.connect(oc.destination); for (const q of sesler) { const a = Math.max(bs, q.a), e = Math.min(bt, q.b); if (e <= a) continue; const h = q.hiz, g = oc.createGain(), pn = oc.createStereoPanner(); pn.pan.value = q.pan / 100; q.pan ? g.connect(pn).connect(an) : g.connect(an); g.gain.setValueAtTime(q.sev(a), a - bs); if (q.deg) for (let t = a + .02; t < e; t += .02) g.gain.linearRampToValueAtTime(q.sev(t), t - bs); const tr = await (await gir(q.mid)).getPrimaryAudioTrack(), k0 = q.kay(a), perde = q.c.perde && Math.abs(h - 1) > .01;
          if (perde) { const sb = await parcaOku(tr, k0, q.kay(e)); if (sb) { const s = oc.createBufferSource(); s.buffer = uzat(oc, sb, h); s.connect(g); s.start(a - bs, 0, e - a); } continue; }
          for await (const w of new MB.AudioBufferSink(tr).buffers(k0, q.kay(e))) { const s = oc.createBufferSource(); s.buffer = w.buffer; s.playbackRate.value = h; s.connect(g); const z = a + (w.timestamp - k0) / h, kay = Math.max(0, a - z), kalan = Math.min(w.duration / h, e - z) - kay; if (kalan > 0) s.start(Math.max(0, z - bs), kay * h, kalan * h); } } await as.add(await oc.startRendering()); }
      if (vs) for (let i = Math.round(b * o.fps); i < Math.min(N, Math.round((bt - A) * o.fps)); i++) { await kareAl(A + i * FD); await vs.add(i * FD, FD); if (i % 4 === 0) yield { y: i / N * .97, a: `Kare ${i} / ${N}`, kare: i % 24 === 0 ? tv : null }; } else yield { y: (bt - A) / D * .97, a: 'Ses işleniyor' }; }
    yield { y: .98, a: 'Dosya yazılıyor' }; await out.finalize(); bitti = true;
    const son_ = new Blob([hedef.buffer], { type: o.bicim === 'wav' ? 'audio/wav' : 'video/' + (o.bicim === 'mov' ? 'quicktime' : o.bicim) }); son_.opus = as && o.bicim !== 'webm' && sk === 'opus'; return son_;
  } finally { for (const a of akis.values()) a.it.return().catch(() => { }); GR.forEach(g => g.dispose?.()); if (!bitti) out.cancel().catch(() => { }); }
}
export async function kareResmi() { const c = document.createElement('canvas'); c.width = S.p.w; c.height = S.p.h; kareCiz(c.getContext('2d'), c.width, c.height, S.t, S.p, onKare); return new Promise(o => c.toBlob(o, 'image/jpeg', .93)); }
export async function isikOlc(c) { const m = med(c.mid), g = girdi(S.M[c.mid].blob), tr = await g.getPrimaryVideoTrack(), cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true }); cv.width = 32; cv.height = 32; let L = [], n = 0, R = [0, 0, 0]; for await (const w of new MB.CanvasSink(tr, { width: 64 }).canvasesAtTimestamps([.15, .5, .85].map(u => Math.min(m.sure - .05, c.ic + c.d * (c.hiz || 1) * u)))) { if (!w) continue; x.drawImage(w.canvas, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data; for (let i = 0; i < d.length; i += 4) { L.push(.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]); R[0] += d[i]; R[1] += d[i + 1]; R[2] += d[i + 2]; } n++; } g.dispose?.(); if (!n) return null; L.sort((a, b) => a - b); return { r: R[0] / L.length, g: R[1] / L.length, b: R[2] / L.length, ort: L.reduce((a, b) => a + b) / L.length, alt: L[Math.floor(L.length * .05)], ust: L[Math.floor(L.length * .95)] }; }

// Bir ses parçasını tek arabelleğe okur (kaynak hızı korunur)
export async function parcaOku(tr, a, b) { const l = []; let n = 0, r = 0, k = 0; for await (const w of new MB.AudioBufferSink(tr).buffers(a, b)) { l.push(w); r = w.buffer.sampleRate; k = Math.max(k, w.buffer.numberOfChannels); } if (!l.length) return null; n = Math.max(1, Math.round((b - a) * r)); const o = Array.from({ length: Math.min(2, k) }, () => new Float32Array(n)); for (const w of l) { const z = Math.round((w.timestamp - a) * r); o.forEach((d, i) => { const s = w.buffer.getChannelData(Math.min(i, w.buffer.numberOfChannels - 1)), bas = Math.max(0, -z); if (z + bas < n && bas < s.length) d.set(s.subarray(bas, Math.min(s.length, n - z)), z + bas); }); } return { k: o, r, n }; }
// Perdeyi koruyarak hız değiştirir (WSOLA)
function uzat(oc, { k, r, n }, h) { const W = Math.round(r * .04), Y = W >> 1, ara = Math.round(r * .012), N = Math.max(1, Math.ceil(n / h)), c = oc.createBuffer(k.length, N, r), pen = Float32Array.from({ length: W }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / W)), a = k[0]; const o = k.map((_, i) => c.getChannelData(i)); let on_ = 0; for (let y = 0, i = 0; y < N; y += Y, i++) { const he = Math.round(y * h); let en = he; if (i) { let m = -1e9; const dz = on_ + Y; for (let q = Math.max(0, he - ara); q <= he + ara; q += 4) { let t = 0; for (let j = 0; j < W; j += 8) t += (a[dz + j] || 0) * (a[q + j] || 0); if (t > m) { m = t; en = q; } } } on_ = en; k.forEach((d, z) => { const q = o[z]; for (let j = 0; j < W && y + j < N; j++) q[y + j] += (d[en + j] || 0) * (i || j > Y ? pen[j] : 1); }); } return c; }
export const gecisAdi = t => G.GECIS[t]?.[0] || t;
export { titrBilgi } from './titreme.js';
