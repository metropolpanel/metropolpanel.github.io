// Merkezi montaj kuralları ve bitmiş sesin zorunlu denetimi. Kurallar panelden gelir (Ayarlar › Montaj Kuralları); PC araçları da aynı sürümü okur.
// Otomatik ve Hibrit'te konuşma kesimleri bitince ses ofis bilgisayarında yeniden dinlenir (yapay zekâsız, kalite.js --ses). Düzelebilen düzeltilir, kalan zaman koduyla yazılır.
import * as C from './cekirdek.js';
import * as M from './motor.js';
import * as P from './pc.js';
import { paket, birakCizelge, birakEkle, ozetAyar } from './konusma.js';
const { S, med, izde, bekle, emit } = C, HZ = 16000;
export const KU = { no: 0, ozet: '', esik: null, kurallar: [], acik: true, kaynak: '' };
ozetAyar(() => KU.ozet);   // v54: Stüdyo'da kurallar her hesapta ve her cihazda açıktır; kişiye bağlı anahtar kaldırıldı (panelden yapılan montajın kurallara uymamasının nedeni buydu)
export async function kuralAl() {
  let k = null; try { if (P.PC.durum === 'bagli') k = await P.rpc('montaj_kural_oku'); } catch { }
  if (k) C.depo.koy('ayar', 'merkez_kural', JSON.parse(JSON.stringify(k))); else { k = await C.depo.al('ayar', 'merkez_kural').catch(() => null); if (!k) return KU; KU.kaynak = 'son bilinen'; }
  Object.assign(KU, { no: k.no, ozet: k.ozet, esik: k.icerik.esik, kurallar: k.icerik.kurallar.filter(q => q.aktif), acik: true }); return KU;
}
export const kuralEki = () => !KU.acik ? '' : `\nMERKEZİ KURAL SÜRÜMÜ ${KU.no} (CLAUDE.md kadar bağlayıcıdır): ${KU.kurallar.map(q => `${q.ad}: ${q.aciklama}${q.ifadeler.length ? ` [${q.ifadeler.join(', ')}]` : ''}`).join(' | ')}\n`;
const ropSes = p => p.klipler.filter(c => c.iz === 'a1' && c.tip === 'medya' && p.medya.find(m => m.id === c.mid)?.rol === 'roportaj').sort((a, b) => a.s - b.s);
export const sesImza = p => ropSes(p).map(c => [c.mid, c.ic.toFixed(2), c.d.toFixed(2), c.s.toFixed(2), c.hiz || 1].join()).join('|');
// Projenin kalite durumu: belge kesimlere bağlıdır, sonradan ses değişirse geçersizdir
export function kaliteAl(p) { if (!KU.acik || p.ders || !ropSes(p).length) return null; const k = p.kalite, t = { kural: KU.no, ihlal: [], diger: [], duzeltilen: [], tur: 0, sn: 0 };
  if (!k) return { ...t, sonuc: 'inceleme', diger: ['Bitmiş ses denetlenmedi'] }; if (k.imza !== sesImza(p)) return { ...k, sonuc: 'inceleme', ihlal: [], diger: ['Ses, denetimden sonra değişti'] }; if (k.ozet !== KU.ozet) return { ...k, sonuc: 'inceleme', ihlal: [], diger: [`Kurallar güncellendi (sürüm ${k.kural} → ${KU.no}), yeniden denetle`] }; return k; }
export const ihlalYaz = q => `${C.sn(q.a)} ${q.ad}: ${q.neden}${q.metin ? ` (“${q.metin.slice(0, 70)}”)` : ''}`;

export async function kurguSesi(ilerle) {   // çizelgedeki haliyle: kesilmiş konuşma, 16 kHz tek kanal
  const l = ropSes(S.p), N = Math.ceil(Math.max(...l.map(c => c.s + c.d)) * HZ), o = new Float32Array(N), ac = new Map(); let i = 0;
  try { for (const c of l) { if (!ac.has(c.mid)) { const gr = new M.MB.Input({ source: new M.MB.BlobSource(S.M[c.mid].blob), formats: M.MB.ALL_FORMATS }), tr = await gr.getPrimaryAudioTrack(); if (!tr || !await tr.canDecode()) throw new Error('Ses bu cihazda açılamıyor'); ac.set(c.mid, { gr, tr }); }
    const h = c.hiz || 1; for (let b = 0; b < c.d; b += 30) { const d = Math.min(30, c.d - b), p = await M.parcaOku(ac.get(c.mid).tr, c.ic + b * h, c.ic + (b + d) * h); if (!p) continue; const oc = new OfflineAudioContext(1, Math.max(1, Math.round(d * HZ)), HZ), bf = oc.createBuffer(p.k.length, p.n, p.r); p.k.forEach((x, n) => bf.copyToChannel(x, n)); const s = oc.createBufferSource(); s.buffer = bf; s.playbackRate.value = h; s.connect(oc.destination); s.start(); const x = (await oc.startRendering()).getChannelData(0), a = Math.round((c.s + b) * HZ); o.set(x.subarray(0, Math.max(0, Math.min(x.length, N - a))), a); } ilerle?.(++i / l.length); await bekle(0); } }
  finally { ac.forEach(x => x.gr.dispose?.()); } return paket(o, N); }

export async function* sesDenetle(kes) {   // kes(aralıklar): çizelgeden keser
  await kuralAl(); if (!KU.acik) return yield { y: 1, a: 'Merkezi kurallar bu hesapta henüz açılmadı' }; if (!ropSes(S.p).length) return yield { y: 1, a: 'Denetlenecek röportaj sesi yok' };
  const duzeltilen = []; let tur = 0, r = null, diger = [];
  if (P.PC.durum === 'bagli') await P.yenile(); if (P.motorPc()) { yield* motorDenetle(kes, duzeltilen); return; }
  for (;;) {
    let yol = [], id = null; try {
      yield { y: .03, a: 'Bitmiş ses hazırlanıyor' }; await P.yenile(); const pc = P.kalitePc(); if (!pc) throw new Error(P.konusmaPc() ? 'Açık bilgisayarda v53 güncellemesi kurulu değil' : 'Ofis bilgisayarı kapalı');
      const d = await kurguSesi(); yol = [await P.sesYukle(d.b, d.uz)]; id = await P.kaliteIste(pc.id, (await P.sesAdres(yol))[0]); const bas = Date.now(); let k;
      for (;;) { const g = (Date.now() - bas) / 1000; if (g > 360) throw new Error(`${pc.ad} 6 dakikada yanıt vermedi`); yield { y: .1 + .8 * (1 - Math.exp(-g / 40)), a: `${pc.ad} bitmiş sesi yeniden dinliyor${tur ? ` (${tur + 1}. tur)` : ''}` }; await bekle(2500); try { k = await P.konusmaBak(id); } catch { continue; } if (k === null) throw new Error('Denetim işi silinmiş'); if (k.durum === 'hata') throw new Error(String(k.sonuc || 'Denetim çalışmadı').slice(0, 160)); if (k.durum === 'bitti') break; }
      r = JSON.parse(k.sonuc); if (r.kural.ozet !== KU.ozet) throw new Error(`Bilgisayardaki kural sürümü farklı (${r.kural.no}, panelde ${KU.no})`);
    } catch (e) { diger = ['Bitmiş ses denetlenemedi: ' + e.message]; r = null; } finally { P.sesSil(yol); if (id) P.konusmaSil(id); }
    if (!r || tur >= KU.esik.otomatik_tur) break; const pay = KU.esik.birakilan / 2, l = r.ihlal.filter(q => q.oto && q.kural === (KU.kurallar.find(x => x.denetim === 'duraksama') || {}).id).map(q => ({ ...q, x: q.a < .02 ? 0 : q.a + pay, z: q.b - pay })).filter(q => q.z - q.x >= .08); if (!l.length) break;
    yield { y: .94, a: `${l.length} yer düzeltiliyor` }; kes(l.map(q => [q.x, q.z])); duzeltilen.push(...l.map(q => ({ ad: q.ad, a: q.a, b: q.b, neden: q.neden, sn: +(q.z - q.x).toFixed(2) }))); tur++; }
  const ihlal = r ? r.ihlal : []; S.p.kalite = { imza: sesImza(S.p), kural: KU.no, ozet: KU.ozet, sonuc: r && !ihlal.length ? 'gecti' : 'inceleme', ihlal, diger, duzeltilen, tur, sn: +(duzeltilen.reduce((t, q) => t + q.sn, 0) + (S.p.kesilenSn || 0)).toFixed(2), z: Date.now() }; C.kaydet(); emit('proje');
  yield { y: 1, a: S.p.kalite.sonuc === 'gecti' ? `Geçti (kural ${KU.no})${duzeltilen.length ? `, ${duzeltilen.length} yer düzeltildi` : ''}` : diger[0] || `İnceleme gerekli: ${ihlal.length} yer` };
}

// v54: çizelgenin son hali PC motorunda yeniden dinlenir. Motor kural ihlali bulursa kendisi düzeltir, kalan yerleri döner; çizelge ona göre kesilir ve yeniden denetlenir.
// Elle kesilmiş kurguya dokunulmaz, yalnız denetlenir. "Geçti" yalnız hiçbir şey kesilmeden temiz çıkan son dinlemede yazılır.
const DENEME = 3;
async function* motorDenetle(kes, duzeltilen) { let s = null, tur = 0, diger = [];
  for (;; ) { let yol = [], id = null, l = ropSes(S.p); const elle = l.some(c => c.el);
    try { yield { y: .03, a: 'Bitmiş ses hazırlanıyor' }; await P.yenile(); const pc = P.motorPc(); if (!pc) throw new Error('Ofis bilgisayarı kapalı'); const im = sesImza(S.p), d = await kurguSesi(); yol = [await P.sesYukle(d.b, d.uz)]; id = await P.motorIste(pc.id, { mod: 'bitmis', url: await P.sesAdres(yol), birak: birakCizelge(l), ...(elle ? { elle: true } : {}) }); const bas = Date.now(); let k, hz = 0;
      for (;;) { const g = (Date.now() - bas) / 1000; if (g > 27 * 60) throw new Error(`${pc.ad} zamanında yanıt vermedi`); await bekle(2500); try { k = await P.konusmaBak(id); hz = 0; } catch (e) { if (++hz > 20) throw e; continue; } if (k === null) throw new Error('Denetim işi silinmiş'); if (k.durum === 'hata') throw new Error(String(k.sonuc || 'Denetim çalışmadı').slice(0, 160)); if (k.durum === 'bitti') break; let a = null; try { a = JSON.parse(k.sonuc); } catch { } yield { y: .1 + .8 * (a?.y || 0) / 100, a: `${pc.ad}: ${a?.a || 'sırada'}${tur ? ` (${tur + 1}. kontrol)` : ''}` }; }
      const r = JSON.parse(k.sonuc); if (r.kural.ozet !== KU.ozet) throw new Error(`Bilgisayardaki kural sürümü farklı (${r.kural.no}, panelde ${KU.no})`); if (im !== sesImza(S.p)) throw new Error('Denetim sürerken ses değişti'); s = r.sesler[0];
    } catch (e) { s = null; diger = ['Bitmiş ses denetlenemedi: ' + e.message]; } finally { P.sesSil(yol); if (id) P.konusmaSil(id); }
    if (!s) break; birakEkle(l, s.birak); const at = []; let t = 0; for (const [a, b] of s.al) { if (a - t > .03) at.push([t, a]); t = Math.max(t, b); } if (s.sure - t > .06) at.push([t, s.sure]);
    if (elle || !at.length) break; if (tur >= DENEME) { diger = ['Düzeltmeler denetimden geçmedi, elle bak']; break; }
    yield { y: .94, a: `${at.length} yer düzeltiliyor` }; kes(at); duzeltilen.push(...s.kalite.duzeltilen); tur++; }
  if (s) diger.push(...s.kalite.diger); const ihlal = s ? s.kalite.ihlal : [], onc = ropSes(S.p).reduce((o, c) => o.has(c.mid) ? o : o.set(c.mid, S.p.medya.find(m => m.id === c.mid)?.konusma?.duzeltilen || []), new Map()), hep = [...[...onc.values()].flat(), ...duzeltilen];
  S.p.kalite = { imza: sesImza(S.p), kural: KU.no, ozet: KU.ozet, sonuc: s && !ihlal.length && !diger.length ? 'gecti' : 'inceleme', ihlal, diger, duzeltilen: hep, tur, sn: +(duzeltilen.reduce((a, q) => a + (q.sn || 0), 0) + (S.p.kesilenSn || 0)).toFixed(2), z: Date.now() }; C.kaydet(); emit('proje');
  yield { y: 1, a: S.p.kalite.sonuc === 'gecti' ? `Geçti (kural ${KU.no})${hep.length ? `, ${hep.length} yer düzeltildi` : ''}` : diger[0] || `İnceleme gerekli: ${ihlal.length} yer` }; }
