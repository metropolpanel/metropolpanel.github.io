import * as C from './cekirdek.js'; import * as M from './motor.js'; import * as U from './arayuz.js'; import * as B from './mobil.js'; import * as P from './pc.js';
import { ik } from './ikon.js';
const { S, $, on, emit } = C; document.querySelectorAll('[data-ik]').forEach(e => e.innerHTML = ik(e.dataset.ik, 15));
function kip(k, elle) { if (elle) U.lsKoy('kip', k); document.body.className = k; if (k === 'hizli') { M.oynat.kalite = .5; B.kur(); B.ciz(); } else U.yerlestir(); M.boyutla(); emit('zaman'); }
on('kip', k => kip(k, 1)); const oto = () => innerWidth < 760 || innerHeight < 480 && innerWidth < 1000 ? 'hizli' : 'pro'; let gen = innerWidth; addEventListener('resize', () => { if (innerWidth === gen) return; gen = innerWidth; if (!U.lsAl('kip')) { const k = oto(); if (!document.body.classList.contains(k)) kip(k); } });
U.kur(); kip(U.lsAl('kip') || oto());
(async () => { try { const s = await C.depo.al('ayar', 'son'), p = s && await C.depo.al('proje', s); if (p) { S.p = { ...C.yeniProje(), ...p }; emit('proje'); await M.medyaHazirla(); M.boyutla(); emit('proje'); emit('yeniproje'); setTimeout(() => import('./zaman.js').then(z => z.sigdir()), 80); } else { S.p = C.yeniProje('İlk proje'); emit('proje'); await U.varsayilanlar(); } } catch (e) { console.error(e); U.bildir('Proje açılamadı: ' + e.message, 'kotu'); } document.body.dataset.hazir = 1; emit('zaman'); emit('is'); P.baglan(); })();
$('geriP').hidden = !P.uygun(); addEventListener('pagehide', () => C.kaydetSimdi()); window.studyo = { C, M, U, P };
