// v57 TEK MONTAJ MOTORU: Otomatik ve Hibrit montajı bu sayfa yapmaz. Görüntü bilgisayara gider; montaj orada, PC başındakiyle aynı araç, ajan ve kurallarla yapılır (ajan v22, _panel/uzak.js).
// Bu sayfa yalnız yükler, işi verir, izler ve onay alır. Buraya kesim, reklam, detay ya da denetim kuralı YAZILMAZ; kural yalnız merkezi kurallarda ve bilgisayardadır.
import * as C from './cekirdek.js';
import * as P from './pc.js';
import * as A from './ajanlar.js';
import * as U from './arayuz.js';
import * as CN from './canli.js';
import { ik } from './ikon.js';
const { S, esc, on, emit, bekle } = C, { EY, btn, bildir, sor, cizdir } = U, PARCA = (window.__parca || 9 * 1048576), AYNI = 3;
export const PM = { y: null }; // süren yükleme: { prj, y, a, ac }
const ciz = () => { cizdir('ajan', 'pc'); emit('pc'); };
const isi = () => S.p.pcIs || null, satir = i => i && P.PC.isler.find(k => +k.id === +i.id), altIs = i => P.PC.alt.find(x => +x.veri?.is === +i.id), son = i => altIs(i) || satir(i), surer = k => !!k && /bekliyor|calisiyor|iniyor/.test(k.durum);
const surenVar = () => { if (PM.y) return true; const i = isi(), k = i && son(i); return surer(k) || !!(k && k.durum === 'bitti' && !altIs(i)); };

// ---------- yükleme ----------
const kendi = m => /^(roportaj|detay)$/.test(m.rol) && !m.kok && S.M[m.id]?.blob && (m.tur === 'video' || m.tur === 'resim' && m.rol === 'detay');
function adlar(l) { const v = new Set(); return l.map(m => { const t = String(m.ad || 'video.mp4').replace(/[\\/<>:"|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').slice(-90) || 'video.mp4', i = t.lastIndexOf('.'), b = i > 0 ? t.slice(0, i) : t, u = i > 0 ? t.slice(i) : m.tur === 'resim' ? '.jpg' : '.mp4'; let a = b + u; for (let n = 2; v.has(a.toLocaleLowerCase('en')); n++) a = `${b} (${n})${u}`; v.add(a.toLocaleLowerCase('en')); return a; }); }
async function yukle(l, y) {
  const ad = adlar(l), top = l.reduce((t, m) => t + S.M[m.id].blob.size, 0), is = [], dos = [], var_ = new Map(); let gecen = 0, bas = Date.now(), yeni = 0;
  for (const [n, m] of l.entries()) { const b = S.M[m.id].blob, yol = []; for (let i = 0; i * PARCA < b.size; i++) { const p = `mg_${m.id}_${b.size}_${i}`; yol.push(p); is.push({ b, i, p, boy: Math.min(PARCA, b.size - i * PARCA), ad: ad[n] }); } dos.push({ ad: ad[n], boyut: b.size, rol: m.rol, yol }); }
  for (const x of await P.parcaListe('mg_')) var_.set(x.ad, x.boyut); // yarım kalan yükleme kaldığı parçadan sürer
  const goster = a => { const sn = (Date.now() - bas) / 1000, h = yeni / sn; PM.y.y = gecen / top; PM.y.a = `Görüntüler ${y.ad} bilgisayarına gidiyor · ${C.boyut(gecen)} / ${C.boyut(top)}${sn > 6 && h > 0 ? ` · ${C.sn((top - gecen) / h)} kaldı` : ''}`; ciz(); }; goster();
  const calis = async () => { for (let q; (q = is.shift());) { if (PM.y.dur) return; if (var_.get(q.p) !== q.boy) { let hata; for (let d = 0; d < 8; d++) { if (PM.y.dur) return; try { let v; try { v = await q.b.slice(q.i * PARCA, q.i * PARCA + q.boy).arrayBuffer(); } catch { throw Object.assign(new Error(`${q.ad} okunamadı. Dosyayı projeden silip yeniden ekle.`), { kesin: 1 }); } await P.parcaYukle(q.p, v, var_.has(q.p)); hata = null; break; } catch (e) { hata = e; if (e.kesin || /yetki|policy|row-level|exceeded|too large/i.test(e.message)) break; PM.y.a = 'Bağlantı koptu, kendisi yeniden deniyor'; ciz(); await bekle(Math.min(30000, 1500 * 2 ** d)); } } if (hata) { PM.y.dur = 1; throw hata; } yeni += q.boy; } gecen += q.boy; goster(); } };
  await Promise.all(Array.from({ length: AYNI }, calis)); if (PM.y.dur) throw Object.assign(new Error('Yükleme durduruldu'), { iptal: 1 }); return dos;
}
const cihazAd = () => ({ telefon: 'telefon', tablet: 'tablet' })[document.documentElement.dataset.cihaz] || 'pc';

// ---------- başlat ----------
// Dönen: true = iş bilgisayar yolunda ele alındı, false = bu hesabın bilgisayarına yeni sürüm daha kurulmadı
export async function baslat() {
  const pc = P.montajPc(); if (!pc) return false; const k = S.p.kunye, l = S.p.medya.filter(kendi);
  if (surenVar()) { bildir('Bu projenin montajı zaten sürüyor.'); return true; }
  if (!l.some(m => m.rol === 'roportaj')) { bildir('Röportaj dosyası bu cihazda yok. Yeniden ekle.', 'kotu'); return true; }
  if (!k.isim?.trim() || !k.unvan?.trim()) { bildir('Önce isim ve unvanı yaz. Bilgisayar bunları tahmin etmez.', 'kotu'); document.querySelector(`[data-kun=${k.isim?.trim() ? 'unvan' : 'isim'}]`)?.focus(); return true; }
  if (!pc.acik && !await sor(`${pc.ad} kapalı`, '<p>Montajı yalnız bilgisayar yapar. Görüntüler şimdi yüklensin mi? Bilgisayar açılınca montaj kendiliğinden başlar.</p>', 'Yükle')) return true;
  const prj = S.p, y = PM.y = { prj: prj.id, y: 0, a: 'Hazırlanıyor', ad: pc.ad }; ciz(); if (!document.body.classList.contains('hizli')) U.panelAc('ajan');
  try {
    const dos = await yukle(l, y), url = await P.parcaAdres(dos.flatMap(d => d.yol)); if (y.dur) throw Object.assign(new Error('Yükleme durduruldu'), { iptal: 1 });
    const kj = [k.haber, k.haber2].map(x => (x || '').trim()).filter(Boolean).join(' ');
    const id = await P.montajVer(pc.id, { linkler: dos.map(d => ({ ad: d.ad, boyut: d.boyut, rol: d.rol, parca: d.yol.map(p => url.get(p)) })), kaynak: cihazAd(), isim: k.isim.trim(), unvan: k.unvan.trim(), firma: k.isim.trim(), konum: (k.konum || '').trim(), otomatik: true, hibrit: A.ayar.mod === 'hibrit', ...(kj ? { kj } : {}), ...(k.sirket ? { sirket_haberi: true } : {}), ...(k.kadin ? { kadin: true } : {}), ...(l.some(m => m.tur === 'resim') ? { foto: true } : {}), ...(prj.deneme ? { deneme: true } : {}) });
    prj.pcIs = { id, pc: pc.id, z: Date.now(), hibrit: A.ayar.mod === 'hibrit' ? 1 : 0, yol: dos.flatMap(d => d.yol) };
    if (S.p === prj) await C.kaydetSimdi(); else await C.depo.koy('proje', prj.id, JSON.parse(JSON.stringify(prj)));
    PM.y = null; bildir(`${pc.ad} montaja başlıyor. Telefonu kapatabilirsin.`.replace('Telefonu', cihazAd() === 'pc' ? 'Sayfayı' : 'Uygulamayı')); await P.yenile();
  } catch (e) { PM.y = null; bildir(e.iptal ? 'Yükleme durduruldu. Yeniden başlatınca kaldığı yerden sürer.' : 'Bilgisayara gönderilemedi: ' + e.message, e.iptal ? '' : 'kotu'); } ciz(); return true;
}
// Görüntü bilgisayara indiyse geçici parçalar silinir; sahipsiz kalanlar 3 gün sonra temizlenir
let siliyor = false; async function temizle() { const i = isi(), k = satir(i); if (siliyor || PM.y || !i?.yol?.length || !k || k.durum !== 'bitti') return; siliyor = true; try { await P.parcaSil(i.yol); i.yol = []; C.kaydet(); } catch { } siliyor = false; }
let eskiBak = false; async function eskiler() { if (eskiBak || P.PC.durum !== 'bagli') return; eskiBak = true; try { const l = (await P.parcaListe('mg_')).filter(x => Date.now() - x.z > 3 * 864e5).map(x => x.ad); if (l.length) await P.parcaSil(l); } catch { } }

// ---------- kart ----------
export const kayitNo = m => (/ · Kayıt ([0-9a-f]{10})/.exec(m || '') || [])[1];
export function bolum() {
  if (PM.y) return PM.y.prj !== S.p.id ? '' : `<section class="cnB pcm"><h3>Bilgisayara gönderiliyor</h3><article class="cnl sur"><header><i class="nk on"></i><div><b>${esc(S.p.kunye.isim || S.p.ad)}</b><small>${esc(PM.y.a)}</small></div><span>%${Math.floor(PM.y.y * 100)}</span></header><u style="--y:${PM.y.y * 100}%"></u><p class="bos">Yükleme bitene kadar bu ekranı açık tut.</p><div class="cnD">${btn('pmDur', 'x', 'Durdur')}</div></article></section>`;
  const i = isi(); if (!i) return ''; const k = satir(i); if (!k) return ''; const s = son(i), no = kayitNo(s.sonuc), c = !surer(s) && no && altIs(i)?.durum === 'bitti';
  return `<section class="cnB pcm"><h3>${i.hibrit ? 'Hibrit' : 'Otomatik'} montaj · bilgisayarda</h3>${U.pcIsler(x => +x.id === +i.id)}${s.durum === 'hata' ? btn('pmTekrar', 'refresh-cw', 'Tekrar dene', '', 'ana buy') : ''}${c ? btn('cnMud', 'hand', 'Stüdyoda düzenle', i.pc + '|' + no, i.hibrit ? 'ana buy' : 'buy') : ''}</section>`;
}
const eskiOto = EY.oto;
EY.oto = async () => { if (A.ayar.mod === 'elle' || S.p.ders || S.p.canli || A.akis.tut && A.akisVar() || !S.p.medya.some(m => m.rol === 'roportaj') || P.PC.durum !== 'bagli') return eskiOto(); if (!await baslat()) eskiOto(); };
Object.assign(EY, { pmVar: () => !!(PM.y && PM.y.prj === S.p.id || isi() && satir(isi())), pmDur: () => { if (PM.y) PM.y.dur = 1; }, pmTekrar: async () => { const i = isi(); if (!i) return; if (satir(i)?.durum === 'bitti') { try { await P.basla(i.id); bildir('Montaj yeniden başlatıldı.'); } catch (e) { bildir('Olmadı: ' + e.message, 'kotu'); } } else baslat(); } });
U.canliAyar(t => bolum() + CN.bolum(t));
on('pc', temizle); on('yeniproje', ciz); setInterval(() => { if (P.PC.durum !== 'bagli' || document.hidden || window.studyoArkada) return; eskiler(); const i = isi(); if (i && surenVar() && !PM.y) P.yenile(); }, 5000);
addEventListener('beforeunload', e => { if (PM.y) e.preventDefault(); });
export const suruyor = () => !!PM.y;
