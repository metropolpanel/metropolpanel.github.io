// Herkesin videoları: stüdyoya eklenen video sunucuya yüklenmez, eklendiği telefonda ya da bilgisayarda durur. Her cihaz yalnız listesini (ad, boyut, tarih) bildirir.
// Sahip hepsini tek yerde görür ve silebilir; silme isteğini o cihazın stüdyosu uygular. Uzaktan işlerin panele yüklenen videoları da burada silinir
import * as C from './cekirdek.js';
import * as M from './motor.js';
import * as P from './pc.js';
import * as A from './ajanlar.js';
import * as U from './arayuz.js';
import { sil as yerelSil } from './temizlik.js';
const { S, $, esc, on, emit } = C, { EY, btn, bildir, sor } = U;
const BEN = (() => { let k = U.lsAl('cihazNo'); if (!k) U.lsKoy('cihazNo', k = C.uid('c')); return k; })();
const cihazAdi = () => ({ telefon: 'Telefon', tablet: 'Tablet', pc: 'Bilgisayar' }[document.documentElement.dataset.cihaz] || 'Cihaz');
const tarih = z => z ? new Date(z).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
export let sahip = false; let sonImza = '', z, bekleyen = [];

// Bu cihazdaki videolar (logo, jenerik ve panel reklamları sayılmaz)
export async function yerelListe() {
  const pl = await C.depo.hepsi('proje'), v = new Map(), ek = (p, m) => { if (/^(grafik|jenerik|reklam)$/.test(m.rol) || m.tur === 'resim' || p.ders || v.has(m.id)) return; v.set(m.id, { id: m.id, tur: 'med', ad: String(m.ad).slice(0, 120), boyut: +m.boyut || 0, z: m.zaman || 0, prj: String(p.ad || '').slice(0, 80), yerinde: m.yerinde ? 1 : 0 }); };
  S.p.medya.forEach(m => ek(S.p, m)); pl.filter(p => p.id !== S.p.id).forEach(p => (p.medya || []).forEach(m => ek(p, m)));
  return [...v.values(), ...A.CIKTI.filter(k => /^video/.test(k.blob?.type || '')).map(k => ({ id: k.id, tur: 'cik', ad: String(k.ad).slice(0, 120), boyut: k.boyut || 0, z: k.z || 0, prj: String(k.pad || '').slice(0, 80), yerinde: 0 }))].sort((a, b) => b.z - a.z).slice(0, 500);
}
const mesgul = () => S.mesgul || A.ISLER.some(j => /sirada|calisiyor/.test(j.durum));
// Verilen kimlikleri bu cihazdan siler. Asıl dosyaya (galeri, klasör) dokunmaz
export async function yerelTemizle(ids) {
  const s = new Set(ids), acik = S.p.medya.filter(m => s.has(m.id)).map(m => ['med', { id: m.id }]); if (acik.length) await yerelSil(acik);
  for (const p of await C.depo.hepsi('proje')) { if (p.id === S.p.id || !p.medya?.some(m => s.has(m.id))) continue; const at = l => (l || []).filter(c => !s.has(c.mid)), g = p.medya.filter(m => s.has(m.id)); p.medya = p.medya.filter(m => !s.has(m.id)); p.klipler = at(p.klipler); for (const k in p.diziler || {}) p.diziler[k].klipler = at(p.diziler[k].klipler); await C.depo.koy('proje', p.id, p); for (const m of g) { await C.depo.sil('dosya', m.id); await C.depo.sil('analiz', m.id); } }
  A.CIKTI.filter(k => s.has(k.id)).map(k => k.id).forEach(A.ciktiSil);
}
async function esitle(silinen = []) {
  if (P.PC.durum !== 'bagli') return; const l = await yerelListe(), im = JSON.stringify(l); if (im === sonImza && !silinen.length && !bekleyen.length && Date.now() - (esitle.z || 0) < 240000) return;
  const r = await P.rpc('studyo_depo_yaz', { p_cihaz: BEN, p_ad: cihazAdi(), p_liste: l, p_silinen: silinen }); esitle.z = Date.now(); sonImza = im; bekleyen = r || [];
  if (!bekleyen.length || silinen.length) return; if (mesgul()) return planla(15000); const b = bekleyen; bekleyen = []; await yerelTemizle(b); await C.kaydetSimdi(); bildir(`${b.length} video yönetici isteğiyle bu cihazdan silindi.`); return esitle(b);
}
const planla = (ms = 8000) => { if (z && planla.b < Date.now() + ms && planla.b > Date.now()) return; planla.b = Date.now() + ms; clearTimeout(z); z = setTimeout(() => esitle().catch(e => console.warn('video listesi', e)), ms); };
let kuruldu = false; on('pc', async () => { if (kuruldu || P.PC.durum !== 'bagli') return; kuruldu = true; planla(1500); try { sahip = !!(await P.rpc('studyo_depo_liste')); } catch { } if (ac_) { ac_ = false; EY.herkes(); } setInterval(() => { if (!document.hidden) planla(0); }, 300000); });
on('medya cikti yeniproje', () => kuruldu && planla());
document.addEventListener('visibilitychange', () => { if (!document.hidden && kuruldu) planla(1500); });
on('topluacildi', d => { const b = d.querySelector('.tpHk'); if (b) b.hidden = !sahip; });
let ac_ = false; export const acilinca = () => { ac_ = true; setTimeout(() => { if (ac_ && P.PC.durum !== 'bagli' && P.PC.durum !== 'baglaniyor') { ac_ = false; bildir('Önce panelde oturum aç, sonra yeniden dene.', 'kotu'); } }, 12000); };

let D = [], sec = new Set();
const anahtar = (g, x) => g.id + '|' + x.id, adet = () => { const l = D.flatMap(g => g.l.filter(x => sec.has(anahtar(g, x)))), t = $('hkT'), b = $('hkSil'); if (!t || !b) return; t.textContent = l.length ? `${l.length} video seçili, ${C.boyut(l.reduce((q, x) => q + (x.yerinde ? 0 : x.boyut), 0))}` : 'Silmek istediklerini işaretle.'; b.disabled = !l.length; };
async function topla() {
  const o = [], r = await P.rpc('studyo_depo_liste'); if (!r) throw new Error('Bu listeyi yalnız yöneticiler görür.');
  for (const c of r) o.push({ id: c.cihaz_id, ben: c.cihaz_id === BEN, ad: `${c.kisi} · ${c.cihaz_ad}${c.cihaz_id === BEN ? ' (bu cihaz)' : ''}`, alt: 'son görülme ' + tarih(c.zaman), l: (c.liste || []).map(x => ({ ...x, bek: (c.sil || []).includes(x.id) })) });
  o.sort((a, b) => b.ben - a.ben); const u = await P.uzakDosya(), g = new Map(); for (const f of u) { const no = f.yol.split('/').pop().replace(/\.\w+$/, ''), k = f.cihaz + '/' + no, e = g.get(k) || { id: k, tur: 'uzak', ad: '', boyut: 0, z: f.z, prj: '', yol: [] }; e.yol.push(f.yol); e.boyut += f.boyut; const is = P.PC.isler.find(i => String(i.id) === no); e.ad = is?.veri?.isim || `İş ${no}`; e.prj = P.PC.pcler.find(p => p.id === f.cihaz)?.ad || f.cihaz; g.set(k, e); }
  o.push({ id: 'panel', panel: 1, ad: 'Panele yüklenenler', alt: 'uzaktan işlerin videoları', l: [...g.values()] }); return o;
}
function ciz(d) {
  d.innerHTML = `<form method="dialog" class="tp"><h2>Herkesin videoları</h2><p class="bos">Stüdyoya eklenen video panele yüklenmez, eklendiği cihazda durur.${P.PC.sahip ? ' Buradan silince o cihazın stüdyosundan kalkar; galerideki asıl çekime dokunulmaz.' : ''}</p><div id="tpL">${D.map(g => `<details class="tpB" ${g.l.length ? 'open' : ''}><summary>${esc(g.ad)} <small>${g.l.length ? `${g.l.length} video, ${C.boyut(g.l.reduce((t, x) => t + (x.yerinde ? 0 : x.boyut), 0))} · ` : ''}${esc(g.alt)}</small></summary>${g.l.length ? !P.PC.sahip ? '' : `<div class="tpH">${btn('hkHep', 'check', 'Hepsi', g.id)}</div>` : '<p class="bos">Video yok.</p>'}${g.l.map(x => { const k = anahtar(g, x); return `<label class="tpS">${P.PC.sahip ? `<input type="checkbox" data-hk="${esc(k)}" ${x.bek ? 'disabled' : ''} ${sec.has(k) ? 'checked' : ''}>` : ''}<span><b>${esc(x.ad)}</b><small>${[x.bek ? 'silinecek, o cihazda stüdyo açılınca' : '', x.tur === 'cik' ? 'hazır çıktı' : '', x.prj, tarih(x.z), x.yerinde ? 'kendi klasöründe' : C.boyut(x.boyut)].filter(Boolean).map(esc).join(' · ')}</small></span></label>`; }).join('')}</details>`).join('')}</div><p id="hkT" aria-live="polite"></p><div class="ds"><button type="button" data-a="hkKapat">Kapat</button>${P.PC.sahip ? '<button type="button" class="ana tpX" id="hkSil" data-a="hkSil">Seçilenleri sil</button>' : ''}</div></form>`; adet();
}
EY.herkes = async () => { if (P.PC.durum !== 'bagli') return bildir('Önce panelde oturum aç.', 'kotu'); const d = C.buraya($('pencere')); if (d.open) { d.close(''); await C.bekle(60); } try { await esitle().catch(() => { }); D = await topla(); } catch (e) { return bildir(e.message, 'kotu'); } sec.clear(); d.returnValue = ''; d.onclose = null; ciz(d); d.showModal(); };
EY.hkKapat = () => $('pencere').close('');
EY.hkHep = id => { const g = D.find(q => q.id === id), l = g.l.filter(x => !x.bek).map(x => anahtar(g, x)), hep = l.every(k => sec.has(k)); l.forEach(k => hep ? sec.delete(k) : sec.add(k)); $('pencere').querySelectorAll('[data-hk]').forEach(e => { e.checked = sec.has(e.dataset.hk); }); adet(); };
document.addEventListener('change', e => { const k = e.target.dataset?.hk; if (!k) return; e.target.checked ? sec.add(k) : sec.delete(k); adet(); });
EY.hkSil = async () => { if (!P.PC.sahip) return;
  const is = D.map(g => ({ g, l: g.l.filter(x => sec.has(anahtar(g, x))) })).filter(q => q.l.length); if (!is.length) return; if (is.some(q => q.g.ben) && mesgul()) return bildir('Bu cihazda süren bir iş var. Bitince yeniden dene.', 'kotu');
  $('pencere').close(''); await C.bekle(60); const n = is.reduce((t, q) => t + q.l.length, 0);
  if (!await sor(`${n} video silinsin mi?`, `<ul class="nt">${is.map(q => `<li>${esc(q.g.ad)}: ${q.l.length}</li>`).join('')}</ul><p>Geri alınamaz. Kurguda kullanılanların klipleri de silinir. Galerideki ve klasördeki asıl çekimlere dokunulmaz.</p>`, 'Sil')) { await C.bekle(60); return EY.herkes(); }
  try { let sonra = 0; for (const { g, l } of is) { if (g.panel) { const y = l.flatMap(x => x.yol), s = await P.uzakSil(y); if (s < y.length) throw new Error('Paneldeki dosyaların hepsi silinemedi.'); } else if (g.ben) { const i = l.map(x => x.id); await yerelTemizle(i); await C.kaydetSimdi(); await esitle(i); } else { await P.rpc('studyo_depo_sil', { p_cihaz: g.id, p_ids: l.map(x => x.id) }); sonra += l.length; } } bildir(sonra ? `${n - sonra ? `${n - sonra} video silindi. ` : ''}${sonra} video, o cihazda stüdyo açılınca silinecek.` : `${n} video silindi.`); }
  catch (e) { console.error(e); bildir('Hepsi silinemedi: ' + e.message, 'kotu'); } await C.bekle(60); EY.herkes();
};
