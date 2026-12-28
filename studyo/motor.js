// Motor: medya çözümleme, önizleme, kare çizimi ve gerçek dışa aktarma (WebCodecs + Mediabunny)
import * as MB from './mediabunny.js';
import { S, on, emit, med, klip, iz, son, deger, kaynakT, sure, depo, uid, kis, OZ, ROL } from './cekirdek.js';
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
  await depo.koy('dosya', m.id, dosya); S.p.medya.push(m); emit('medya'); coz(m); return m;
}
const resim = r => new Promise((ok, no) => { const i = new Image(); i.onload = () => { r.img = i; ok(i); }; i.onerror = () => no(new Error('resim açılamadı')); i.src = r.url; });
export async function medyaHazirla() { // proje açılınca dosyaları depodan bağlar
  await Promise.all(S.p.medya.map(async m => { if (S.M[m.id]?.blob) return; const b = await depo.al('dosya', m.id); if (!b) { S.M[m.id] = { yok: true }; return; } const r = S.M[m.id] = { blob: b, url: URL.createObjectURL(b) };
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
function medyaCiz(x, W, H, c, k) { const [g, y] = kaynakBoyut(k); if (!g) return; const kt = c.kutu; if (kt) return x.drawImage(k, kt.x * W / 1080, kt.y * H / 1920, kt.w * W / 1080, kt.h * H / 1920);
  const d = Math.max(W / g, H / y), s = Math.min(W / g, H / y); if (c.sig === 'bulanik') { bul = bul || document.createElement('canvas'); bul.width = 54; bul.height = Math.round(54 * H / W); const b = bul.getContext('2d'), q = Math.max(54 / g, bul.height / y); b.drawImage(k, 27 - g * q / 2, bul.height / 2 - y * q / 2, g * q, y * q); x.imageSmoothingQuality = 'high'; if (filtreVar) { const f = x.filter; x.filter = `blur(${W / 40}px) brightness(.6)`; x.drawImage(bul, -W * .06, -H * .06, W * 1.12, H * 1.12); x.filter = f; } else { x.drawImage(bul, 0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, 0, W, H); } }
  const o = c.sig === 'doldur' ? d : s; x.drawImage(k, W / 2 - g * o / 2, H / 2 - y * o / 2, g * o, y * o); }
export const onceki = c => S.p.klipler.find(k => k.iz === c.iz && k !== c && Math.abs(son(k) - c.s) < .02);
// t anında görünen klipler; geçişte önceki klip de (hayalet) döner
export function gorunen(p, t) { const l = []; for (let i = p.izler.length - 1; i >= 0; i--) { const z = p.izler[i]; if (z.tur === 'a' || z.gizli) continue; for (const c of p.klipler) if (c.iz === z.id && t >= c.s - 1e-5 && t < c.s + c.d - 1e-5) { if (c.gir && t < c.s + c.gir.d && c.gir.tur !== 'karart') { const o = p.klipler.find(k => k.iz === c.iz && k !== c && Math.abs(k.s + k.d - c.s) < .02); if (o) l.push([o, 1]); } l.push([c, 0]); } } return l; }
export function kareCiz(x, W, H, t, p, al) {
  x.save(); x.globalAlpha = 1; if (filtreVar) x.filter = 'none'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  for (const [c, h] of gorunen(p, t)) { const l = t - c.s, k = c.tip === 'medya' ? al(c, kaynakT(c, t)) : 1; if (!k) continue; x.save(); let a = deger(c, 'opak', l) / 100; const g = c.gir, G = c.cik;
    if (!h && g && l < g.d) { const u = kis(l / g.d, 0, 1), e = u * u * (3 - 2 * u); if (g.tur === 'capraz' || g.tur === 'karart') a *= e; else if (g.tur === 'sil') { x.beginPath(); x.rect(0, 0, W * e, H); x.clip(); } else if (g.tur === 'kaydir') x.translate(W * (1 - e), 0); }
    if (!h && G && l > c.d - G.d) a *= kis((c.d - l) / G.d, 0, 1);
    x.globalAlpha = kis(a, 0, 1); const o = deger(c, 'olcek', l) / 100, r = deger(c, 'don', l), dx = deger(c, 'x', l) * W / p.w, dy = deger(c, 'y', l) * H / p.h; if (o !== 1 || r || dx || dy) { x.translate(W / 2 + dx, H / 2 + dy); x.rotate(r * Math.PI / 180); x.scale(o, o); x.translate(-W / 2, -H / 2); }
    if (filtreVar) { const b = deger(c, 'par', l), n = deger(c, 'kon', l), s = deger(c, 'doy', l); if (b !== 100 || n !== 100 || s !== 100) x.filter = `brightness(${b}%) contrast(${n}%) saturate(${s}%)`; }
    try { c.tip === 'medya' ? medyaCiz(x, W, H, c, k) : c.tip === 'kj' ? kjCiz(x, W, H, c) : c.tip === 'inf' ? infCiz(x, W, H, c, l) : yaziCiz(x, W, H, c); } catch (e) { console.warn(e); } x.restore(); }
  x.restore();
}

// ---- Önizleme oynatıcı ----
let tuval = [], kirli = true, bas = 0, basT = 0, ac, analiz, ana; const havuz = new Map(); export const oynat = { hiz: 1, dongu: false, kalite: .5, seviye: [-60, -60] };
export const tuvalBagla = c => { tuval.push(c); boyutla(); }; export const kirlet = () => { kirli = true; };
export const boyutla = () => { tuval.forEach(c => { const w = Math.round(S.p.w * oynat.kalite), h = Math.round(S.p.h * oynat.kalite); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }); kirlet(); };
const sesAc = () => { if (!ac) { ac = new AudioContext(); ana = ac.createGain(); ana.channelCount = 2; ana.channelCountMode = 'explicit'; analiz = [ac.createAnalyser(), ac.createAnalyser()]; const s = ac.createChannelSplitter(2); ana.connect(ac.destination); ana.connect(s); analiz.forEach((a, i) => { a.fftSize = 1024; s.connect(a, i); }); } ac.resume(); };
function eleman(c, ses) { const a = c.id; let e = havuz.get(a); if (e && e.mid === c.mid) return e; const r = S.M[c.mid]; if (!r?.url) return null; if (e) birak(a); const el = document.createElement(ses ? 'audio' : 'video'); el.preload = 'auto'; el.playsInline = true; el.muted = !ses; el.src = r.url; el.preservesPitch = false; e = { el, mid: c.mid, ses }; el.addEventListener('seeked', kirlet); el.addEventListener('loadeddata', () => { e.hedef = null; kirlet(); }); if (ses && ac) { try { e.g = ac.createGain(); ac.createMediaElementSource(el).connect(e.g).connect(ana); } catch { } } havuz.set(a, e); return e; }
const birak = a => { const e = havuz.get(a); if (!e) return; e.el.pause(); e.g?.disconnect(); e.el.removeAttribute('src'); e.el.load(); havuz.delete(a); };
export const havuzBosalt = () => [...havuz.keys()].forEach(birak);
export const sesDuzey = (c, l) => { let v = deger(c, 'ses', l) / 100; if (c.gir && l < c.gir.d) v *= l / c.gir.d; if (c.cik && l > c.d - c.cik.d) v *= Math.max(0, (c.d - l) / c.cik.d); return v; };
function esle(t) { const gerek = new Set(), oy = S.oynuyor; const kur = (c, ses, x) => { const e = eleman(c, ses); if (!e) return; gerek.add(c.id); const h = Math.max(0, kaynakT(c, Math.max(t, c.s))), aktif = x || t >= c.s && t < son(c), el = e.el; el.playbackRate = kis((c.hiz || 1) * oynat.hiz, .1, 8);
    if (oy && aktif) { if (Math.abs(el.currentTime - h) > (ses ? .12 : .2)) el.currentTime = h; if (el.paused) el.play().catch(() => { }); if (e.g) e.g.gain.value = Math.min(4, sesDuzey(c, t - c.s)); } else { if (!el.paused) el.pause(); if (e.hedef !== h && el.readyState >= 1) { e.hedef = h; if (Math.abs(el.currentTime - h) > .004) el.currentTime = h; } } };
  gorunen(S.p, t).forEach(([c, x]) => c.tip === 'medya' && med(c.mid)?.tur === 'video' && kur(c, false, x));
  for (const c of S.p.klipler) { if (c.tip !== 'medya') continue; const z = iz(c.iz), yakin = c.s > t && c.s < t + 1.6; if (z.tur === 'a') { if (oy && !z.sessiz && (t >= c.s && t < son(c) || yakin)) kur(c, true); } else if (!z.gizli && oy && yakin && med(c.mid)?.tur === 'video') kur(c, false); }
  for (const a of [...havuz.keys()]) if (!gerek.has(a)) { const c = klip(a); if (!c || oy || Math.abs(c.s - t) > 20 || havuz.size > 8) birak(a); else if (!havuz.get(a).el.paused) havuz.get(a).el.pause(); } }
const onKare = c => { const m = med(c.mid); if (m?.tur === 'resim') return S.M[c.mid]?.img; const e = havuz.get(c.id); return e && e.el.readyState >= 2 ? e.el : null; };
export function git(t, y) { S.t = kis(t, 0, Math.max(sure(), t)); if (S.oynuyor) { bas = performance.now(); basT = S.t; } kirlet(); emit('zaman', y); }
export function oynaDur(z) { const o = z ?? !S.oynuyor; if (o) { sesAc(); if (S.t >= sure() - .05) S.t = 0; bas = performance.now(); basT = S.t; } S.oynuyor = o; kirlet(); emit('oynat'); }
const dizi = new Float32Array(1024);
function dongu(n) { requestAnimationFrame(dongu); if (document.hidden) return; if (S.oynuyor) { S.t = basT + (n - bas) / 1000 * oynat.hiz; const a = oynat.dongu ? S.p.giris ?? 0 : 0, b = oynat.dongu && S.p.cikis || sure(); if (S.t >= b) { if (oynat.dongu) git(a); else { S.t = b; oynaDur(false); } } emit('zaman'); kirli = true;
    if (analiz) oynat.seviye = analiz.map(x => { x.getFloatTimeDomainData(dizi); let m = 0; for (const v of dizi) m = Math.max(m, Math.abs(v)); return 20 * Math.log10(m + 1e-4); }); }
  if (!kirli) return; kirli = false; esle(S.t); for (const c of tuval) if (c.offsetParent) { kareCiz(c.getContext('2d'), c.width, c.height, S.t, S.p, onKare); emit('cizildi', c); } }
requestAnimationFrame(dongu); on('proje medya', kirlet); setInterval(() => { if (!S.oynuyor && [...havuz.values()].some(e => e.el.readyState < 2)) kirlet(); }, 300);
document.addEventListener('visibilitychange', () => document.hidden && S.oynuyor && oynaDur(false));

// ---- Dışa aktarma ----
export const KODEK = { avc: 'H.264', hevc: 'H.265 (HEVC)', av1: 'AV1', vp9: 'VP9', vp8: 'VP8' }, BICIM = { mp4: ['avc', 'hevc', 'av1', 'vp9'], mov: ['avc', 'hevc'], webm: ['vp9', 'av1', 'vp8'], wav: [] };
export const kodekVar = async o => { try { return o.bicim === 'wav' || typeof VideoEncoder !== 'undefined' && await MB.canEncodeVideo(o.kodek, { width: o.w, height: o.h, bitrate: o.kbps * 1000 }); } catch { return false; } };
const cift = n => Math.max(2, Math.round(n / 2) * 2);
export async function* disaAktar(o, p) { // p: projenin o anki kopyası
  if (o.bicim !== 'wav' && !await kodekVar(o)) throw new Error(`Bu cihaz ${KODEK[o.kodek]} ile ${o.w}×${o.h} çıktı üretemiyor. Başka kodek ya da çözünürlük seç.`);
  const A = p.giris ?? 0, B = Math.min(p.cikis ?? 1e9, sure(p)), D = B - A; if (!(D > .04)) throw new Error('Zaman çizelgesi boş, aktarılacak bir şey yok.');
  const eksik = p.klipler.filter(c => c.tip === 'medya' && !S.M[c.mid]?.blob && c.s < B && son(c) > A); if (eksik.length) throw new Error('Medya dosyası eksik: ' + eksik[0].ad);
  const F = { mp4: () => new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), mov: () => new MB.MovOutputFormat({ fastStart: 'in-memory' }), webm: () => new MB.WebMOutputFormat(), wav: () => new MB.WavOutputFormat() }[o.bicim](), hedef = new MB.BufferTarget(), out = new MB.Output({ format: F, target: hedef });
  const W = cift(o.w), H = cift(o.h), tv = document.createElement('canvas'), x = tv.getContext('2d', { alpha: false }); tv.width = W; tv.height = H; const ayni = Math.abs(W / H - p.w / p.h) < .01, ara = ayni ? tv : document.createElement('canvas'); if (!ayni) { const k = Math.min(1, Math.max(W / p.w, H / p.h)); ara.width = cift(p.w * k); ara.height = cift(p.h * k); }
  let vs, as; if (o.bicim !== 'wav') { vs = new MB.CanvasSource(tv, { codec: o.kodek, bitrate: o.kbps * 1000, keyFrameInterval: 2 }); out.addVideoTrack(vs, { frameRate: o.fps }); }
  const sesler = p.klipler.filter(c => c.tip === 'medya' && p.izler.find(i => i.id === c.iz)?.tur === 'a' && !p.izler.find(i => i.id === c.iz).sessiz && c.s < B && c.s + c.d > A);
  let sk = o.bicim === 'wav' ? 'pcm-s16' : await MB.getFirstEncodableAudioCodec(o.bicim === 'webm' ? ['opus', 'vorbis'] : ['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: o.ses * 1000 });
  if (o.bicim === 'wav' && !sesler.length) throw new Error('Projede ses yok.'); if (sesler.length && !sk) throw new Error('Bu tarayıcı ses kodlayamıyor.'); if (sesler.length) { as = new MB.AudioBufferSource(o.bicim === 'wav' ? { codec: sk } : { codec: sk, bitrate: o.ses * 1000 }); out.addAudioTrack(as); }
  const G = new Map(), gir = async id => { if (!G.has(id)) G.set(id, girdi(S.M[id].blob)); return G.get(id); }, akis = new Map(), FD = 1 / o.fps, N = Math.max(1, Math.round(D * o.fps)); let bitti = false;
  try {
    await out.start();
    const kareAl = async t => { const l = gorunen(p, t), al = new Map(); for (const [c] of l) { if (c.tip !== 'medya') continue; const m = p.medya.find(q => q.id === c.mid); if (m.tur === 'resim') { al.set(c.id, S.M[c.mid].img); continue; } let a = akis.get(c.id); if (!a) { const tr = await (await gir(c.mid)).getPrimaryVideoTrack(), bs = t; const kg = c.kutu || c.oz.olcek > 100 || c.kf?.olcek ? undefined : Math.min(m.g, Math.ceil(Math.max(ara.width, ara.height * m.g / m.y))); a = { it: new MB.CanvasSink(tr, { width: kg, poolSize: 3, alpha: !!c.kutu }).canvasesAtTimestamps((function* () { const sonr = p.klipler.find(k => k.iz === c.iz && k !== c && k.gir && Math.abs(k.s - c.s - c.d) < .02), bit = c.s + c.d + (sonr ? sonr.gir.d : 0), n = Math.ceil((Math.min(bit, B) - bs) * o.fps) + 2; for (let i = 0; i < n; i++) yield Math.min(Math.max(0, kaynakT(c, bs + i * FD)), Math.max(0, m.sure - .001)); })()) }; akis.set(c.id, a); } const w = (await a.it.next()).value; if (w) a.son = w.canvas; al.set(c.id, a.son); }
      for (const [id, a] of akis) if (!al.has(id)) { await a.it.return(); akis.delete(id); } kareCiz(ara.getContext('2d'), ara.width, ara.height, t, p, c => al.get(c.id)); if (!ayni) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); medyaCiz(x, W, H, { sig: o.uyum }, ara); } };
    const PAR = 10; for (let b = 0; b < D; b += PAR) { const bs = A + b, bt = Math.min(B, bs + PAR);
      if (as) { const oc = new OfflineAudioContext(2, Math.max(1, Math.round((bt - bs) * 48000)), 48000); for (const c of sesler) { const a = Math.max(bs, c.s), e = Math.min(bt, c.s + c.d); if (e <= a) continue; const h = c.hiz || 1, g = oc.createGain(); g.connect(oc.destination); const degisir = c.gir || c.cik || c.kf?.ses?.length; g.gain.setValueAtTime(sesDuzey(c, a - c.s), a - bs); if (degisir) for (let t = a; t < e; t += .02) g.gain.linearRampToValueAtTime(sesDuzey(c, t - c.s), t - bs); const tr = await (await gir(c.mid)).getPrimaryAudioTrack();
          for await (const w of new MB.AudioBufferSink(tr).buffers(kaynakT(c, a), kaynakT(c, e))) { const s = oc.createBufferSource(); s.buffer = w.buffer; s.playbackRate.value = h; s.connect(g); const z = c.s + (w.timestamp - c.ic) / h, kay = Math.max(0, a - z), kalan = Math.min(w.duration / h, e - z) - kay; if (kalan > 0) s.start(Math.max(0, z - bs), kay * h, kalan * h); } } await as.add(await oc.startRendering()); }
      if (vs) for (let i = Math.round(b * o.fps); i < Math.min(N, Math.round((bt - A) * o.fps)); i++) { await kareAl(A + i * FD); await vs.add(i * FD, FD); if (i % 4 === 0) yield { y: i / N * .97, a: `Kare ${i} / ${N}`, kare: i % 24 === 0 ? tv : null }; } else yield { y: (bt - A) / D * .97, a: 'Ses işleniyor' }; }
    yield { y: .98, a: 'Dosya yazılıyor' }; await out.finalize(); bitti = true;
    const son_ = new Blob([hedef.buffer], { type: o.bicim === 'wav' ? 'audio/wav' : 'video/' + (o.bicim === 'mov' ? 'quicktime' : o.bicim) }); son_.opus = as && o.bicim !== 'webm' && sk === 'opus'; return son_;
  } finally { for (const a of akis.values()) a.it.return().catch(() => { }); G.forEach(g => g.dispose?.()); if (!bitti) out.cancel().catch(() => { }); }
}
export async function kareResmi() { const c = document.createElement('canvas'); c.width = S.p.w; c.height = S.p.h; kareCiz(c.getContext('2d'), c.width, c.height, S.t, S.p, onKare); return new Promise(o => c.toBlob(o, 'image/jpeg', .93)); }
export async function isikOlc(c) { const m = med(c.mid), g = girdi(S.M[c.mid].blob), tr = await g.getPrimaryVideoTrack(), cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true }); cv.width = 32; cv.height = 32; let L = [], n = 0; for await (const w of new MB.CanvasSink(tr, { width: 64 }).canvasesAtTimestamps([.15, .5, .85].map(u => Math.min(m.sure - .05, c.ic + c.d * (c.hiz || 1) * u)))) { if (!w) continue; x.drawImage(w.canvas, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data; for (let i = 0; i < d.length; i += 4) L.push(.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]); n++; } g.dispose?.(); if (!n) return null; L.sort((a, b) => a - b); return { ort: L.reduce((a, b) => a + b) / L.length, alt: L[Math.floor(L.length * .05)], ust: L[Math.floor(L.length * .95)] }; }
