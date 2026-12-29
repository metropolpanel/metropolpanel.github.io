// Yarım kalan çıktı (telefon, tablet): hazırlanan video telefona yazılır. Telefon paneli kapatsa bile stüdyo yeniden açılınca iş kendiliğinden,
// biten parçaların ardından sürer. localStorage'daki im sayesinde panel açılınca stüdyo da açılır.
import * as C from './cekirdek.js';
import * as A from './ajanlar.js';
import * as M from './motor.js';
import * as U from './arayuz.js';
import * as GN from './gonder.js';
const { S, on } = C, AD = 'yarimCikti', suren = j => j.ajan === 'cikti' && /sirada|calisiyor|durdu/.test(j.durum);
let L = [], hazir;
const yaz = () => { try { L.length ? localStorage.setItem('stYarimCikti', '1') : localStorage.removeItem('stYarimCikti'); } catch { } return C.depo.koy('ayar', AD, L); };
function izle() { let d = 0; for (const j of A.ISLER) { if (j.ajan !== 'cikti') continue; const i = L.findIndex(q => q.id === j.id); if (suren(j)) { if (i < 0 && !S.p.ders) { L.push({ id: j.id, o: j.par.o, p: j.par.p, z: Date.now(), n: 0, ek: { baslik: j.baslik, ...(j.gonder ? { gonder: j.gonder } : {}), ...(j.onaysiz ? { onaysiz: 1 } : {}) } }); d = 1; } } else if (i >= 0) { L.splice(i, 1); d = 1; } } if (d) yaz(); }
async function surdur() { await hazir; const l = L.filter(q => q.p.id === S.p.id && !A.ISLER.some(j => j.id === q.id)); if (!l.length) return; await M.medyaHazirla(); for (const q of l) { if (A.ISLER.some(j => j.id === q.id)) continue; q.n++; A.isEkle('cikti', { o: q.o, p: q.p }, { ...q.ek, id: q.id }); } yaz(); U.bildir('Yarım kalan video kaldığı yerden hazırlanıyor.'); }
export function kur() {
  hazir = C.depo.al('ayar', AD).then(async v => { const l = (v || []).filter(q => Date.now() - q.z < 864e5 && q.n < 6); const eski = (v || []).length - l.length; L = [...l, ...L]; if (eski || !L.length) await yaz(); if (!L.length) await M.parcaSil(); });
  on('is', () => hazir.then(izle)); on('yeniproje', surdur);
  // iPhone arka planda video hazırlatmaz: bunu bildirimle söyle, dönünce bildirimi kaldır
  document.addEventListener('visibilitychange', async () => { if (!M.iosMu || !('Notification' in window) || Notification.permission !== 'granted') return; try { if (document.hidden) { const j = A.ISLER.find(suren); if (j) await GN.swHaber(`Videon %${Math.round(j.y * 100)}’de bekliyor`, 'Panele dönünce kaldığı yerden sürer, başa sarmaz.', 'studyo-bekle'); } else (await (await navigator.serviceWorker?.getRegistration())?.getNotifications({ tag: 'studyo-bekle' }))?.forEach(n => n.close()); } catch { } });
}
