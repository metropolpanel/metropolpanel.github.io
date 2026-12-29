// Telefonda kapak: karedeki kişi, "KAPAK ŞABLONU" marka şablonunun aynısına (zemin, logo, çizgiler, isim, unvan) yerleştirilir. Bilgisayarda bu işi kapak botu yapar.
import * as C from './cekirdek.js';
import * as A from './ajanlar.js';
import * as U from './arayuz.js';
import * as M from './motor.js';
const { S, $, emit } = C, { bildir, alan } = U, W = 1080, H = 1920, FY = 393, FH = 1292;
// Şablondaki siyah geçişin koyuluk eğrisi (yükseklik oranı, koyuluk)
const KOYU = [[0, 0], [.3, 0], [.42, .05], [.52, .17], [.58, .26], [.65, .41], [.71, .55], [.78, .69], [.84, .79], [.88, .86], [.91, .91], [.94, .97], [.97, 1], [1, 1]];
let hazir; const yukle = () => hazir ||= (async () => { const z = new Image(); z.src = new URL('varlik/kapak.webp', import.meta.url).href; const f = new FontFace('KapakYazi', `url(${new URL('varlik/kapak.woff2', import.meta.url).href})`, { weight: '700' }); document.fonts.add(await f.load()); await z.decode(); return z; })().catch(e => { hazir = null; throw e; });
const buyuk = s => String(s || '').replace(/\s+/g, ' ').trim().toLocaleUpperCase('tr');
const yaz = (x, s, y, boy) => { let p = boy; do x.font = `700 ${p}px KapakYazi`; while (x.measureText(s).width > 1000 && --p > 26); x.fillText(s, 49.4, y, 1000); };
// yer: { z: yakınlık, x, y: 0–1 kaydırma }
export function kapakCiz(x, zemin, kare, k, yer) {
  x.drawImage(zemin, 0, 0, W, H); const g = kare.width, y = kare.height, o = Math.max(W / g, FH / y) * yer.z, sg = W / o, sy = FH / o;
  x.drawImage(kare, (g - sg) * yer.x, (y - sy) * yer.y, sg, sy, 0, FY, W, FH);
  const d = x.createLinearGradient(0, 765, 0, 1685); KOYU.forEach(([a, b]) => d.addColorStop(a, `rgba(0,0,0,${b})`)); x.fillStyle = d; x.fillRect(0, 765, W, 920);
  x.fillStyle = '#fff'; x.fillRect(21.4, 458, 2, 1158); x.fillRect(22.4, 1613.7, W, 2); x.fillStyle = '#cf1010'; x.fillRect(49.4, 1508.9, 55.4, 3);
  x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; yaz(x, buyuk(k.isim), 1486, 53.3); yaz(x, buyuk(k.unvan), 1571, 45);
}
// sec.an: ağzı kapalı, gözü açık bulunan anlar (en iyisi başta). “Başka kare” sıradakine geçer, “Çizgideki kare” elle seçilen yeri alır
export async function kapakPencere(kare, ad, sec = { an: [] }) {
  let zemin; try { zemin = await yukle(); } catch { return bildir('Kapak şablonu yüklenemedi. İnternetini kontrol edip yeniden dene.', 'kotu'); }
  const k = { isim: S.p.kunye.isim || '', unvan: S.p.kunye.unvan || '' }, dik = kare.height > kare.width, yer = { z: 1, x: .5, y: dik ? .48 : .5 }, d = C.buraya($('pencere')); if (d.open) { d.close(''); await C.bekle(60); }
  d.innerHTML = `<form method="dialog" class="kpk"><h2>Kapak</h2><canvas width="${W}" height="${H}" aria-label="Kapak önizlemesi, sürükleyince fotoğraf kayar"></canvas><p class="bos">Fotoğrafı parmağınla kaydır.</p><div class="mSat">${sec.an.length > 1 ? '<button type="button" data-k="baska">Başka kare</button>' : ''}${sec.an.length ? '<button type="button" data-k="cizgi">Çizgideki kare</button>' : ''}</div><label>Yakınlık<input type="range" name="z" min="1" max="2.5" step="0.01" value="1"></label>${alan('isim', 'İsim soyisim', k.isim)}${alan('unvan', 'Unvan', k.unvan)}<div class="ds"><button type="button" data-k="x">Vazgeç</button><button type="button" data-k="ok" class="ana">Kaydet / paylaş</button></div></form>`;
  const cv = d.querySelector('canvas'), x = cv.getContext('2d'), f = d.querySelector('form'), ciz = () => kapakCiz(x, zemin, kare, k, yer); ciz();
  f.oninput = () => { yer.z = +f.z.value; k.isim = f.isim.value; k.unvan = f.unvan.value; ciz(); }; f.onsubmit = e => e.preventDefault();
  let sr = 0; const al = async (b, t) => { b.disabled = true; try { const y = await M.hamKare(t); if (y) { kare = y; ciz(); } } catch (q) { console.warn(q); } b.disabled = false; }, bs = f.querySelector('[data-k=baska]'), cz = f.querySelector('[data-k=cizgi]'); if (bs) bs.onclick = () => al(bs, sec.an[sr = (sr + 1) % sec.an.length]); if (cz) cz.onclick = () => al(cz, sec.t);
  let tut = null; cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); tut = [e.clientX, e.clientY, yer.x, yer.y]; };
  cv.onpointermove = e => { if (!tut) return; const o = Math.max(W / kare.width, FH / kare.height) * yer.z, b = W / cv.clientWidth, bx = kare.width * o - W, by = kare.height * o - FH; if (bx > 1) yer.x = C.kis(tut[2] - (e.clientX - tut[0]) * b / bx, 0, 1); if (by > 1) yer.y = C.kis(tut[3] - (e.clientY - tut[1]) * b / by, 0, 1); ciz(); };
  cv.onpointerup = cv.onpointercancel = () => { tut = null; };
  f.querySelector('[data-k=x]').onclick = () => d.close('');
  f.querySelector('[data-k=ok]').onclick = async e => { if (!k.isim.trim() || !k.unvan.trim()) return bildir('İsim ve unvan boş olamaz.', 'kotu'); e.target.disabled = true;
    try { const b = await new Promise(o => cv.toBlob(o, 'image/jpeg', .94)), dosya = `${ad(k.isim)} - ${ad(k.unvan)} - kapak.jpg`, fl = new File([b], dosya, { type: 'image/jpeg' }); S.p.kunye = { ...S.p.kunye, isim: k.isim.trim(), unvan: k.unvan.trim() }; C.kaydet(); emit('proje');
      const pay = navigator.canShare?.({ files: [fl] }) ? navigator.share({ files: [fl] }).catch(q => { if (q?.name !== 'AbortError') throw q; }) : null; await A.ciktiKoy({ ad: dosya, blob: b, bilgi: `${W}×${H} kapak` }); await pay; d.close(''); bildir('Kapak hazır. Çıktı bölümündeki Hazır dosyalarda da duruyor.'); }
    catch (q) { console.error(q); d.close(''); bildir('Paylaşım açılmadı. Kapak Çıktı bölümünde, Hazır dosyalarda duruyor.', 'kotu'); } };
  d.returnValue = ''; d.onclose = () => { d.onclose = null; d.innerHTML = ''; }; d.showModal();
}
