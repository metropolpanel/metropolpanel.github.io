// Çekirdek: proje verisi, geçmiş (geri al), kalıcı kayıt ve kurgu işlemleri. Arayüzden bağımsızdır.
// Ayrı pencereler: bir panel başka pencereye alınınca belge ve pencere dinleyicileri orada da çalışır
export const PENC = new Map(); export let AB = document; const dinl = [], TUR = /^(pointer|mouse|click|dblclick|contextmenu|key|input|change|drag|drop|wheel|focus)/;
for (const [h, al] of [[document, p => p.d], [window, p => p.w]]) { const ek = h.addEventListener.bind(h), sil = h.removeEventListener.bind(h); h.addEventListener = (t, f, o) => { ek(t, f, o); if (!TUR.test(t) || o?.once) return; dinl.push([al, t, f, o]); PENC.forEach(p => al(p).addEventListener(t, f, o)); }; h.removeEventListener = (t, f, o) => { sil(t, f, o); const i = dinl.findIndex(q => q[0] === al && q[1] === t && q[2] === f); if (i >= 0) dinl.splice(i, 1); PENC.forEach(p => { try { al(p).removeEventListener(t, f, o); } catch { } }); }; }
export const pencBagla = p => dinl.forEach(([al, t, f, o]) => al(p).addEventListener(t, f, o)); for (const t of ['pointerdown', 'keydown', 'dragenter']) document.addEventListener(t, e => { AB = e.currentTarget; }, true); export const abSifirla = d => { if (AB === d) AB = document; };
export const $ = i => { let e = document.getElementById(i); if (!e) for (const p of PENC.values()) if (e = p.d.getElementById(i)) break; return e; }; export const buraya = e => { if (e.ownerDocument !== AB) AB.body.append(e); return e; };
// Ekran döngüsü: ana pencere tamamen örtülürse kareyi görünen ayrı pencere sürdürür
const don = []; let donN = 0; const donBas = () => { const t = ++donN; (gorunenP()?.w || window).requestAnimationFrame(() => { if (t !== donN) return; donBas(); for (const f of don) try { f(performance.now()); } catch (e) { console.error(e); } }); }; export const gorunenP = () => document.hidden ? [...PENC.values()].find(p => !p.w.closed && !p.d.hidden) : null; export const kareDon = f => { don.push(f); if (don.length === 1) donBas(); }; export const donYenile = donBas; document.addEventListener('visibilitychange', donBas);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// Çekimin kare hızına takılmadan uyan çıktı hızı: 60, 120 ve 240 → 30, 50 → 25, 48 → 24 (tam bölünür); 20, 45 gibi hızlar olduğu gibi kalır
export const fpsSec = f => { if (!(f > 0)) return 25; const y = [24, 25, 30, 48, 50, 60, 120, 240].map(s => [Math.abs(f - s) / s, s]).sort((a, b) => a[0] - b[0])[0]; return y[0] < .035 ? { 48: 24, 50: 25, 60: 30, 120: 30, 240: 30 }[y[1]] || y[1] : Math.min(60, Math.max(15, Math.round(f))); };
export const uid = (o = 'k') => o + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const kis = (v, a, b) => Math.min(b, Math.max(a, v));
export const bekle = ms => new Promise(r => setTimeout(r, ms));
const dinleyici = {};
export const on = (o, f) => o.split(' ').forEach(x => (dinleyici[x] = dinleyici[x] || []).push(f));
// Sabit parçalar (logo, KJ, konum, zemin, jenerik) her değişiklikten sonra, ekran çizilmeden önce yerine oturtulur
let sabitF = null; export const sabitAyarla = f => { sabitF = f; };
export const emit = (o, v) => (o === 'proje' && sabitF && sabitF(), dinleyici[o] || []).forEach(f => { try { f(v); } catch (e) { console.error(o, e); } });

export const ROL = { roportaj: 'Röportaj', detay: 'Detay', reklam: 'Reklam', grafik: 'Grafik / logo', ses: 'Müzik / ses', jenerik: 'Jenerik', diger: 'Diğer' };
export const OZ = { x: 0, y: 0, olcek: 100, don: 0, opak: 100, par: 100, kon: 100, doy: 100, ses: 100, pan: 0 };
export const yeniProje = (ad = 'Adsız proje') => ({
  v: 1, id: uid('p'), ad, w: 1080, h: 1920, fps: 25, zaman: Date.now(), onay: null,
  kunye: { isim: '', unvan: '', haber: '', haber2: '', konum: '', sirket: '' },
  izler: [['y1', 'y', 'Yazı'], ['g1', 'g', 'Reklam'], ['v2', 'v', 'Detay'], ['v1', 'v', 'Röportaj'], ['a1', 'a', 'Röportaj sesi'], ['a2', 'a', 'Müzik / efekt']].map(([id, tur, ad]) => ({ id, tur, ad, kilit: false, gizli: false, sessiz: false })),
  klipler: [], isaretler: [], medya: [], giris: null, cikis: null, dizi: 'ana', diziAd: 'Ana sekans', diziler: {}, anaSes: 100,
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
  sil: async (s, k) => { if (s === 'analiz' && !/_onz$/.test(k)) await depo.sil(s, k + '_onz'); delete bellek[s + k]; try { await idb(s, 'readwrite', o => o.delete(k)); } catch { } },
  hepsi: async s => { try { return await idb(s, 'readonly', o => o.getAll()) || []; } catch { return Object.keys(bellek).filter(k => k.startsWith(s)).map(k => bellek[k]); } }
};
let kayitZ;
export const kaydet = () => { clearTimeout(kayitZ); emit('kayit', 'bekliyor'); kayitZ = setTimeout(kaydetSimdi, 500); };
export const kaydetSimdi = async () => { clearTimeout(kayitZ); S.p.zaman = Date.now(); const y = JSON.parse(JSON.stringify(S.p)); if (S.adimOnce?.prj === S.p.id) Object.assign(y, JSON.parse(S.adimOnce.f), { kunye: y.kunye }); const k = await depo.koy('proje', S.p.id, y); await depo.koy('ayar', 'son', S.p.id); emit('kayit', k ? 'tamam' : 'yok'); };

// ---- Geçmiş ----
const DIZIA = ['w', 'h', 'fps', 'izler', 'klipler', 'isaretler', 'giris', 'cikis'], ALAN = [...DIZIA, 'kunye', 'onay', 'dizi', 'diziAd', 'diziler', 'anaSes'];
export const foto = () => JSON.stringify(Object.fromEntries(ALAN.map(a => [a, S.p[a]])));
export const fotoYukle = f => { Object.assign(S.p, JSON.parse(f)); S.sec = new Set([...S.sec].filter(klip)); };
export const gecmiseKoy = (ad, once, kim) => { S.gecmis.push({ ad, once, kim, z: Date.now() }); if (S.gecmis.length > 120) S.gecmis.shift(); S.ileri = []; };
// Elle dokunulan klipler işaretlenir; ajanlar bunları silmez, üstüne yazmaz
export const elIsaretle = once => { const e = new Map(JSON.parse(once).klipler.map(c => [c.id, JSON.stringify(c)])); S.p.klipler.forEach(c => { if (e.get(c.id) !== JSON.stringify(c)) c.el = 1; }); };
let kilit_ = () => false; export const kilitAyar = f => kilit_ = f;
export function degistir(ad, f, kim) { if (S.mesgul && !kim) return emit('mesgul'); if (!kim && kilit_()) return emit('canlikilit'); const o = foto(); const s = f(); if (foto() !== o) { if (!kim) elIsaretle(o); if (S.p.onay && !/onay/i.test(ad)) S.p.onay = null; gecmiseKoy(ad, o, kim); kaydet(); } emit('proje'); return s; }
export function geriAl() { if (S.mesgul) return emit('mesgul'); const g = S.gecmis.pop(); if (!g) return; S.ileri.push({ ...g, sonra: foto() }); if (g.medya) S.p.medya.push(...g.medya.filter(m => !med(m.id))); fotoYukle(g.once); kaydet(); emit('proje'); }
export function yinele() { if (S.mesgul) return emit('mesgul'); const g = S.ileri.pop(); if (!g) return; S.gecmis.push(g); if (g.medya) S.p.medya = S.p.medya.filter(m => !g.medya.some(q => q.id === m.id)); fotoYukle(g.sonra); kaydet(); emit('proje'); }

// Dosyayı projeden çıkarır ama hemen silmez: Geri al ile döner. Dosyanın kendisi proje kapanınca ya da stüdyo yeniden açılınca temizlenir
export async function medyaCikar(ids, ad = 'Dosya silindi') { if (S.mesgul) return emit('mesgul'); if (kilit_()) return emit('canlikilit'); const s = new Set(ids), once = foto(), l = S.p.medya.filter(m => s.has(m.id)), at = q => q.filter(c => !s.has(c.mid)); if (!l.length) return; S.p.klipler = at(S.p.klipler); S.p.diziler = Object.fromEntries(Object.entries(S.p.diziler).map(([k, d]) => [k, { ...d, klipler: at(d.klipler) }])); S.p.medya = S.p.medya.filter(m => !s.has(m.id)); S.p.onay = null; gecmiseKoy(ad, once); S.gecmis[S.gecmis.length - 1].medya = l; S.sec = new Set([...S.sec].filter(klip)); kaydet(); emit('proje'); emit('medya'); await depo.koy('ayar', 'cop', [...new Set([...(await depo.al('ayar', 'cop') || []), ...s])]); return true; }
export async function copBosalt() { const c = await depo.al('ayar', 'cop'); if (!c?.length) return; const l = await depo.hepsi('proje'), var_ = new Set([S.p, ...l].flatMap(p => (p.medya || []).map(m => m.id))); for (const i of c) if (!var_.has(i)) { await depo.sil('dosya', i); await depo.sil('analiz', i); } await depo.sil('ayar', 'cop'); }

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
export const esli = ids => { const l = new Set(ids); for (const i of ids) { const c = klip(i); if (c?.bag) S.p.klipler.forEach(k => k.bag === c.bag && l.add(k.id)); } return [...l]; }; // yalnız görüntü–ses bağı
// Bağ + grup: seçince birlikte seçilen klipler
export const bagli = ids => { const g = new Set(ids.map(i => klip(i)?.grup).filter(Boolean)); return esli([...ids, ...(g.size ? S.p.klipler.filter(c => g.has(c.grup)).map(c => c.id) : [])]); };
export const tc = (t, fps = S.p.fps) => { const f = Math.max(0, Math.round(t * fps)), F = Math.round(fps), s = Math.floor(f / F), i = n => String(n).padStart(2, '0'); return `${i(Math.floor(s / 3600))}:${i(Math.floor(s / 60) % 60)}:${i(s % 60)}:${i(f % F)}`; };
export const tcOku = x => { const a = x.trim().replace(',', '.').split(':').map(Number); if (a.some(isNaN)) return null; if (a.length === 1) return a[0]; if (a.length === 4) return a[0] * 3600 + a[1] * 60 + a[2] + a[3] / S.p.fps; return a.reduce((t, n) => t * 60 + n, 0); };
export const sn = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
export const boyut = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1e3)) + ' KB';
// klip içi zamana göre özellik değeri (keyframe varsa ara değer)
export function deger(c, o, t) {
  const k = c.kf && c.kf[o]; if (!k || !k.length) return c.oz[o] ?? OZ[o];
  if (t <= k[0].t) return k[0].v; const l = k[k.length - 1]; if (t >= l.t) return l.v;
  let i = 1; while (k[i].t < t) i++; const a = k[i - 1], b = k[i]; let u = (t - a.t) / (b.t - a.t); u = a.e === 'duz' ? u : a.e === 'sabit' ? 0 : a.e === 'hizlan' ? u * u : a.e === 'yavasla' ? 1 - (1 - u) ** 2 : u * u * (3 - 2 * u); return a.v + (b.v - a.v) * u;
}
export function kfKoy(c, o, t, v) { c.kf = c.kf || {}; const k = c.kf[o] = c.kf[o] || [], e = k.find(x => Math.abs(x.t - t) < .5 / S.p.fps); if (e) e.v = v; else { k.push({ t, v }); k.sort((a, b) => a.t - b.t); } }
export const kaynakT = (c, t) => c.dondur ?? c.ic + (t - c.s) * (c.hiz || 1);
// Klibin kaynağında kullanılabilecek toplam süre (resim, yazı, donmuş kare: sınırsız)
export const kaynakSure = c => { if (c.dondur != null) return Infinity; if (c.tip === 'dizi') { const d = diziAl(S.p, c.did); return d ? sure(d) : 0; } const m = med(c.mid); return m && m.tur !== 'resim' ? m.sure : Infinity; };

// ---- Diziler (nest) ---- Açık dizi S.p alanlarında durur, ötekiler S.p.diziler içinde bekler
const al_ = o => Object.fromEntries(DIZIA.map(a => [a, o[a]]));
export const diziAl = (p, id) => id === p.dizi ? p : p.diziler?.[id];
// Elle açılan sekanslar "s" ile, nestler "d" ile başlar
export const sekansMi = id => id === 'ana' || /^s/.test(id || '');
export const sekansKur = (ad, w, h, fps, kaynak) => { const id = uid('s'), d = kaynak ? kop(al_(kaynak)) : { w, h, fps, izler: kop(yeniProje().izler), klipler: [], isaretler: [], giris: null, cikis: null }; S.p.diziler = { ...S.p.diziler, [id]: { ad, ...d } }; return id; };
export const sekanslar = () => { const l = [S.p.dizi, ...Object.keys(S.p.diziler)]; return l.sort((a, b) => (b === 'ana') - (a === 'ana') || !sekansMi(a) - !sekansMi(b) || 0); };
export const diziAdi = id => ((id === S.p.dizi ? S.p.diziAd : S.p.diziler[id]?.ad) || '').replace(/^Ana dizi$/, 'Ana sekans');
export const tumKlipler = (p = S.p) => [p, ...Object.values(p.diziler || {})].flatMap(d => d.klipler);
export function diziAc(id) { const d = S.p.diziler[id]; if (!d || S.mesgul) return false; const y = { ...S.p.diziler }; delete y[id]; y[S.p.dizi] = { ad: S.p.diziAd, ...al_(S.p) }; Object.assign(S.p, al_(d), { dizi: id, diziAd: d.ad, diziler: y }); S.sec.clear(); S.t = 0; return true; }
// Bir dizi, hedef dizinin içinde (dolaylı da olsa) geçiyor mu? Sonsuz iç içe geçmeyi önler
export const icerir = (id, hedef) => id === hedef || (diziAl(S.p, id)?.klipler || []).some(c => c.tip === 'dizi' && icerir(c.did, hedef));
const kop = o => JSON.parse(JSON.stringify(o));
const bosIz = (tur, a, b) => { for (const i of S.p.izler.slice().reverse()) if (i.tur === tur && !i.kilit && !izde(i.id).some(c => c.s < b - 1e-3 && son(c) > a + 1e-3)) return i; return izAc(tur); };
export const izAc = (tur, ad) => { const n = S.p.izler.filter(i => i.tur === tur).length + 1, i = { id: uid(tur), tur, ad: ad || { v: 'Video ', a: 'Ses ', y: 'Grafik ', g: 'Grafik ' }[tur] + n, kilit: false, gizli: false, sessiz: false }; if (tur === 'a') S.p.izler.push(i); else S.p.izler.unshift(i); return i; };
export function nestYap(ids, ad) { const l = bagli(ids).map(klip).filter(c => c && !iz(c.iz).kilit); if (!l.length) return null; const a = Math.min(...l.map(c => c.s)), b = Math.max(...l.map(son)), id = uid('d'), g = l.filter(c => tur(c) !== 'a'), h = l.filter(c => tur(c) === 'a');
  const izl = S.p.izler.filter(i => l.some(c => c.iz === i.id)).map(i => ({ ...i, kilit: false, gizli: false, sessiz: false, solo: false })); if (!izl.some(i => i.tur !== 'a')) izl.unshift({ id: uid('v'), tur: 'v', ad: 'Video 1' }); if (!izl.some(i => i.tur === 'a')) izl.push({ id: uid('a'), tur: 'a', ad: 'Ses 1' });
  S.p.diziler = { ...S.p.diziler, [id]: { ad, w: S.p.w, h: S.p.h, fps: S.p.fps, izler: izl, klipler: l.map(c => { const k = kop(c); k.s = kare(c.s - a); return k; }), isaretler: [], giris: null, cikis: null } };
  S.p.klipler = S.p.klipler.filter(c => !l.includes(c)); const bag = g.length && h.length ? uid('b') : undefined, sec = [], koy = (liste, tr) => { const s = tr === 'a' ? S.p.izler.find(i => liste.some(c => c.iz === i.id)) : S.p.izler.slice().reverse().find(i => liste.some(c => c.iz === i.id)), z = izde(s.id).some(c => c.s < b - 1e-3 && son(c) > a + 1e-3) ? bosIz(tr === 'a' ? 'a' : 'v', a, b) : s; const c = yerlestir(yeniKlip({ iz: z.id, tip: 'dizi', did: id, ad, s: a, d: b - a, ...(bag ? { bag } : {}) })); sec.push(c.id); };
  if (g.length) koy(g, 'v'); if (h.length) koy(h, 'a'); S.sec = new Set(sec); return id; }
export function nestCoz(ids) { const n = bagli(ids).map(klip).filter(c => c?.tip === 'dizi'); S.sec.clear(); const bg = {}, ze = {}; for (const c of n) { const d = diziAl(S.p, c.did); if (!d) continue; const ses = tur(c) === 'a', hz = c.hiz || 1; S.p.klipler = S.p.klipler.filter(k => k !== c); const l = d.klipler.filter(k => (d.izler.find(i => i.id === k.iz)?.tur === 'a') === ses);
    for (const k0 of l) { const a = Math.max(k0.s, c.ic), b = Math.min(son(k0), c.ic + c.d * hz); if (b - a < 1e-3) continue; const k = kop(k0), f = a - k.s; k.id = uid('c'); k.ic += f * (k.hiz || 1); kfKaydir(k, -f); k.s = c.s + (a - c.ic) / hz; k.d = (b - a) / hz; k.hiz = (k.hiz || 1) * hz; for (const o in k.kf || {}) k.kf[o].forEach(q => q.t /= hz); if (k.bag) k.bag = bg[c.did + c.s + k.bag] ||= uid('b'); if (k.grup) k.grup = bg['g' + c.did + c.s + k.grup] ||= uid('g');
      const it = d.izler.find(i => i.id === k0.iz), z = iz(k.iz), bos = i => !izde(i).some(q => q.s < son(k) - 1e-3 && son(q) > k.s + 1e-3); if (!z || z.kilit || !bos(z.id)) { const e = ze[k0.iz]; k.iz = e && bos(e) ? e : ze[k0.iz] = bosIz(it.tur, k.s, son(k)).id; } yerlestir(k); S.sec.add(k.id); } } }
export const diziTemizle = () => { const k = new Set(['ana', S.p.dizi]), gez = d => (d?.klipler || []).forEach(c => { if (c.tip === 'dizi' && !k.has(c.did)) { k.add(c.did); gez(diziAl(S.p, c.did)); } }); [...k].forEach(i => gez(diziAl(S.p, i))); return Object.keys(S.p.diziler).filter(i => !k.has(i)); };

// ---- Kurgu işlemleri (degistir() içinde çağrılır) ----
export const yeniKlip = o => ({ id: uid('c'), s: 0, d: 4, ic: 0, hiz: 1, oz: {}, kf: {}, sig: 'doldur', ...o });
export function oy(izId, a, b, haric = []) { // izde a-b aralığını boşaltır
  for (const c of izde(izId)) { if (haric.includes(c.id)) continue; const e = son(c); if (e <= a + 1e-4 || c.s >= b - 1e-4) continue;
    if (c.s >= a - 1e-4 && e <= b + 1e-4) S.p.klipler.splice(S.p.klipler.indexOf(c), 1);
    else if (c.s < a && e > b) { const y = bolSag(c, b); c.d = a - c.s; S.p.klipler.push(y); }
    else if (c.s < a) c.d = a - c.s; else basKirp(c, b); } }
export function basKirp(c, s) { const f = s - c.s; c.ic += f * (c.hiz || 1); c.d -= f; c.s = s; kfKaydir(c, -f); }
const kfKaydir = (c, f) => { for (const o in c.kf || {}) c.kf[o].forEach(k => k.t += f); };
function bolSag(c, t) { const y = JSON.parse(JSON.stringify(c)); y.id = uid('c'); const f = t - c.s; y.s = t; y.d = son(c) - t; y.ic = c.ic + f * (c.hiz || 1); kfKaydir(y, -f); delete y.gir; delete y.ajan; return y; }
export function yerlestir(c) { c.s = Math.max(0, kare(c.s)); c.d = Math.max(1 / S.p.fps, kare(c.d)); oy(c.iz, c.s, son(c), [c.id]); if (!S.p.klipler.includes(c)) S.p.klipler.push(c); return c; }
export function bol(t, ids) { t = kare(t); const yeni = {}; const l = ids ? esli(ids).map(klip) : S.p.klipler.filter(c => !iz(c.iz).kilit);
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

// ---- Premiere tarzı düzenleme işlemleri ----
const acikIz = () => S.p.izler.filter(i => !i.kilit).map(i => i.id);
// a anından sonrasını tüm kilitsiz izlerde f saniye kaydırır (ripple)
export const dalga = (a, f, haric = []) => S.p.klipler.forEach(c => { if (!haric.includes(c.id) && !iz(c.iz).kilit && c.s >= a - 1e-3) c.s = kare(Math.max(0, c.s + f)); });
export function kaldirAralik(a, b, kapat) { for (const i of acikIz()) { bolIz(i, a); bolIz(i, b); } const z = new Set(acikIz()); S.p.klipler = S.p.klipler.filter(c => !z.has(c.iz) || c.s < a - 1e-3 || c.s >= b - 1e-3); if (kapat) { dalga(b, a - b); S.p.isaretler.forEach(i => { if (i.t >= b) i.t -= b - a; }); } }
// Araya yer açar: t anında bütün kilitsiz izleri böler, sonrasını d kadar iter
export const yerAc = (t, d) => { t = kare(t); S.p.izler.filter(i => !i.kilit && /[va]/.test(i.tur)).forEach(i => bolIz(i.id, t)); dalga(t, d); };
export const ustundeki = (t, izId) => S.p.klipler.filter(c => (!izId || c.iz === izId) && t >= c.s - 1e-4 && t < son(c) - 1e-4);
export function ripKirp(yon, t) { t = kare(t); const sec = secili().filter(c => t > c.s + 1e-3 && t < son(c) - 1e-3), l = (sec.length ? esli(sec.map(c => c.id)).map(klip) : ustundeki(t).filter(c => /^(v|a)$/.test(tur(c)) && t > c.s + 1e-3)).filter(c => !iz(c.iz).kilit); if (!l.length) return false; const ana = l.find(c => tur(c) === 'v') || l[0], a = yon < 0 ? ana.s : t, b = yon < 0 ? t : son(ana); aralikRipple(new Set(l.map(c => c.iz)), a, b); return a; }
// Yalnız verilen izlerden a-b arasını keser; öteki izler eş zamanlı kayar. Reklam gibi art arda dizili grafikler yer yoksa kısalmaz, yerinde kalır
export function aralikRipple(izler, a, b) { const f = b - a; for (const i of izler) { bolIz(i, a); bolIz(i, b); } S.p.klipler = S.p.klipler.filter(c => !izler.has(c.iz) || c.s < a - 1e-3 || c.s >= b - 1e-3);
  for (const z of S.p.izler) { if (z.kilit) continue; const l = izde(z.id), i = l.findIndex(c => c.s >= b - 1e-3); if (i < 0) continue; const o = l[i - 1], bos = l[i].s - (o ? son(o) : 0); if (!izler.has(z.id) && bos < f - 1e-3) { if (z.tur === 'g' || z.tur === 'y') continue; if (o) o.d = Math.max(1 / S.p.fps, l[i].s - f - o.s); } l.slice(i).forEach(c => c.s = kare(Math.max(0, c.s - f))); } S.p.isaretler.forEach(i => { if (i.t >= b) i.t -= f; }); }
