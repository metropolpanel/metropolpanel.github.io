// Canlı işler: bilgisayarda Claude'un yaptığı montajı stüdyoda canlı açar. İzlerken dokunulmaz; "Müdahale et" deyince Claude bekler, düzeltme bilgisayara gider,
// tam kalite video orada çıkar. Büyük dosyalar buraya gelmez, 540p küçük kopyalarla çalışılır.
import * as C from './cekirdek.js';
import * as M from './motor.js';
import * as P from './pc.js';
import * as U from './arayuz.js';
import * as PL from './plan.js';
import { ik } from './ikon.js';
const { S, $, esc, on, emit } = C, { EY, btn, bildir, sor, cizdir } = U;
export const CN = { var: false, liste: [], r: null, acan: null, acik: true }; const dolu = l => l.map(a => `<li>${esc(a)}</li>`).join('');
const ben = () => !!CN.r && CN.r.durum === 'mudahale' && CN.r.kim === P.PC.uid, pcAd = c => { const p = P.PC.pcler.find(x => x.id === c); return p ? p.ad : 'Bilgisayar'; };
export const kilitli = () => !!S.p.canli && !ben();

// ---------- liste ----------
async function listele() { if (P.PC.durum !== 'bagli' || CN.yok) return; try { const r = await P.rpc('studyo_canli_liste'); CN.var = !!r; CN.liste = r || []; } catch (e) { CN.var = false; if (/find the function|PGRST202|schema cache/i.test(e.message)) CN.yok = true; } }
const SIRA = { soru: 0, calisiyor: 1, bekliyor: 2, onayda: 3, hazir: 4, hata: 5, yarida: 6 }, asama = m => m.durum === 'soru' ? 'Claude cevap bekliyor' : /^Stüdyoda düzeltiliyor/.test(m.asama || '') ? 'Claude sürdürüyor' : String(m.asama || '').replace(/ · %\d+$/, '');
// Yönetici ekibin işlerini izler ama düzeltmez; sahibin bilgisayarı listesinde yoktur
const izler = c => !P.PC.sahip && P.PC.rol === 'yonetici' && c !== P.PC.cihaz;
export function isler() {
  if (!CN.var) return []; const l = [];
  for (const p of P.PC.pcler) { if (!P.PC.sahip && p.id !== P.PC.cihaz && !(izler(p.id) && p.id !== 'ofis')) continue; for (const m of p.isler) { if (!m.id || Date.now() - Date.parse(m.zaman) > (m.durum === 'yarida' || m.durum === 'hata' ? 6 : 14) * 36e5) continue; l.push({ ...m, pc: p, r: CN.liste.find(x => x.cihaz === p.id && x.montaj === m.id) }); } }
  return l.sort((a, b) => (SIRA[a.durum] ?? 9) - (SIRA[b.durum] ?? 9) || Date.parse(b.zaman) - Date.parse(a.zaman));
}
const satir = m => { const eski = !m.pc.canli, acik = m.pc.acik && !eski, y = m.r?.durum === 'cikiyor' ? m.r.yuzde : +m.yuzde || 0, v = m.pc.id + '|' + m.id, su = S.p.canli?.montaj === m.id;
  const du = m.r && /duruyor|mudahale|gonderildi/.test(m.r.durum) ? `${m.r.benim ? 'Sen düzeltiyorsun' : `${m.r.kim || 'Biri'} düzeltiyor`}` : m.r?.durum === 'cikiyor' ? 'Düzeltilen video çıkıyor' : asama(m) || 'Bekliyor';
  return `<article class="cnl${m.durum === 'calisiyor' ? ' sur' : ''}" data-k="cn${v}"><header><i class="nk ${m.pc.acik && m.durum === 'calisiyor' ? 'on' : ''}"></i><div><b>${esc(m.ad)}</b><small>${esc(m.pc.ad)} · ${esc(du)}</small></div><span>%${y}</span></header><u style="--y:${y}%"></u><div class="cnD">${eski ? `<small>${esc(m.pc.ad)} güncellenince buradan açılır.</small>` : !m.pc.acik ? '<small>Bilgisayar kapalı.</small>' : su ? '<small>Şu an açık.</small>' : `${btn('cnAc', 'eye', 'Canlı izle', v)}${m.plan && !izler(m.pc.id) ? btn('cnMud', 'hand', 'Müdahale et', v, 'ana') : ''}`}${acik && m.r?.sahibi ? btn('cnSifre', m.r.sifreli ? 'lock' : 'users', '', m.r.id, 'duz', m.r.sifreli ? 'Şifreyle paylaşılıyor' : 'Başkasıyla paylaş') : ''}</div></article>`; };
export function bolum(tam) {
  if (P.PC.durum !== 'bagli' || !CN.var) return ''; const l = isler(), k = CN.liste.filter(x => (x.kilitli || !x.sahibi) && !l.some(m => m.r === x)); if (!l.length && !k.length) return tam ? '<h3>Canlı işler</h3><p class="bos">Şu an bilgisayarlarda süren montaj yok. Claude’a montaj verilince burada görünür.</p>' : '';
  const g = CN.tum ? l : l.slice(0, tam ? 6 : 3); return `<section class="cnB"><h3>Canlı işler${l.length > g.length || CN.tum ? btn('cnTum', '', CN.tum ? 'Azalt' : `Tümü (${l.length})`, '', 'duz') : ''}</h3>${g.map(satir).join('')}${k.map(x => `<article class="cnl" data-k="ck${x.id}"><header>${ik(x.kilitli ? 'lock' : 'users', 15)}<div><b>${esc(x.ad || 'Montaj')}</b><small>${esc(x.pc)}${x.kilitli ? ' · şifreli' : ''}</small></div></header><div class="cnD">${x.kilitli ? btn('cnGir', 'eye', 'Şifreyle aç', x.id) : btn('cnAcNo', 'eye', 'Canlı izle', x.id)}</div></article>`).join('')}</section>`;
}
U.canliAyar(bolum);

// ---------- açma ----------
const dosyalar = new Map(); // bilgisayardaki yol → indirilen küçük kopya
async function kopya(r, yol, ilerle) { const x = (r.medya || []).find(q => q.yol === yol && q.d); if (!x) return null; if (dosyalar.has(x.d)) return dosyalar.get(x.d); const f = new File([await P.canliDosya(x.d, ilerle)], x.ad, { type: 'video/mp4' }); dosyalar.set(x.d, f); return f; }
let pen; const pencere = (b, m, y) => { if (!pen) { pen = document.createElement('dialog'); pen.id = 'cnP'; pen.oncancel = e => { e.preventDefault(); vaz(); }; document.body.append(pen); } if (b == null) { pen.close?.(); return; } pen.innerHTML = `<form method="dialog"><h2>${esc(b)}</h2><p>${esc(m)}</p><u style="--y:${y || 0}%"></u><div class="ds"><button type="button" data-a="cnVaz">Vazgeç</button></div></form>`; if (!pen.open) pen.showModal(); };
let iptal = 0; const vaz = () => { iptal++; CN.acan = null; pencere(null); }; EY.cnVaz = vaz;
export async function ac(cihaz, montaj, no, mudahale) {
  if (CN.acan) return; if (S.mesgul) return emit('mesgul'); const sira = ++iptal, dur = () => sira !== iptal; CN.acan = montaj || no; let ad = '';
  try {
    if (S.p.canli && ben() && S.gecmis.length && !await sor('Düzeltmen gönderilmedi', '<p>Başka iş açarsan bu işteki düzeltmen projede kalır, bilgisayara gitmez. Claude beklemeyi bırakır.</p>', 'Yine de aç')) return; if (S.p.canli && ben()) P.rpc('studyo_canli_iste', { p_id: S.p.canli.no, p_islem: 'vazgec' }).catch(() => { });
    pencere('Canlı iş açılıyor', 'Bilgisayara haber veriliyor'); no = no || await P.rpc('studyo_canli_ac', { p_cihaz: cihaz, p_montaj: montaj }); if (dur()) return;
    const bas = Date.now(); let r; for (;;) { r = await P.canliSatir(no); if (dur()) return; if (!r) throw new Error('İş bulunamadı'); ad = r.ad; if (r.durum === 'hata') throw new Error(r.mesaj || 'Bilgisayar işi açamadı'); const rop = r.plan && (r.medya || []).find(x => x.rol === 'roportaj' && x.d); if (r.durum !== 'aciliyor' && rop) break; const [, a, b] = /(\d+)\/(\d+)/.exec(r.mesaj) || []; pencere(ad || 'Canlı iş açılıyor', r.mesaj || (Date.now() - bas > 25000 ? 'Bilgisayar hazırlanıyor. Uzun röportajda birkaç dakika sürebilir.' : 'Bilgisayar hazırlanıyor'), b ? (a - .5) / b * 60 : 3); if (Date.now() - bas > 60000 && !r.mesaj && !r.plan) throw new Error('Bilgisayar cevap vermedi. Açık ve internete bağlı olduğundan emin ol'); if (Date.now() - bas > 15 * 6e4) throw new Error('Görüntüler zamanında gelmedi, biraz sonra yeniden dene'); await C.bekle(1500); }
    const L = [r.plan.roportaj, ...new Set((r.plan.detaylar || []).map(d => d.dosya))]; for (let i = 0; i < L.length; i++) { pencere(ad, `Görüntüler indiriliyor (${i + 1}/${L.length})`, 60 + i / L.length * 35); await kopya(r, L[i], o => pen.querySelector('u')?.style.setProperty('--y', 60 + (i + o) / L.length * 35 + '%')); if (dur()) return; }
    pencere(ad, 'Çizelge kuruluyor', 96); CN.r = null; const not = await PL.canliKur(r.plan, y => kopya(r, y), r.ad); if (dur()) return; S.p.canli = { no, cihaz: r.cihaz, montaj: r.montaj, plan_no: r.plan_no, ad: r.ad }; await C.kaydetSimdi(); CN.r = r; pencere(null); emit('proje'); bar(); izlemeyeBasla(); if (document.body.classList.contains('hizli')) EY.mSek('kurgu');
    if (not.length) await sor('Canlı iş açıldı', `<p>Şunları bil:</p><ul class="nt">${dolu(not)}</ul>`, 'Tamam'); if (mudahale && r.durum !== 'mudahale') EY.cnMudahale(); else if (!not.length) bildir(`${pcAd(r.cihaz)}: “${r.ad}” canlı açık.`);
  } catch (e) { if (!dur()) { pencere(null); bildir('Açılamadı: ' + e.message, 'kotu'); } } finally { if (sira === iptal) CN.acan = null; cizdir('ajan', 'pc'); emit('pc'); }
}

// ---------- izleme ----------
let z, sonBak = 0, bakiyor = false; const izlemeyeBasla = () => { clearInterval(z); if (!S.p.canli) return; bak(); z = setInterval(bak, 3500); };
async function bak() {
  const c = S.p.canli; if (!c || bakiyor || P.PC.durum !== 'bagli' || (document.hidden || window.studyoArkada) && !ben()) return; bakiyor = true;
  try {
    if (Date.now() - sonBak > 55000) { sonBak = Date.now(); P.rpc('studyo_canli_iste', { p_id: c.no, p_islem: 'bak' }).catch(() => { }); }
    const e = CN.r, r = await P.canliSatir(c.no, c.plan_no); if (S.p.canli !== c) return; if (!r) { CN.r = { durum: 'kapandi', medya: [] }; return bar(); } const once = e && e.durum === 'mudahale' && e.kim === P.PC.uid; CN.r = r; CN.pc = r.pc;
    if (once && !ben()) { if (kirliMi() && !/gonderildi|cikiyor|bitti/.test(r.durum)) await yedekle(); if (/izleniyor/.test(r.durum) && r.mesaj) bildir(r.mesaj, 'kotu'); else if (r.durum === 'mudahale' || r.durum === 'duruyor') bildir(`${r.kim_ad || 'Başka biri'} bu işi devraldı. Düzeltmen ayrı projede duruyor.`, 'kotu'); }
    if (r.plan && r.plan_no !== c.plan_no && !(once && ben())) await tazele(r); // sen düzeltirken bilgisayardaki değişiklik çizelgeyi ezmez
    if (!once && ben()) { S.gecmis = []; S.ileri = []; if (S.p.plan) S.p.plan.imza = PL.imzaAl(); bildir('Claude bekliyor. Şimdi düzeltebilirsin.'); emit('proje'); ekler(); }
    if (e && r.mesaj && r.mesaj !== e.mesaj && /çıkmadı|yarıda|Gönderilemedi/.test(r.mesaj)) bildir(r.mesaj, 'kotu'); if (e && e.durum !== 'bitti' && r.durum === 'bitti') bildir('Tam kalite video bilgisayarda hazır.');
  } catch (h) { CN.hata = h.message; } finally { bakiyor = false; bar(); }
}
const sirali = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v), c_ayni = p => sirali(p) === sirali(S.p.plan?.ham);
const kirliMi = () => !!S.p.plan && S.p.plan.imza !== PL.imzaAl();
async function yedekle() { const y = JSON.parse(JSON.stringify(S.p)); y.id = C.uid('p'); y.ad = S.p.ad + ' (düzeltmem)'; y.canli = null; y.plan = null; y.zaman = Date.now(); await C.depo.koy('proje', y.id, y); }
let taz = false; async function tazele(r) { if (taz || S.mesgul) return; if (c_ayni(r.plan) && !kirliMi()) { S.p.canli.plan_no = r.plan_no; return; } taz = true; try { const t = S.t; await PL.canliTazele(r.plan, y => kopya(r, y)); S.p.canli.plan_no = r.plan_no; S.t = Math.min(t, Math.max(0, C.sure() - .04)); await C.kaydetSimdi(); emit('proje'); emit('zaman'); } finally { taz = false; } }
// klasördeki öteki detaylar: düzeltmeye geçince Medya paneline gelir
async function ekler() { const c = S.p.canli; for (const x of CN.r?.medya || []) { if (S.p.canli !== c || !ben()) return; if (x.rol !== 'detay' || !x.d || S.p.medya.some(m => m.yol === x.yol)) continue; try { const f = await kopya(CN.r, x.yol); if (S.p.canli === c && f && !S.p.medya.some(m => m.yol === x.yol)) { await M.medyaEkle(f, 'k_detay', { yol: x.yol }); emit('medya'); } } catch { } } }

// ---------- üst şerit ----------
let el; function bar() {
  if (!el) { el = document.createElement('div'); el.id = 'cnS'; el.setAttribute('role', 'status'); } const c = S.p.canli, h = document.body.classList.contains('hizli'), yer = h ? $('mobil') : $('pro'); document.body.classList.toggle('cnv', !!c); document.body.classList.toggle('cnk', kilitli()); if (!c) { el.remove(); el._h = ''; return; } if (el.parentNode !== yer) yer.insertBefore(el, h ? yer.children[1] : yer.querySelector('#calisma'));
  const r = CN.r, pc = pcAd(c.cihaz), m = r?.is, ac = !r?.pcKapali, B = (a, i, y, s = '') => btn(a, i, y, '', s), D = !r ? ['', 'Bağlanıyor', ''] : r.durum === 'kapandi' ? ['', 'Bu iş bilgisayarda kapandı. Proje sende duruyor.', B('cnBirak', 'x', 'Kapat')] : !ac ? ['so', `${pc} şu an kapalı ya da internete bağlı değil`, B('cnBirak', 'x', 'Kapat')]
    : r.durum === 'duruyor' ? ['be', r.kim === P.PC.uid ? (r.mesaj || 'Claude durduruluyor') + ', birazdan düzeltebilirsin' : `${r.kim_ad} düzeltmeye geçiyor`, r.kim === P.PC.uid ? B('cnVazgec', 'x', 'Vazgeç') : '']
    : ben() ? ['sen', r.mesaj || 'Sen düzeltiyorsun, Claude bekliyor', B('cnVazgec', 'x', 'Vazgeç') + B('cnGonder', 'send', h ? 'PC’ye gönder' : 'Tamam, PC’ye gönder', 'ana')]
    : r.durum === 'mudahale' ? ['be', `${r.kim_ad || 'Başka biri'} düzeltiyor`, r.sahibi ? B('cnDevral', 'hand', 'Devral') : '']
    : r.durum === 'gonderildi' || r.durum === 'birakiliyor' ? ['be', r.durum === 'gonderildi' ? 'Düzeltmen bilgisayara gidiyor' : 'Montaj Claude’a geri veriliyor', '']
    : r.durum === 'cikiyor' ? ['be', `${r.mesaj || 'Video çıkıyor'} · %${r.yuzde}`, '', r.yuzde]
    : r.durum === 'bitti' ? ['iyi', `Tam kalite video ${pc}’de hazır. Claude kaldığı yerden sürdürür.`, (r.medya.some(x => x.rol === 'cikti' && x.d) ? B('cnIzle', 'play', 'İzle') : '') + (r.izler ? '' : B('cnMudahale', 'hand', 'Yeniden düzelt')) + B('cnBirak', 'x', 'Kapat')]
    : [m?.durum === 'calisiyor' ? 'can' : '', r.mesaj || (m ? asama(m) || 'Bekliyor' : 'Canlı izliyorsun') + (m && m.durum === 'calisiyor' ? ` · %${m.yuzde}` : ''), (r.izler ? '' : B('cnMudahale', 'hand', 'Müdahale et', 'ana')) + B('cnBirak', 'x', 'Kapat'), m?.durum === 'calisiyor' ? m.yuzde : 0];
  const y = `<i class="${D[0]}"></i><p><b>${esc(pc)}</b> <span>${esc(D[1])}</span></p>${D[2]}${D[3] ? `<u style="--y:${D[3]}%"></u>` : ''}`; if (el._h !== y) { el._h = y; el.innerHTML = y; }
}

// ---------- düğmeler ----------
const iste = async (i, ek = {}) => { const c = S.p.canli; if (!c) return; try { await P.rpc('studyo_canli_iste', { p_id: c.no, p_islem: i, ...ek }); await bak(); return true; } catch (e) { bildir(e.message, 'kotu'); await bak(); return false; } };
const bol = v => String(v).split('|');
Object.assign(EY, {
  cnAc: v => ac(...bol(v)), cnMud: v => ac(...bol(v), null, true), cnAcNo: v => ac(null, null, +v), cnTum: () => { CN.tum = !CN.tum; cizdir('ajan', 'pc'); emit('pc'); },
  cnMudahale: () => iste('mudahale'), cnVazgec: async () => { if (kirliMi() && !await sor('Düzeltmeyi bırak', '<p>Yaptığın değişiklik bilgisayara gitmez, Claude kendi kurgusuyla sürdürür. Bir kopyası Projeler’de kalır.</p>', 'Bırak')) return; if (kirliMi()) { await yedekle(); S.p.canli.plan_no = -1; } await iste('vazgec'); },
  cnDevral: async () => { if (await sor('Devral', `<p>${esc(CN.r?.kim_ad || 'Bu kişi')} şu an düzeltiyor. Devralırsan onun göndermediği değişiklik bilgisayara gitmez.</p>`, 'Devral')) iste('mudahale', { p_zorla: true }); },
  cnBirak: async () => { if (ben() && !await iste('vazgec')) return; const p = C.yeniProje('Yeni proje'); clearInterval(z); CN.r = null; await U.projeAc(p); },
  cnIzle: async () => { const x = CN.r?.medya.find(q => q.rol === 'cikti' && q.d); if (!x) return; try { const u = URL.createObjectURL(await P.canliDosya(x.d)); await sor(CN.r.ad, `<video class="dvd dik" src="${u}" controls autoplay playsinline></video><p>Bu küçük kopya. Tam kalitesi ${esc(pcAd(S.p.canli.cihaz))}’de.</p>`, 'Tamam'); URL.revokeObjectURL(u); } catch (e) { bildir(e.message, 'kotu'); } },
  cnGonder: async () => { if (!ben()) return bildir('Önce Müdahale et’e bas.'); const { p, sorun, kayip } = PL.planaCevir(), L = (b, l) => `<p>${b}</p><ul class="nt">${dolu(l)}</ul>`; if (sorun.length) return void await sor('Önce şunları düzelt', L('Bilgisayar bu haliyle video çıkaramaz:', sorun), 'Tamam');
    if (!await sor('PC’ye gönder', `${kayip.length ? L('Şunlar bilgisayarın çıkardığı videoda olmaz:', kayip) : ''}<p>${esc(pcAd(S.p.canli.cihaz))} tam kalite videoyu çıkarır, sonra Claude kaldığı yerden sürdürür. Gruba bir şey gitmez.</p>`, kayip.length ? 'Yine de gönder' : 'Gönder')) return; if (await iste('kaydet', { p_plan: p })) { if (S.p.plan) S.p.plan.imza = PL.imzaAl(); bildir('Düzeltmen gönderildi.'); } },
  cnSifre: async id => { const x = CN.liste.find(q => q.id === +id); const r = await sor('Başkasıyla paylaş', `<p>Bu işi yalnız sen${x?.sahibi && P.PC.sahip ? ' ve bilgisayarın sahibi' : ''} görüyorsun. Şifre koyarsan ekipten biri göz simgesine basıp şifreyle açabilir.</p><label>Şifre<input name="s" autocomplete="off" placeholder="En az 4 karakter"></label>${x?.sifreli ? '<p>Boş bırakırsan paylaşım kapanır.</p>' : ''}`, x?.sifreli ? 'Kaydet' : 'Paylaş'); if (!r) return; try { await P.rpc('studyo_canli_sifre', { p_id: +id, p_sifre: r.s }); bildir(r.s.trim() ? 'Şifreyi bilen açabilir.' : 'Paylaşım kapandı.'); await listele(); cizdir('ajan', 'pc'); emit('canli'); } catch (e) { bildir(e.message, 'kotu'); } },
  cnGir: async id => { const r = await sor('Şifreyle aç', '<label>Şifre<input name="s" type="password" autocomplete="off"></label>', 'Aç'); if (!r) return; try { if (!await P.rpc('studyo_canli_gir', { p_id: +id, p_sifre: r.s })) return bildir('Şifre yanlış.', 'kotu'); await listele(); ac(null, null, +id); } catch (e) { bildir(e.message, 'kotu'); } }
});
on('canlikilit', () => { if (!CN.uy || Date.now() - CN.uy > 4000) { CN.uy = Date.now(); bildir(CN.r?.izler ? 'Bu işi yalnız izliyorsun.' : CN.r?.durum === 'bitti' ? 'Değiştirmek için Yeniden düzelt’e bas.' : 'Şu an izliyorsun. Değiştirmek için Müdahale et’e bas.'); } });
C.kilitAyar(kilitli);
let sonL = 0; on('pc', async () => { if (P.PC.durum === 'bagli' && Date.now() - sonL > 5000 && !CN.yok) { sonL = Date.now(); const o = JSON.stringify(CN.liste) + CN.var; await listele(); if (o !== JSON.stringify(CN.liste) + CN.var) { cizdir('ajan', 'pc'); emit('canli'); } } bar(); if (S.p.canli && !CN.r && !CN.acan) izlemeyeBasla(); });
let sonP = ''; on('proje', () => { const n = S.p.canli?.no || ''; if (n !== sonP) { sonP = n; if (!CN.acan) { CN.r = null; clearInterval(z); if (n && P.PC.durum === 'bagli') izlemeyeBasla(); } } bar(); }); on('kip', () => setTimeout(bar, 60)); document.addEventListener('visibilitychange', () => document.hidden || bak());
