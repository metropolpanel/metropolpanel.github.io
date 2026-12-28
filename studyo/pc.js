// PC merkezi: mevcut Metropol Panel altyapısına bağlanır (aynı oturum, aynı komut tablosu, aynı onay akışı). Yeni tablo ya da sunucu kuralı eklemez.
import { emit, bekle } from './cekirdek.js';
const ADRES = 'https://juzziuloxagsrkyfyrvs.supabase.co', ANAHTAR = 'sb_publishable_8IxsY5EGN7QYPSFsl2nkdg_DfMhdMbr';
export const PC = { durum: 'kapali', neden: '', rol: null, cihaz: null, pcler: [], isler: [], alt: [], onay: {}, soru: [], reklam: [], z: 0, hata: '' };
export const uygun = () => /(^|\.)metropolpanel\.github\.io$/.test(location.hostname) || !!window.__sb;
let sb; const acik = c => c.son_sinyal && Date.now() - new Date(c.son_sinyal) < 60000;
export async function baglan() {
  if (!uygun()) { PC.durum = 'yok'; PC.neden = 'Bu önizleme panel hesabına bağlanamaz. Stüdyo metropolpanel.github.io içine eklendiğinde PC ajanları, onay ve revize burada çalışır.'; return emit('pc'); }
  PC.durum = 'baglaniyor'; emit('pc');
  try { if (window.__sb) sb = window.__sb; else { await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = () => no(new Error('Bağlantı kütüphanesi yüklenemedi')); document.head.append(s); }); sb = supabase.createClient(ADRES, ANAHTAR); }
    const { data } = await sb.auth.getSession(); if (!data.session) { PC.durum = 'giris'; PC.neden = 'Önce panelde oturum aç, sonra bu sayfayı yenile.'; return emit('pc'); } const u = data.session.user; PC.uid = u.id;
    const y = await sb.from('yonetici').select('uid').eq('uid', u.id).maybeSingle(); if (y.data) PC.rol = 'yonetici'; else { const p = await sb.from('personel').select('cihaz').eq('uid', u.id).maybeSingle(); if (p.data) { PC.rol = 'personel'; PC.cihaz = p.data.cihaz; } } if (!PC.rol) { PC.durum = 'giris'; PC.neden = 'Bu hesabın panel yetkisi yok ya da sistem şu an kullanıma kapalı.'; return emit('pc'); }
    PC.durum = 'bagli'; await yenile(); reklamYenile();
    setInterval(() => { const s = +new Date().toLocaleString('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }); if (!document.hidden && !window.studyoArkada && izleniyor && s >= 8 && s < 21) yenile(); }, 6000); // 21:00-08:00 arası otomatik sorgu yok (panel kuralı)
  } catch (e) { PC.durum = 'hata'; PC.neden = e.message; } emit('pc'); }
export const reklamYenile = async () => { const { data } = await sb.from('reklam_bulut').select('id,firma,dosya,url,kategori,sure,bx,by,bw,bh,kullanildi,oncelik,tur_no').eq('aktif', true).order('kullanildi').order('firma'); if (data) PC.reklam = data; emit('pc'); };
// Uzaktan işlerin panele yüklenen videoları
export const uzakDosya = async () => { const o = [], k = await sb.storage.from('uzak').list('', { limit: 100 }); if (k.error) throw new Error(k.error.message); for (const d of k.data || []) { if (d.id) continue; const l = await sb.storage.from('uzak').list(d.name, { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } }); if (l.error) throw new Error(l.error.message); for (const f of l.data || []) if (f.id) o.push({ yol: d.name + '/' + f.name, cihaz: d.name, boyut: f.metadata?.size || 0, z: Date.parse(f.created_at) }); } return o; };
export const uzakSil = async y => { const { data, error } = await sb.storage.from('uzak').remove(y); if (error) throw new Error(error.message); return (data || []).length; };
let izleniyor = false, suruyor; export const izle = v => { if (v && !izleniyor && PC.durum === 'bagli') { izleniyor = true; yenile(); } izleniyor = v; };
export const yenile = () => suruyor ||= (async () => { try { const f = q => PC.rol === 'personel' ? q.eq('cihaz', PC.cihaz) : q, [c, a, b, o, s] = await Promise.all([sb.from('cihaz').select('id,ad,son_sinyal,bilgi'), f(sb.from('komut').select('id,cihaz,durum,sonuc,olusturma,veri,gonderen').eq('tur', 'uzak')).order('id', { ascending: false }).limit(12), f(sb.from('komut').select('id,cihaz,tur,durum,sonuc,olusturma,veri').in('tur', ['uzak_montaj', 'uzak_revize'])).order('id', { ascending: false }).limit(60), sb.from('uzak_onay').select('*').order('is_no', { ascending: false }).limit(12), sb.rpc('montaj_sorular')]);
  const h = [c, a, b, o].find(x => x.error); if (h) throw h.error; PC.pcler = (c.data || []).filter(x => x.id !== 'yayin' && x.bilgi?.surum).map(x => ({ id: x.id, ad: x.id === 'ofis' ? 'Tuna PC' : x.ad || x.bilgi.ad || x.id, acik: acik(x), sinyal: x.son_sinyal, surum: x.bilgi.surum, claude: x.bilgi.claude, isler: x.bilgi.montajlar || [] })); PC.isler = a.data || []; PC.alt = b.data || []; PC.onay = Object.fromEntries((o.data || []).map(x => [x.is_no, x])); PC.soru = s.data || []; PC.z = Date.now(); PC.hata = ''; } catch (e) { PC.hata = e.message; } emit('pc'); })().finally(() => suruyor = null);
export const rpc = async (ad, par) => { const { data, error } = await sb.rpc(ad, par); if (error) throw new Error(error.message); return data; };
export const dinle = (tablo, f) => { try { sb.channel('studyo_' + tablo).on('postgres_changes', { event: '*', schema: 'public', table: tablo }, f).subscribe(); } catch { } };
const yap = async f => { const { error } = await f(); if (error) throw new Error(error.message); await yenile(); };
export const montajGonder = v => yap(() => sb.from('komut').insert({ tur: 'uzak', cihaz: v.cihaz, veri: { url: v.url, isim: v.isim, unvan: v.unvan, firma: v.firma || v.isim, konum: '', otomatik: true, ...(v.infografik ? { infografik: true } : {}), ...(v.kj ? { kj: v.kj } : {}), ...(v.ek ? { ek: v.ek } : {}) } }));
export const onayla = (i, k, s) => yap(() => sb.rpc('uzak_onayla', { p_is: i, p_kisim: k, p_surum: s }));
export const revize = (i, k, n) => yap(() => sb.rpc('uzak_revize_et', { p_is: i, p_kisim: k, p_not: n }));
export const iptal = (i, z) => yap(() => sb.rpc('uzak_kurtar', { p_is: i, p_zorla: !!z }));
export const basla = i => yap(() => sb.rpc('uzak_basla', { p_is: i }));
export const cevapla = (i, s, n) => yap(() => sb.rpc('montaj_cevapla', { p_id: i, p_secim: s || null, p_not: n || null }));
export const claudeYaz = (cihaz, metin) => yap(() => sb.from('komut').insert({ tur: 'claude', cihaz, veri: { metin } }));
// Panelde serbest cümleler PC'deki Claude'a sorulur; yalnız JSON döner, PC'de dosyaya dokunmaz
const sorPc = () => PC.pcler.find(p => p.id === (PC.rol === 'personel' ? PC.cihaz : 'ofis') && p.acik);
export const claudeHazir = () => PC.durum === 'bagli' && !!sorPc();
export async function claudeSor(istem) { const p = sorPc(), { data, error } = await sb.from('komut').insert({ tur: 'claude', cihaz: p.id, veri: { metin: 'Bu bir metin sorusudur. Hiçbir dosyaya, araca ya da ajana dokunma; yalnız istenen JSON\'u yaz, başka hiçbir şey yazma.\n\n' + istem } }).select('id').single(); if (error) throw new Error(error.message);
  for (let i = 0; i < 100; i++) { await bekle(2500); const { data: k } = await sb.from('komut').select('durum,sonuc').eq('id', data.id).maybeSingle(); if (k?.durum === 'hata') throw new Error('PC’deki Claude yanıt veremedi: ' + String(k.sonuc || '').slice(0, 160)); if (k?.durum === 'bitti') { const s = String(k.sonuc || ''), a = s.indexOf('{'), b = s.lastIndexOf('}'); try { return JSON.parse(s.slice(a, b + 1)); } catch { throw new Error('PC’deki Claude anlaşılır bir yanıt vermedi, tekrar dene.'); } } } throw new Error('PC’deki Claude zamanında yanıt vermedi.'); }
export const video = async (c, i) => { const { data, error } = await sb.storage.from('uzak').createSignedUrl(`${c}/${i}.mp4`, 3600); if (error || !data) throw new Error('Video bulunamadı (14 günden eski olabilir).'); return data.signedUrl; };
export const reklamIndir = async r => { const y = await fetch(r.url); if (!y.ok) throw new Error('Reklam indirilemedi'); return new File([await y.blob()], r.dosya, { type: /webm$/i.test(r.dosya) ? 'video/webm' : 'video/mp4' }); };
// Ajanın bildirdiği aşamadan hangi PC ajanının çalıştığını bulur
export const PCAJ = [['Deşifreci', /deşifre|transkri|dinle|yazıya/i], ['Kurgucu', /kurgu|montaj|render|taslak|kes/i], ['KJ yazarı', /kj|başlık|metin/i], ['Kapak tasarımcı', /kapak/i], ['Kontrolcü', /kontrol/i], ['Revizeci', /revize/i], ['Gönderici', /gönder|telegram/i]];
export const pcAjan = a => (PCAJ.slice().reverse().find(x => x[1].test(a || '')) || [''])[0];
