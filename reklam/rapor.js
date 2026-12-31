// Aylık firma raporu: hesap + PDF. Sayaçla aynı kural: yalnız onaylanan (durum=kullanildi) videolar.
(function (kok) {
  const AY = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  const istGun = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
  const trGun = g => g.split('-').reverse().join('.');
  const aySon = ay => ay + '-' + String(new Date(Date.UTC(+ay.slice(0, 4), +ay.slice(5, 7), 0)).getUTCDate()).padStart(2, '0');
  const ayKay = (ay, n) => { const d = new Date(Date.UTC(+ay.slice(0, 4), +ay.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  const ayAd = ay => AY[+ay.slice(5, 7) - 1] + ' ' + ay.slice(0, 4);
  const uzantisiz = s => (s || '').replace(/\.(mp4|mov|webm)$/i, '').trim();
  // Dosya adındaki yıl, sıra no ve "reklam/sm/yılbaşı" gibi ekler firma adına girmez: "ATASAY 2026-1" → "ATASAY"
  function firmaAd(s) {
    const a = uzantisiz(s).replace(/[()_\-]+/g, ' ').toLocaleUpperCase('tr').split(/\s+/).filter(k => k && !/^\d+$/.test(k) && !['REKLAM', 'SM', 'R', 'YILBAŞI'].includes(k)).join(' ');
    return a || uzantisiz(s).toLocaleUpperCase('tr');
  }
  // Farklı adla yüklenen ama aynı firma olanlar tek raporda birleşir (boşluksuz ad → ana ad)
  const AYNI = { 'BEĞENAL': 'BEĞENALTEKSTİL' };
  const anahtar = s => { const a = firmaAd(s).replace(/\s+/g, ''); return AYNI[a] || a; };
  const sureYaz = s => { s = Math.round(s); const d = Math.floor(s / 60); return d ? `${d} dk ${s % 60} sn` : `${s} sn`; };

  // OSB LED ekran oynatma süresi (sadece raporlarda): günde 125 gösterim × 8 sn; 49 firma × 8 sn + 5 dk diğer reklam, 7/24.
  // Firma ay içinde eklendiyse yalnız kalan günler sayılır (12'sinde giren, 30 çeken ayda 18 gün). Tam ay en çok 30 gün = 3.750 gösterim.
  // Reklamların hepsi LED'e 24.12.2026'da eklendi; daha önce depoya girenler o günden, sonrakiler kendi eklendiği günden sayılır.
  const LED_BAS = '2026-12-24', LED_GUN = 125, LED_SN = 8, gunFark = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
  const ledSure = n => { const dk = Math.round(n * LED_SN / 60), sa = Math.floor(dk / 60); return [sa && sa + ' saat', (dk % 60 || !sa) && dk % 60 + ' dk'].filter(Boolean).join(' '); };
  // depo: firmanın depodaki kayıtları (olusturma, bitis); kayit: { firma, gun } yayınlar (reklam dosyası yenilense de ilk giriş korunur)
  function led(firma, depo, kayit, bas, son, bugun) {
    const k = anahtar(firma), d = depo.filter(a => a.olusturma && anahtar(a.firma || a.dosya) === k); if (!d.length) return null;
    // Firmanın LED'de olduğu aralıklar; arada boşluk varsa (süresi bitip sonra yeniden giren) o günler sayılmaz
    const ar = d.map(a => ({ b: istGun(a.olusturma), s: a.bitis || '9999-12-31' })).sort((x, y) => x.b.localeCompare(y.b));
    // Dosya silinip yenisi yüklendiyse: ara vermeden (en çok 31 gün) süren eski yayınlar ilk girişi geriye taşır
    kayit.filter(x => anahtar(x.firma) === k).map(x => x.gun).sort().reverse().forEach(g => { if (g < ar[0].b && gunFark(g, ar[0].b) <= 31) ar[0].b = g; });
    const bl = [];
    ar.forEach(x => { const b = x.b > LED_BAS ? x.b : LED_BAS, p = bl[bl.length - 1]; if (x.s < b) return; if (p && (p.s >= b || gunFark(p.s, b) <= 1)) { if (x.s > p.s) p.s = x.s; } else bl.push({ b, s: x.s }); });
    const sinir = bugun < son ? bugun : son, ic = bl.filter(x => x.b <= sinir && x.s >= bas); if (!ic.length) return null;
    const gun = Math.min(30, ic.reduce((t, x) => { const bit = x.s < sinir ? x.s : sinir; return t + (x.b > bas ? gunFark(x.b, bit) : gunFark(bas, bit) + 1); }, 0));
    const giris = ic[0].b, icinde = giris > bas, cikis = ic[ic.length - 1].s;
    if (gun < 1) return null;
    return { gun, giris: icinde ? giris : null, cikis: cikis < son && cikis <= bugun ? cikis : null, satir: [['Günlük', String(LED_GUN), ledSure(LED_GUN)], [`Bu dönemde (${gun} gün)`, (gun * LED_GUN).toLocaleString('tr-TR'), ledSure(gun * LED_GUN)]] };
  }
  const ledNot = l => 'Denizli Organize Sanayi Bölgesi' + (l.giris ? ` · Giriş: ${trGun(l.giris)}` : '') + (l.cikis ? ` · Bitiş: ${trGun(l.cikis)}` : '');
  const ledHtml = l => l ? `<h2 style="font-size:15px;margin:28px 0 0">LED ekran oynatma süresi</h2><div class="m">${ledNot(l)}</div><table style="margin-top:8px"><tr><th>Dönem</th><th>Gösterim</th><th>Süre</th></tr>${l.satir.map(x => `<tr><td>${x.join('</td><td>')}</td></tr>`).join('')}</table>` : '';

  // bekleyen: o an hazırlanan videolar (durum=ayrildi); sayıya girmez, yalnız "hazırlanıyor" diye gösterilir
  // Depodan silinen reklamların süresi (sn): geçmiş yayınları raporda süresiz kalmasın. 19 DNT, 20 Ebru Tolun, 26 GSD Çelik, 32 Iveco Şahinler, 52 Uşaklı Hafız Yılbaşı
  const SILINEN_SURE = [[19, 8.5], [20, 10], [26, 8], [32, 10], [52, 10]];
  // Depodan silinen ama LED bitiş günü bilinen firmalar: PDF'te LED bölümü o güne kadar sayılır (Iveco: Tunahan, 31.12.2026)
  const SILINEN_DEPO = [{ id: 32, firma: 'IVECO ŞAHİNLER', dosya: 'iveco-sahinler.mp4', aktif: false, sure: 10, olusturma: '2026-12-17T20:11:18Z', bitis: '2026-12-31' }];
  function hazirla(kayit, depo, ay, bugun, bekleyen) {
    depo = [...depo, ...SILINEN_DEPO.filter(s => !depo.some(a => a.id === s.id))];
    const sure = new Map([...SILINEN_SURE, ...depo.map(a => [a.id, a.sure])]), gor = new Set(), firma = new Map();
    let ilk = null;
    // Yayından kalkan firma (depoda aktif kaydı yok; silinmiş olabilir): raporu durur, listenin en altında "Pasif" görünür
    const acik = new Set(depo.filter(a => a.aktif).map(a => anahtar(a.firma || a.dosya)));
    const ekle = ad => { const k = anahtar(ad), v = firma.get(k); const n = firmaAd(ad); if (!v) firma.set(k, { k, ad: n, satir: [] }); else if (n.length > v.ad.length) v.ad = n; return firma.get(k); };
    // Kayıtlı her reklam, kaydedildiği aydan itibaren raporda durur (hiç girmemişse 0 video)
    depo.filter(a => (a.aktif || a.bitis) && (!a.olusturma || istGun(a.olusturma).slice(0, 7) <= ay)).forEach(a => { const f = ekle(a.firma || a.dosya), g = a.olusturma && istGun(a.olusturma); if (g && (!f.kayitGun || g < f.kayitGun)) f.kayitGun = g; });
    kayit.forEach(k => {
      const gun = istGun(k.bitis || k.zaman); if (!ilk || gun < ilk) ilk = gun;
      (k.reklamlar || []).forEach(r => {
        const an = k.video + '|' + r.id; if (gor.has(an)) return; gor.add(an);
        if (gun.slice(0, 7) !== ay) return;
        ekle(r.firma || r.dosya).satir.push({ gun, t: k.bitis || k.zaman, video: uzantisiz(k.video), reklam: uzantisiz(r.firma || r.dosya), sure: Math.round(Number(sure.get(r.id))) || null });
      });
    });
    if (ay === bugun.slice(0, 7)) (bekleyen || []).filter(k => k.kaynak === 'telefon' || /\.mp4$/i.test(k.video)).forEach(k => (k.reklamlar || []).forEach(r => { const f = ekle(r.firma || r.dosya); (f.hazir = f.hazir || new Set()).add(k.kaynak === 'telefon' ? 'Telefon çekimi' : uzantisiz(k.video)); }));
    const liste = [...firma.values()].map(f => {
      f.hazir = [...(f.hazir || [])]; f.pasif = !acik.has(f.k);
      f.satir.sort((a, b) => a.t.localeCompare(b.t));
      f.video = new Set(f.satir.map(x => x.video)).size;
      f.cok = new Set(f.satir.map(x => x.reklam)).size > 1;
      f.sure = f.satir.length && f.satir.every(x => x.sure) ? f.satir.reduce((t, x) => t + x.sure, 0) : null;
      return f;
    }).sort((a, b) => a.pasif - b.pasif || b.video - a.video || a.ad.localeCompare(b.ad, 'tr'));
    let bas = ay + '-01', son = aySon(ay);
    const yayin = kayit.flatMap(k => (k.reklamlar || []).map(r => ({ firma: r.firma || r.dosya, gun: istGun(k.bitis || k.zaman) })));
    liste.forEach(f => { f.led = led(f.k, depo, yayin, bas, son, bugun); });
    const eksikBas = !!ilk && ilk > bas && ilk <= son, suruyor = bugun < son;
    if (eksikBas) bas = ilk; if (suruyor && bugun >= bas) son = bugun;
    return { ay, ad: ayAd(ay), bas, son, eksikBas, suruyor, liste };
  }

  function pdf(jsPDF, kaynak, r, f, ad, bugun) {
    const d = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    d.addFileToVFS('n.ttf', kaynak.normal); d.addFont('n.ttf', 'I', 'normal');
    d.addFileToVFS('b.ttf', kaynak.kalin); d.addFont('b.ttf', 'I', 'bold');
    const L = 20, R = 190, yaz = (t, x, y, p, kalin, renk, o) => { d.setFont('I', kalin ? 'bold' : 'normal'); d.setFontSize(p); d.setTextColor(renk || '#161b18'); d.text(t, x, y, o); };
    const GRI = '#5d6661', YES = '#1b8a3b', sag = { align: 'right' };
    d.setProperties({ title: `${ad} - ${r.ad} reklam yayın raporu`, author: 'Metropol TV' });
    d.addImage(kaynak.logo, 'PNG', L, 16, 48, 12.3, 'logo', 'FAST');
    yaz('Reklam Yayın Raporu', R, 21, 11, 1, null, sag); yaz(r.ad, R, 27, 10, 0, GRI, sag);
    d.setDrawColor(YES); d.setLineWidth(.6); d.line(L, 34, R, 34);
    d.setFont('I', 'bold'); d.setFontSize(20);
    const adS = d.splitTextToSize(ad, R - L); yaz(adS, L, 48, 20, 1);
    let y = 48 + (adS.length - 1) * 8.5 + 7;
    yaz(`Dönem: ${trGun(r.bas)} – ${trGun(r.son)}`, L, y, 10, 0, GRI); y += 16;
    yaz(String(f.video), L, y, 30, 1, YES); yaz('Reels videosunda yayınlandı', L, y + 7, 10, 0, GRI);
    if (f.sure) { yaz(sureYaz(f.sure), L + 80, y, 20, 1); yaz('toplam reklam süresi', L + 80, y + 7, 10, 0, GRI); }
    y += 20;
    const xV = L + 36, xS = f.cok ? 140 : R, genV = (f.cok ? 134 : 172) - xV;
    const bas = () => { yaz('No', L, y, 9, 1, GRI); yaz('Tarih', L + 11, y, 9, 1, GRI); yaz('Video', xV, y, 9, 1, GRI); if (f.cok) yaz('Reklam', xS, y, 9, 1, GRI); yaz('Süre', R, y, 9, 1, GRI, sag); d.setDrawColor('#9aa49e'); d.setLineWidth(.3); d.line(L, y + 2.5, R, y + 2.5); y += 8.5; };
    bas();
    f.satir.forEach((s, i) => {
      d.setFont('I', 'normal'); d.setFontSize(10);
      const v = d.splitTextToSize(s.video, genV), rk = f.cok ? d.splitTextToSize(s.reklam, 34) : [], h = Math.max(v.length, rk.length) * 4.8 + 4;
      if (y + h > 268) { d.addPage(); y = 24; bas(); }
      yaz(String(i + 1), L, y, 10, 0, GRI); yaz(trGun(s.gun), L + 11, y, 10); yaz(v, xV, y, 10); if (f.cok) yaz(rk, xS, y, 10);
      yaz(s.sure ? Math.round(s.sure) + ' sn' : '–', R, y, 10, 0, null, sag);
      d.setDrawColor('#e1e6e3'); d.setLineWidth(.2); d.line(L, y + h - 5.2, R, y + h - 5.2); y += h;
    });
    if (!f.satir.length) { yaz('Bu dönemde yayınlanan video yok.', L, y, 10, 0, GRI); y += 8.8; }
    const not = ['Tarih, videonun yayın için onaylandığı gündür.'];
    if (r.eksikBas) not.push(`Yayın kayıtları ${trGun(r.bas)} tarihinden itibaren tutulmaktadır; öncesi bu rapora dahil değildir.`);
    if (r.suruyor) not.push('Ay henüz tamamlanmadığı için ara rapordur.');
    if (y + not.length * 4.5 > 274) { d.addPage(); y = 24; }
    yaz(not, L, y + 3, 8.5, 0, GRI);
    if (f.led) {
    y += 3 + not.length * 4.5 + 12;
    if (y + 34 > 274) { d.addPage(); y = 24; }
    yaz('LED ekran oynatma süresi', L, y, 13, 1); yaz(ledNot(f.led), L, y + 5.5, 10, 0, GRI); y += 15;
    yaz('Dönem', L, y, 9, 1, GRI); yaz('Gösterim', 120, y, 9, 1, GRI, sag); yaz('Süre', R, y, 9, 1, GRI, sag); d.setDrawColor('#9aa49e'); d.setLineWidth(.3); d.line(L, y + 2.5, R, y + 2.5); y += 8.5;
    f.led.satir.forEach(([a, g, s]) => { yaz(a, L, y, 10); yaz(g, 120, y, 10, 1, null, sag); yaz(s, R, y, 10, 1, null, sag); d.setDrawColor('#e1e6e3'); d.setLineWidth(.2); d.line(L, y + 3.6, R, y + 3.6); y += 8.8; });
    }
    const n = d.getNumberOfPages();
    for (let i = 1; i <= n; i++) { d.setPage(i); yaz(`Metropol TV · Rapor tarihi ${trGun(bugun)}`, L, 286, 8.5, 0, GRI); yaz(`${i} / ${n}`, R, 286, 8.5, 0, GRI, sag); }
    return d;
  }
  const dosyaAd = (ad, r) => `${ad.replace(/[^\p{L}\p{N} ._-]/gu, '')} - ${r.ad} Reklam Raporu.pdf`;
  kok.Rapor = { hazirla, pdf, dosyaAd, istGun, ayKay, ayAd, trGun, sureYaz, led, ledHtml };
})(typeof window === 'undefined' ? globalThis : window);
