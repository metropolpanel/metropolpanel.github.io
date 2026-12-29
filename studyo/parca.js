// Hazır parçalar: logo, reklam, KJ, konum, alt karartma, ışık geçişi, jenerik. Ajanlar da "Ekle" düğmesi de aynı kuralları buradan kullanır.
import * as C from './cekirdek.js';
import * as M from './motor.js';
import * as P from './pc.js';
const { S, med, izde, son, kare, uid } = C;
export const anaSon = () => sonP(S.p, med);
const ILK = (id, tur) => C.iz(id) || S.p.izler.find(i => i.tur === tur) || (() => { throw new Error('Uygun iz yok'); })();
export const ANA = () => ILK('v1', 'v'), SES = () => ILK('a1', 'a'), DET = () => ILK('v2', 'v'), GR = () => ILK('g1', 'g');
export const reklamlar = () => izde('g1').filter(c => med(c.mid)?.rol === 'reklam');
export const reklamSon = () => reklamlar().reduce((m, c) => Math.max(m, son(c)), 0);
// Ek katmanlar yalnız gerektiğinde açılır, çizelge boş satırlarla dolmaz
const EK = { gl: ['Işık geçişi', 'v2', 0], g2: ['Logo', 'g1', 1] };
export function izKur(id) { let i = C.iz(id); if (i) return i; const [ad, ref, f] = EK[id], n = S.p.izler.findIndex(x => x.id === ref); i = { id, tur: 'g', ad, kilit: false, gizli: false, sessiz: false }; S.p.izler.splice(n < 0 ? 0 : n + f, 0, i); return i; }
export const bandi = m => m.kutu || { x: 0, y: 1390, w: 1080, h: Math.round(1080 * m.y / m.g) };
const koy = (iz, o) => { S.p.klipler = S.p.klipler.filter(c => c.iz !== iz.id); return C.yerlestir(C.yeniKlip({ iz: iz.id, ...o })); };
const gerek = () => anaSon() || (() => { throw new Error('Önce röportajı çizelgeye koy.'); })();

// ---- Reklam kuralları (PC'deki reklam döngüsü ve panelle aynı) ----
const DUZ = { ı: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a' };
export const sade = s => String(s || '').normalize('NFC').toLocaleLowerCase('tr').replace(/[ışğüöçâ]/g, h => DUZ[h]);
export const izAd = s => sade(s).replace(/(\.(mov|mp4|webm))+$/, '').replace(/metropol tv ornek|\breklam\b/g, '').replace(/reklam|mp4/g, '').replace(/[^a-z0-9]/g, '');
export const kuyumcuMu = r => r.kategori === 'kuyumcu' || /kuyum|mucevher|sarraf|pirlanta|atasay|usakli|basbug|lekesiz/.test(sade(r.ad || r.dosya || r.firma));
const grup = r => { const a = izAd(r.dosya || r.ad || ''), g = []; if (kuyumcuMu(r)) g.push('kuyumcu'); if (/^(katman|cwener)/.test(a)) g.push('enerji'); if (/^(ozata|lavi)/.test(a)) g.push('ozata'); if (/^(ebrutolun|derviskucuk)/.test(a)) g.push('ebru'); if (/^(sehzade|realbroker)/.test(a)) g.push('emlak'); return g; };
const GENEL = new Set('reklam reklami metropol tv ornek sm tekstil group grup holding kimya gida celik sigorta gayrimenkul mucevher sarrafiye kuyumculuk pirlanta energy enerji real broker home otocam kompresor jenerator okullari okul vakfi vakif vinc atik ltd sti as san tic time english box coton istek bahar doviz'.split(' ')), TAKMA = { pev: ['pev', 'pamukkale egitim vakfi'], 'english time': ['english time'], 'real broker': ['real broker'], 'coton box': ['coton box', 'cotton box'], 'istek okullari': ['istek okullari', 'istek okulu', 'istek koleji'], 'bahar tekstil': ['bahar tekstil'], 'as jenerator': ['as jenerator'], 'cw energy denizlift': ['cw energy', 'cw enerji', 'denizlift'], 'begen al': ['begen al', 'begenal'], 'begenal tekstil': ['begen al', 'begenal'] };
const kelime = s => ' ' + sade(s).replace(/['’`´]\S*/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const kendi = (r, k) => { const u = kelime(k.unvan), n = kelime(k.isim); if (!u.trim() && !n.trim()) return false; const a = kelime(r.firma || (r.dosya || r.ad || '').replace(/\.\w+$/, '')).trim().split(' ').filter(q => q.length > 1 && !/^\d+$/.test(q)), t = a.filter(q => q !== 'reklam' && q !== 'sm').join(' '); if (TAKMA[t]) return TAKMA[t].some(x => u.includes(` ${x} `)); const o = a.filter(q => !GENEL.has(q)); if (!o.length) return false; const b = ` ${o.join(' ')} `; return u.includes(b) || o.length > 1 && (n.includes(b) || u.includes(` ${o.join('')} `)); };
const SEKTOR = [['tekstil', /tekstil|konfeksiyon|havlu|iplik|bornoz|ev tekstili|dokuma/], ['enerji', /enerji|energy|solar|gunes panel/], ['kuyumcu', /kuyum|mucevher|sarraf|pirlanta|altin(?!basak| bas)/]];
// Reklam bu videoya neden giremez? Girebiliyorsa boş döner. l: videoda olan reklamlar
export function engel(r, l = reklamlar().map(c => med(c.mid)), kal = anaSon() - reklamSon()) { const k = S.p.kunye, u = sade(k.unvan + ' ' + (k.isim || '')); if (l.length >= 3) return 'Bir videoda en çok 3 reklam olur'; if (kendi(r, k)) return 'Konuğun kendi firması'; for (const [s, q] of SEKTOR) if ((r.kategori === s || s === 'kuyumcu' && kuyumcuMu(r)) && q.test(u)) return 'Konukla aynı sektör'; if (l.some(x => x === r || izAd(x.ad || x.dosya) === izAd(r.ad || r.dosya))) return 'Zaten videoda'; const g = grup(r), c = l.find(x => grup(x).some(q => g.includes(q))); if (c) return `${c.firma || c.ad} ile aynı videoda olmaz`; if (+r.sure > kal + .02) return 'Kalan süreye sığmıyor'; return ''; }
// Panel sırası, PC montajıyla aynı (_reklam_sec): önceliği olan, sonra bu ay en az giren, sonra bu turda en az kullanılan. Bu videonun kendi sayımı düşülür ki yeniden seçince reklamlar değişmesin
export function panelSira(kadin = false) { const say = new Set(S.p?.reklamSay || []), on = r => r.oncelik > 0 && (!kadin || kuyumcuMu(r)) ? 0 : kadin && kuyumcuMu(r) ? 1 : 2, ay = r => (r.ay ?? 0) - say.has(r.id), tur = r => (r.tur_no ?? +r.kullanildi) - say.has(r.id); return P.PC.reklam.slice().sort((a, b) => on(a) - on(b) || b.az - a.az || ay(a) - ay(b) || tur(a) - tur(b) || a.id - b.id); }
const iniyor = new Map();
export function reklamIndir(r) { const v = S.p.medya.find(m => m.rid === r.id && S.M[m.id]?.blob); if (v) return Promise.resolve(v); if (!iniyor.has(r.id)) iniyor.set(r.id, (async () => { const m = await M.medyaEkle(await P.reklamIndir(r), S.p.kaynaklar.find(k => k.rol === 'reklam')?.id || 'k_reklam', { rid: r.id, firma: r.firma, kategori: r.kategori, kutu: { x: r.bx || 0, y: r.by || 1390, w: r.bw || 1080, h: r.bh || 338 } }); C.kaydet(); return m; })().finally(() => iniyor.delete(r.id))); return iniyor.get(r.id); }
export function reklamKoy(m, t = reklamSon()) { const c = C.yerlestir(C.yeniKlip({ iz: GR().id, tip: 'medya', mid: m.id, ad: m.ad, sig: 'sigdir', s: t, d: m.sure, kutu: { ...bandi(m) } })); return c; }

// ---- Sabit parçalar: her dikey videoda kendiliğinden bulunur. Kilitlidir; kaymaz, silinmez, yalnız gözle kapatılır. Jenerik hep sondadır ----
export const SB = { gj: ['İsim, unvan KJ', 'g'], gh: ['Haber KJ', 'g'], gk: ['Konum', 'g'], gs: ['Şirket Haberi', 'g'], g2: ['Logo', 'g'], gt: ['Siyah transparan', 'g'], jv: ['Jenerik', 'v'], ja: ['Jenerik sesi', 'a', 1] };
export const sabitVar = (p = S.p) => (p.dizi === 'ana' || /^s/.test(p.dizi || '')) && p.h > p.w * 1.2;
const sonP = (p, mk) => { const e = iz => p.klipler.filter(c => c.iz === iz && !c.sabit && mk(c.mid)?.rol !== 'jenerik').reduce((m, c) => Math.max(m, son(c)), 0), v = p.izler.filter(i => i.tur === 'v' && !i.sabit); return e('v1') || Math.max(0, ...v.map(i => e(i.id))); };
// PC kuralı: KJ ancak üç reklam bittikten sonra, en az 5 sn röportaj kalıyorsa girer. Otomatik ve Hibrit montajda uygulanır; hiç reklam yoksa (panel kapalı) uzun videoda KJ kalır
export const kjGirer = p => { if (!p.pcKural) return true; const mk = id => p.medya.find(m => m.id === id), n = p.klipler.filter(c => c.iz === 'g1' && mk(c.mid)?.rol === 'reklam').length; return n >= 3 || !n && sonP(p, mk) >= 45; };
export function sabitle(p = S.p) {
  if (!sabitVar(p)) { if (p.izler.some(i => i.sabit)) { p.klipler = p.klipler.filter(c => !c.sabit); p.izler = p.izler.filter(i => !i.sabit || i.id === 'g2').map(i => { if (i.sabit) { i = { ...i, kilit: false }; delete i.sabit; } return i; }); } return; }
  const mk = id => p.medya.find(m => m.id === id), eskiKj = c => c.tip === 'kj' && !c.sabit && c.iz === 'g1', ids = Object.keys(SB);
  if (ids.some(i => !p.izler.find(x => x.id === i)?.sabit)) { // ilk kez: eski projelerin elle konmuş parçaları sabit satırlara taşınır
    const eski = Object.fromEntries(p.izler.filter(i => SB[i.id]).map(i => [i.id, i])), yab = p.klipler.filter(c => SB[c.iz] && !c.sabit && !/^(kj|karart|konum)$/.test(c.tip) && !(c.tip === 'medya' && mk(c.mid)?.rol === 'grafik')); let g = p.izler.filter(i => !SB[i.id]);
    if (yab.length) { const y = { id: uid('g'), tur: 'g', ad: 'Grafik', kilit: false, gizli: false, sessiz: false }; g.unshift(y); yab.forEach(c => { c.iz = y.id; }); }
    const kur = id => ({ id, tur: SB[id][1], ad: SB[id][0], kilit: true, gizli: !!eski[id]?.gizli, sessiz: false, sabit: 1, ...(SB[id][2] ? { sakli: 1 } : {}) }); let n = g.findIndex(i => i.id === 'g1'); if (n < 0) { n = g.findIndex(i => i.tur !== 'y'); if (n < 0) n = g.length; g.splice(n, 0, kur('gj'), kur('gh'), kur('gk'), kur('gs'), kur('g2'), kur('gt'), kur('jv')); } else { g.splice(n + 1, 0, kur('gk'), kur('gs'), kur('g2'), kur('gt'), kur('jv')); g.splice(n, 0, kur('gj'), kur('gh')); } g.push(kur('ja')); g.forEach(i => { if (i.id === 'g1' && i.ad === 'Reklam / KJ') i.ad = 'Reklam'; }); p.izler = g; }
  const kj = p.klipler.find(eskiKj); if (kj && !p.kunye.isim && !p.kunye.haber) Object.assign(p.kunye, { isim: kj.v.isim || '', unvan: kj.v.unvan || '', haber: kj.v.haber || '', haber2: kj.v.haber2 || '' });
  p.klipler = p.klipler.filter(c => c.sabit || !eskiKj(c) && !SB[c.iz] && mk(c.mid)?.rol !== 'jenerik');
  { const z = p.izler.find(i => i.id === 'gs'); if (p.kunye.sirket) delete z.sakli; else z.sakli = 1; } // Şirket Haberi satırı yalnız istenince görünür
  const E = kare(sonP(p, mk)), var_ = new Set(), k = p.kunye, medB = (rol, q) => { const h = p.medya.filter(m => m.rol === rol && !m.hata), s = h.filter(m => !S.M[m.id]?.yok || S.M[m.id].izin), l = s.length ? s : h; return l.find(m => q?.test(m.ad)) || l[l.length - 1]; };
  const koy = (ad, iz, o) => { const id = `${p.dizi}_${ad}`; let c = p.klipler.find(x => x.id === id); if (!c) p.klipler.push(c = C.yeniKlip({ id })); const y = { id, s: 0, d: E, ic: 0, hiz: 1, oz: {}, kf: {}, sig: 'doldur', ...o, iz, sabit: ad }; if (JSON.stringify(c) !== JSON.stringify(y)) { Object.keys(c).forEach(q => delete c[q]); Object.assign(c, y); } var_.add(id); };
  if (E > 0) { const L = medB('grafik', /logo/i), J = medB('jenerik'), a = kare(p.klipler.filter(c => c.iz === 'g1' && mk(c.mid)?.rol === 'reklam').reduce((m, c) => Math.max(m, son(c)), 0)), gir = () => ({ tur: 'capraz', d: .3 }), q = p.w / 1080;
    if (E - a >= 4.99 && kjGirer(p)) { koy('isim', 'gj', { tip: 'kj', ad: k.isim || 'İsim yazılmadı', s: a, d: kare(E - a), v: { isim: k.isim || '', unvan: k.unvan || '' }, gir: gir() }); koy('haber', 'gh', { tip: 'kj', ad: k.haber || 'Haber başlığı yazılmadı', s: a, d: kare(E - a), v: { haber: k.haber || '', haber2: k.haber2 || '' }, gir: gir() }); }
    koy('konum', 'gk', { tip: 'konum', ad: k.konum?.trim() ? k.konum : 'Konum yazılmadı', v: { yazi: k.konum || '' } }); if (L) koy('logo', 'g2', { tip: 'medya', mid: L.id, ad: 'Metropol TV logosu', sig: 'sigdir', kutu: { x: Math.round(110 * q), y: Math.round(285 * q), w: Math.round(355 * q), h: Math.round(355 * q * L.y / L.g) } }); koy('zemin', 'gt', { tip: 'karart', ad: 'Siyah transparan' });
    if (k.sirket && E >= 4.8) koy('sirket', 'gs', { tip: 'sirket', ad: 'Şirket Haberi' });
    if (J) { const o = { tip: 'medya', mid: J.id, ad: J.ad, s: E, d: J.tur === 'resim' ? 4 : kare(J.sure), bag: p.dizi + '_jb' }; koy('jenerik', 'jv', { ...o, sig: J.g / J.y > p.w / p.h * 1.35 ? 'bulanik' : 'doldur' }); if (J.sesVar) koy('jenerikses', 'ja', o); } }
  if (p.klipler.some(c => c.sabit && !var_.has(c.id))) p.klipler = p.klipler.filter(c => !c.sabit || var_.has(c.id));
}
// Çizelge boşken önizlemede duran sabit parçalar (yalnız görüntü, projeye yazılmaz)
let hyK, hyV; M.bosAyar(() => { const p = S.p; if (!sabitVar(p) || anaSon()) return null; const k = JSON.stringify([p.id, p.dizi, p.w, p.h, p.kunye, p.izler.map(i => [i.id, i.gizli]), p.medya.filter(m => m.rol === 'grafik').map(m => [m.id, !!S.M[m.id]?.img])]); if (k !== hyK) { hyK = k; const q = { ...p, kunye: { ...p.kunye }, izler: p.izler.map(i => ({ ...i })), klipler: [C.yeniKlip({ id: '_bos', iz: 'v1', tip: 'renk', s: 0, d: 10 })] }; sabitle(q); q.klipler = q.klipler.filter(c => c.sabit && !/^jenerik/.test(c.sabit)); hyV = q; } return hyV; });
C.sabitAyarla(() => { try { sabitle(); } catch (e) { console.error('sabit', e); } });
// Giriş–çıkış arası aktarılırken de sonuna jenerik eklenir
export function aralikKopya(p) { if (!sabitVar(p) || p.giris == null && p.cikis == null) return p; const q = JSON.parse(JSON.stringify(p)), a = q.giris ?? 0, b = Math.min(q.cikis ?? 1e9, sonP(q, i => q.medya.find(m => m.id === i))); if (b - a < .04) return p; q.klipler = q.klipler.filter(c => !c.sabit && son(c) > a + .001 && c.s < b - .001).map(c => { if (son(c) > b) c.d = b - c.s; if (c.s < a) C.basKirp(c, a); c.s = kare(c.s - a); return c; }); q.giris = q.cikis = null; sabitle(q); return q; }
export const goz = id => { const i = C.iz(id); if (i) C.degistir(`${i.ad} ${i.gizli ? 'açıldı' : 'gizlendi'}`, () => { C.iz(id).gizli = !i.gizli; }); };

// ---- Yatay sekansta logo elle konur; ışık geçişi her yerde ----
export const KUR = {
  logo() { const E = gerek(), l = S.p.medya.filter(m => m.rol === 'grafik' && !m.hata && S.M[m.id]?.blob), m = l.find(x => /logo/i.test(x.ad)) || l[0]; if (!m) throw new Error('Grafik klasöründe logo yok.'); const g = izKur('g2'), w = S.p.w * .2; return koy(g, { tip: 'medya', mid: m.id, ad: m.ad, sig: 'sigdir', s: 0, d: E, kutu: { x: Math.round(S.p.w * .05), y: Math.round(S.p.h * .07), w: Math.round(w), h: Math.round(w * m.y / m.g) } }); },
  isik() { const g = isikYer(); if (!g.length) throw new Error('Işık geçişi detayların başına ve sonuna konur. Önce detay ekle.'); const z = izKur('gl'); S.p.klipler = S.p.klipler.filter(c => c.iz !== z.id); return g.map((t, i) => isikKoy(z, t, i)); },
  kisi(v) { const E = gerek(), y = S.p.izler.find(i => i.tur === 'y' && !i.kilit) || C.izAc('y', 'Yazı'), t = kare(Math.max(S.t, reklamSon())); if (E - t < 1) throw new Error('Çizgiyi ikinci kişinin konuşmaya başladığı yere getir.'); return C.yerlestir(C.yeniKlip({ iz: y.id, tip: 'kj', ad: v.isim, s: t, d: E - t, v: { isim: v.isim, unvan: v.unvan }, gir: { tur: 'capraz', d: .3 } })); }
};
export const isikKoy = (z, t, i) => C.yerlestir(C.yeniKlip({ iz: z.id, tip: 'isik', ad: 'Işık geçişi', s: Math.max(0, t - .48), d: .96, v: { sag: i % 2 === 1, tohum: i + 1, guc: 100 } }));
export const isikYer = (l = izde(DET().id)) => { const o = []; l.forEach((c, i) => { const a = l[i - 1], b = l[i + 1]; if (!a || Math.abs(son(a) - c.s) > .05) o.push(c.s); if (!b || Math.abs(son(c) - b.s) > .05) o.push(kare(son(c))); }); return o.filter((t, i) => !i || t - o[i - 1] > .9); };
const aralik = l => l.length ? `${C.sn(Math.min(...l.map(c => c.s)))}–${C.sn(Math.max(...l.map(son)))}` : '';
// Videoda ne var, ne eksik
export function durum() { const k = S.p.klipler, f = q => k.filter(q), R = reklamlar(), D = izde('v2'), X = f(c => C.tur(c) === 'a' && med(c.mid)?.rol === 'ses'), o = (l, y) => ({ var: l.length > 0, l, y: l.length ? y || aralik(l) : '' }), n = q => f(c => c.tip === q && !c.sabit);
  return { reklam: o(R, `${R.length} reklam, ${Math.round(R.reduce((t, c) => t + c.d, 0))} sn`), detay: o(D, `${D.length} detay`), kisi: o(n('kj'), n('kj').map(c => c.v.isim).join(', ')), isik: o(n('isik'), n('isik').length + ' geçiş'), muzik: o(X, X.length + ' ses'), yazi: o(n('yazi'), n('yazi').length + ' yazı'), inf: o(n('inf'), n('inf').length + ' infografik') }; }
