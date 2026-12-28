// Çekirdek: proje verisi, geçmiş (geri al), kalıcı kayıt ve kurgu işlemleri. Arayüzden bağımsızdır.
export const $ = i => document.getElementById(i);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const uid = (o = 'k') => o + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const kis = (v, a, b) => Math.min(b, Math.max(a, v));
export const bekle = ms => new Promise(r => setTimeout(r, ms));
const dinleyici = {};
export const on = (o, f) => o.split(' ').forEach(x => (dinleyici[x] = dinleyici[x] || []).push(f));
export const emit = (o, v) => (dinleyici[o] || []).forEach(f => { try { f(v); } catch (e) { console.error(o, e); } });

export const ROL = { roportaj: 'Röportaj', detay: 'Detay', reklam: 'Reklam', grafik: 'Grafik / logo', ses: 'Müzik / ses', jenerik: 'Jenerik', diger: 'Diğer' };
export const OZ = { x: 0, y: 0, olcek: 100, don: 0, opak: 100, par: 100, kon: 100, doy: 100, ses: 100 };
export const yeniProje = (ad = 'Adsız proje') => ({
  v: 1, id: uid('p'), ad, w: 1080, h: 1920, fps: 25, zaman: Date.now(), onay: null,
  kunye: { isim: '', unvan: '', haber: '', haber2: '' },
  izler: [['y1', 'y', 'Yazı'], ['g1', 'g', 'Reklam / KJ'], ['g2', 'g', 'Logo'], ['v2', 'v', 'Detay'], ['v1', 'v', 'Röportaj'], ['a1', 'a', 'Röportaj sesi'], ['a2', 'a', 'Müzik / efekt']].map(([id, tur, ad]) => ({ id, tur, ad, kilit: false, gizli: false, sessiz: false })),
  klipler: [], isaretler: [], medya: [], giris: null, cikis: null,
  kaynaklar: Object.keys(ROL).filter(r => r !== 'diger').map(r => ({ id: 'k_' + r, ad: ROL[r], tur: 'yukle', rol: r })),
  ciktilar: [
    { id: 'c1', ad: 'Reels 9:16', w: 1080, h: 1920, fps: 25, kbps: 10000, ses: 192, kodek: 'avc', bicim: 'mp4', klasor: '', uyum: 'sigdir', acik: true },
    { id: 'c2', ad: 'YouTube 16:9', w: 1920, h: 1080, fps: 25, kbps: 12000, ses: 192, kodek: 'avc', bicim: 'mp4', klasor: '', uyum: 'bulanik', acik: false }]
});
export const S = { p: yeniProje(), sec: new Set(), t: 0, oynuyor: false, arac: 'sec', miknatis: true, gecmis: [], ileri: [], M: {}, kalici: true };

// ---- IndexedDB ----
let dbS;
const db = () => dbS ||= new Promise((ok, no) => { const r = indexedDB.open('metropol-studyo', 1); r.onupgradeneeded = () => ['proje', 'dosya', 'analiz', 'cikti', 'ayar'].forEach(s => r.result.createObjectStore(s)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('kilitli')); });
const bellek = {};
const idb = async (depo, kip, f) => { const d = await db(); return new Promise((ok, no) => { const x = d.transaction(depo, kip), q = f(x.objectStore(depo)); x.oncomplete = () => ok(q && q.result); x.onerror = x.onabort = () => no(x.error || q.error); }); };
export const depo = {
  al: async (s, k) => { try { const v = await idb(s, 'readonly', o => o.get(k)); return v ?? bellek[s + k]; } catch { return bellek[s + k]; } },
  koy: async (s, k, v) => { try { await idb(s, 'readwrite', o => o.put(v, k)); delete bellek[s + k]; return true; } catch (e) { bellek[s + k] = v; if (S.kalici) { S.kalici = false; emit('uyari', 'Tarayıcı kalıcı kayda izin vermiyor ya da disk dolu. Sayfayı kapatırsan bu proje kaybolur.'); } return false; } },
  sil: async (s, k) => { delete bellek[s + k]; try { await idb(s, 'readwrite', o => o.delete(k)); } catch { } },
  hepsi: async s => { try { return await idb(s, 'readonly', o => o.getAll()) || []; } catch { return Object.keys(bellek).filter(k => k.startsWith(s)).map(k => bellek[k]); } }
};
let kayitZ;
export const kaydet = () => { clearTimeout(kayitZ); emit('kayit', 'bekliyor'); kayitZ = setTimeout(kaydetSimdi, 500); };
export const kaydetSimdi = async () => { clearTimeout(kayitZ); S.p.zaman = Date.now(); const k = await depo.koy('proje', S.p.id, JSON.parse(JSON.stringify(S.p))); await depo.koy('ayar', 'son', S.p.id); emit('kayit', k ? 'tamam' : 'yok'); };

// ---- Geçmiş ----
const ALAN = ['w', 'h', 'fps', 'izler', 'klipler', 'isaretler', 'giris', 'cikis', 'kunye', 'onay'];
export const foto = () => JSON.stringify(Object.fromEntries(ALAN.map(a => [a, S.p[a]])));
export const fotoYukle = f => { Object.assign(S.p, JSON.parse(f)); S.sec = new Set([...S.sec].filter(klip)); };
export const gecmiseKoy = (ad, once, kim) => { S.gecmis.push({ ad, once, kim, z: Date.now() }); if (S.gecmis.length > 120) S.gecmis.shift(); S.ileri = []; };
// Elle dokunulan klipler işaretlenir; ajanlar bunları silmez, üstüne yazmaz
export const elIsaretle = once => { const e = new Map(JSON.parse(once).klipler.map(c => [c.id, JSON.stringify(c)])); S.p.klipler.forEach(c => { if (e.get(c.id) !== JSON.stringify(c)) c.el = 1; }); };
export function degistir(ad, f, kim) { if (S.mesgul && !kim) return emit('mesgul'); const o = foto(); const s = f(); if (foto() !== o) { if (!kim) elIsaretle(o); if (S.p.onay && !/onay/i.test(ad)) S.p.onay = null; gecmiseKoy(ad, o, kim); kaydet(); } emit('proje'); return s; }
export function geriAl() { if (S.mesgul) return emit('mesgul'); const g = S.gecmis.pop(); if (!g) return; S.ileri.push({ ...g, sonra: foto() }); fotoYukle(g.once); kaydet(); emit('proje'); }
export function yinele() { if (S.mesgul) return emit('mesgul'); const g = S.ileri.pop(); if (!g) return; S.gecmis.push(g); fotoYukle(g.sonra); kaydet(); emit('proje'); }

// ---- Sorgular ----
export const klip = id => S.p.klipler.find(c => c.id === id);
export const iz = id => S.p.izler.find(i => i.id === id);
export const med = id => S.p.medya.find(m => m.id === id);
export const son = c => c.s + c.d;
export const kare = t => Math.round(t * S.p.fps) / S.p.fps;
export const sure = (p = S.p) => p.klipler.reduce((m, c) => Math.max(m, c.s + c.d), 0);
export const secili = () => [...S.sec].map(klip).filter(Boolean);
export const izde = id => S.p.klipler.filter(c => c.iz === id).sort((a, b) => a.s - b.s);
export const tur = c => iz(c.iz)?.tur;
export const bagli = ids => { const l = new Set(ids); for (const i of ids) { const c = klip(i); if (c?.bag) S.p.klipler.forEach(k => k.bag === c.bag && l.add(k.id)); } return [...l]; };
export const tc = (t, fps = S.p.fps) => { const f = Math.max(0, Math.round(t * fps)), F = Math.round(fps), s = Math.floor(f / F), i = n => String(n).padStart(2, '0'); return `${i(Math.floor(s / 3600))}:${i(Math.floor(s / 60) % 60)}:${i(s % 60)}:${i(f % F)}`; };
export const tcOku = x => { const a = x.trim().replace(',', '.').split(':').map(Number); if (a.some(isNaN)) return null; if (a.length === 1) return a[0]; if (a.length === 4) return a[0] * 3600 + a[1] * 60 + a[2] + a[3] / S.p.fps; return a.reduce((t, n) => t * 60 + n, 0); };
export const sn = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
export const boyut = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1e3)) + ' KB';
// klip içi zamana göre özellik değeri (keyframe varsa ara değer)
export function deger(c, o, t) {
  const k = c.kf && c.kf[o]; if (!k || !k.length) return c.oz[o] ?? OZ[o];
  if (t <= k[0].t) return k[0].v; const l = k[k.length - 1]; if (t >= l.t) return l.v;
  let i = 1; while (k[i].t < t) i++; const a = k[i - 1], b = k[i]; let u = (t - a.t) / (b.t - a.t); if (a.e !== 'duz') u = u * u * (3 - 2 * u); return a.v + (b.v - a.v) * u;
}
export function kfKoy(c, o, t, v) { c.kf = c.kf || {}; const k = c.kf[o] = c.kf[o] || [], e = k.find(x => Math.abs(x.t - t) < .5 / S.p.fps); if (e) e.v = v; else { k.push({ t, v }); k.sort((a, b) => a.t - b.t); } }
export const kaynakT = (c, t) => c.ic + (t - c.s) * (c.hiz || 1);

// ---- Kurgu işlemleri (degistir() içinde çağrılır) ----
export const yeniKlip = o => ({ id: uid('c'), s: 0, d: 4, ic: 0, hiz: 1, oz: {}, kf: {}, sig: 'doldur', ...o });
export function oy(izId, a, b, haric = []) { // izde a-b aralığını boşaltır
  for (const c of izde(izId)) { if (haric.includes(c.id)) continue; const e = son(c); if (e <= a + 1e-4 || c.s >= b - 1e-4) continue;
    if (c.s >= a - 1e-4 && e <= b + 1e-4) S.p.klipler.splice(S.p.klipler.indexOf(c), 1);
    else if (c.s < a && e > b) { const y = bolSag(c, b); c.d = a - c.s; S.p.klipler.push(y); }
    else if (c.s < a) c.d = a - c.s; else basKirp(c, b); } }
export function basKirp(c, s) { const f = s - c.s; c.ic += f * (c.hiz || 1); c.d -= f; c.s = s; kfKaydir(c, -f); }
const kfKaydir = (c, f) => { for (const o in c.kf || {}) c.kf[o].forEach(k => k.t += f); };
function bolSag(c, t) { const y = JSON.parse(JSON.stringify(c)); y.id = uid('c'); const f = t - c.s; y.s = t; y.d = son(c) - t; y.ic = c.ic + f * (c.hiz || 1); kfKaydir(y, -f); delete y.gir; return y; }
export function yerlestir(c) { c.s = Math.max(0, kare(c.s)); c.d = Math.max(1 / S.p.fps, kare(c.d)); oy(c.iz, c.s, son(c), [c.id]); if (!S.p.klipler.includes(c)) S.p.klipler.push(c); return c; }
export function bol(t, ids) { t = kare(t); const yeni = {}; const l = ids ? bagli(ids).map(klip) : S.p.klipler.filter(c => !iz(c.iz).kilit);
  l.forEach(c => { if (!c || t <= c.s + 1e-3 || t >= son(c) - 1e-3) return; const y = bolSag(c, t); c.d = t - c.s; delete c.cik; if (c.bag) y.bag = yeni[c.bag] ||= uid('b'); S.p.klipler.push(y); }); }
export const sil = ids => { const l = bagli(ids); S.p.klipler = S.p.klipler.filter(c => !l.includes(c.id)); };
export function boslukKapat(izler, a, b) { izler.forEach(i => izde(i).forEach(c => { if (c.s >= b - 1e-3) c.s = kare(c.s - (b - a)); })); }
export function silKapat(ids) { const l = bagli(ids).map(klip).filter(Boolean); if (!l.length) return; const a = Math.min(...l.map(c => c.s)), b = Math.max(...l.map(son)), iz_ = [...new Set(l.map(c => c.iz))]; sil(ids); iz_.forEach(i => { if (izde(i).some(c => c.s < b - 1e-3 && son(c) > a + 1e-3)) return; boslukKapat([i], a, b); }); }
export function aralikKes(izler, a, b) { izler.forEach(i => { const l = izde(i); bolIz(i, a); bolIz(i, b); S.p.klipler = S.p.klipler.filter(c => c.iz !== i || c.s < a - 1e-3 || c.s >= b - 1e-3); boslukKapat([i], a, b); }); }
function bolIz(i, t) { t = kare(t); izde(i).forEach(c => { if (t > c.s + 1e-3 && t < son(c) - 1e-3) { const y = bolSag(c, t); c.d = t - c.s; S.p.klipler.push(y); } }); }
export const baglariYenile = (v, a) => izde(v).forEach(c => { const e = izde(a).find(k => k.mid === c.mid && Math.abs(k.s - c.s) < .01 && Math.abs(k.d - c.d) < .05); if (e) c.bag = e.bag = uid('b'); });
// medyayı ize koyar; videonun sesi varsa bağlı ses klibi açar
export function medyaKoy(m, izId, s, ek = {}, sesli = true) {
  const i = iz(izId), d = ek.d ?? (m.tur === 'resim' ? 5 : m.sure), ic = ek.ic || 0, bag = uid('b');
  if (i.tur === 'a') { if (!m.sesVar) return null; return yerlestir(yeniKlip({ iz: izId, tip: 'medya', mid: m.id, ad: m.ad, s, d, ic, ...ek })); }
  if (m.tur === 'ses') return null;
  const yatay = m.g && m.y && m.g / m.y > S.p.w / S.p.h * 1.35, c = yerlestir(yeniKlip({ iz: izId, tip: 'medya', mid: m.id, ad: m.ad, sig: m.tur === 'resim' && i.tur !== 'v' ? 'sigdir' : yatay ? 'bulanik' : 'doldur', s, d, ic, ...ek }));
  const a = sesli && m.sesVar && S.p.izler.find(x => x.tur === 'a' && !x.kilit); if (a && i.tur === 'v') { c.bag = bag; yerlestir(yeniKlip({ iz: a.id, tip: 'medya', mid: m.id, ad: m.ad, s, d, ic, bag })); }
  return c;
}
export const bosYer = (izId, s, d) => { for (const c of izde(izId)) if (s < son(c) - 1e-3 && s + d > c.s + 1e-3) s = son(c); return s; };
