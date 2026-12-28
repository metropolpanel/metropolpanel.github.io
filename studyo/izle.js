// Ders videoları: telefonda "İzle" bölümü ve tam ekran oynatıcı. Bilgisayarda Öğrenelim penceresi de aynı listeyi kullanır
import * as C from './cekirdek.js';
import * as M from './motor.js';
import * as U from './arayuz.js';
import { ik } from './ikon.js';
const { S, $, esc, emit } = C, { EY, btn, bildir } = U, SUR = '4';
export const VID = [
  { n: 5, ad: 'Telefonda montaj', ac: 'Videoyu yükle, montajı başlat, düzelt, onayla. Hepsi telefondan.', dik: 1, tel: 1 },
  { n: 1, ad: 'Paneli tanıyalım', ac: 'Bilgisayarda ekranda ne nerede duruyor.' },
  { n: 2, ad: 'Elle montaj', ac: 'Kesme, detay, sabit parçalar, reklam ve KJ.' },
  { n: 3, ad: 'Efekt, geçiş ve renk', ac: 'Yakınlaştırma, geçişler, ışık ve renk.' },
  { n: 4, ad: 'Hibrit, otomatik ve çıktı', ac: 'Ajanlarla çalışma, onay ve gruba gönderme.' },
  { n: 6, ad: 'Yeni eklenenler', ac: 'Toplu silme, çakılı satırlar, eşit ses ve ötekiler.' }];
export const yol = n => `ders/${n}.mp4?s=${SUR}`, bak = n => VID.find(v => v.n === +n); const var_ = new Map(); export const varMi = n => var_.has(+n);
export async function kur() { await Promise.all(VID.map(async v => { try { const r = await fetch(yol(v.n), { method: 'HEAD' }); if (r.ok) var_.set(v.n, 1); } catch { } })); emit('izle'); }
const iz = () => U.lsAl('izlendi', {}), liste = () => VID.filter(v => varMi(v.n));
export const bolum = () => { const l = liste(), y = iz(); return `<h2>İzle ve öğren</h2>${l.length ? '' : '<p class="bos">Videolar yüklenemedi. İnternetini kontrol edip yeniden dene.</p>'}${l.map(v => `<button class="vdK${v.dik ? ' dik' : ''}" data-a="vidAc" data-v="${v.n}" data-k="vd${v.n}"><i><img src="ders/${v.n}.jpg?s=${SUR}" alt="" loading="lazy">${ik('circle-play', 30)}</i><span><b>${esc(v.ad)}</b><small>${esc(v.ac)}</small>${y[v.n] === 1 ? `<em>${ik('check', 14)} İzlendi</em>` : y[v.n] > 0 ? '<em>Yarım kaldı, kaldığı yerden açılır</em>' : v.tel ? '<em>Bu telefon için</em>' : ''}</span></button>`).join('')}`; };
let k, v, hz = 1;
function ac(n) { if (v) v.ontimeupdate = v.onerror = v.onended = null; const b = bak(n), l = liste(), s = l[l.indexOf(b) + 1]; M.oynaDur(false); if (!k) { k = document.createElement('div'); k.id = 'vdo'; k.setAttribute('role', 'dialog'); k.setAttribute('aria-modal', 'true'); document.body.append(k); } k.hidden = false; k.className = b.dik ? 'dik' : ''; k.dataset.n = n;
  k.innerHTML = `<header><b>${esc(b.ad)}</b>${btn('vidKapat', 'x', '', '', 'duz', 'Kapat')}</header><video src="${yol(n)}" poster="ders/${n}.jpg?s=${SUR}" playsinline controls autoplay controlslist="nodownload noplaybackrate" disablepictureinpicture></video><footer>${btn('vidGeri', 'rotate-ccw', '10 sn')}${btn('vidHiz', 'gauge', hz.toLocaleString('tr-TR') + '×')}${btn('vidTam', 'maximize', 'Tam ekran')}${s ? btn('vidAc', 'skip-forward', 'Sıradaki', s.n, 'ana') : ''}</footer>`;
  v = k.querySelector('video'); v.playbackRate = v.defaultPlaybackRate = hz; const y = iz()[n]; v.onloadedmetadata = () => { v.playbackRate = hz; if (y > 1 && y < v.duration - 3) v.currentTime = y; }; let z = 0; v.ontimeupdate = () => { if (Math.abs(v.currentTime - z) < 2) return; z = v.currentTime; yaz(n, v.currentTime > v.duration * .92 ? 1 : Math.max(1.01, z)); }; v.onended = () => yaz(n, 1); v.onerror = () => bildir('Video açılamadı. İnternetini kontrol et.', 'kotu'); v.play().catch(() => { }); k.querySelector('[data-a=vidKapat]').focus(); }
const yaz = (n, d) => { const y = iz(); if (y[n] === 1) return; y[n] = d; U.lsKoy('izlendi', y); };
function kapat() { if (!k || k.hidden) return; if (v) v.ontimeupdate = v.onerror = v.onended = null; v?.pause(); v?.removeAttribute('src'); v?.load(); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); k.hidden = true; k.innerHTML = ''; emit('izle'); }
const kilit = a => { try { screen.orientation?.lock?.(a)?.catch(() => { }); } catch { } };
Object.assign(EY, { vidAc: n => ac(+n), vidKapat: kapat, vidGeri: () => { v.currentTime = Math.max(0, v.currentTime - 10); v.play().catch(() => { }); }, vidHiz: (_, b) => { hz = hz === 1 ? 1.25 : hz === 1.25 ? 1.5 : hz === 1.5 ? .75 : 1; v.playbackRate = v.defaultPlaybackRate = hz; b.lastChild.textContent = hz.toLocaleString('tr-TR') + '×'; }, vidTam: async () => { try { if (v.requestFullscreen) { await v.requestFullscreen(); if (!bak(k.dataset.n).dik) kilit('landscape'); } else v.webkitEnterFullscreen(); } catch { bildir('Bu tarayıcı tam ekran açmadı. Telefonu yan çevirebilirsin.'); } },
  // Montajı telefonda bütün ekranda izleme
  mTam: () => { const o = $('mOyn'), a = o.classList.toggle('tam'); const b = o.querySelector('[data-a=mTam]'); b.innerHTML = ik(a ? 'x' : 'maximize', 20); b.setAttribute('aria-label', a ? 'Küçült' : 'Bütün ekranda izle'); if (a) { o.requestFullscreen?.().catch(() => { }); if (!S.oynuyor) M.oynaDur(true); } else if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); M.boyutla(); emit('zaman'); } });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { try { screen.orientation?.unlock?.(); } catch { } const o = $('mOyn'); if (o?.classList.contains('tam')) EY.mTam(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && k && !k.hidden) { e.preventDefault(); e.stopPropagation(); kapat(); } }, true);
