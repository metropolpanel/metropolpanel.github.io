// METROPOL PANEL – merkezi güncelleme (v47.2, 24.12.2026) – Sistem yöneticisi: Höşmerim
// Personel: yönetici zorunlu bir güncelleme yayınladıysa kapatılamayan pencere; kurulum bilgisayardaki servis tarafından yapılır.
// Yönetici: Ayarlar › Güncelleme merkezi. Yetki denetimi sunucudadır (guncelleme_* işlevleri); bu dosyada anahtar ya da gizli bilgi yoktur.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rpc = async (ad, v = {}) => { const { data, error } = await sb.rpc(ad, v); if (error) throw new Error(error.message || 'Sunucuya ulaşılamadı'); return data; };
  const boyut = b => !b ? '' : b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace('.', ',')} MB`;
  const ne = t => { if (!t) return 'henüz yok'; const d = new Date(t), f = (Date.now() - d) / 1000; if (f < 60) return 'az önce'; if (f < 3600) return `${Math.floor(f / 60)} dk önce`;
    const s = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `bugün ${s}` : `${d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} ${s}`; };
  const notHtml = n => { let h = '', l = []; const bos = () => { if (l.length) h += `<ul>${l.map(x => `<li>${e(x)}</li>`).join('')}</ul>`; l = []; };
    for (const s of String(n || '').split('\n').map(x => x.trim()).filter(Boolean)) { const m = /^[-•*]\s*(.+)/.exec(s); if (m) l.push(m[1]); else { bos(); h += `<p>${e(s)}</p>`; } } bos(); return h; };
  const bildir = m => { const x = document.createElement('div'); x.className = 'onzT'; x.textContent = m; document.body.appendChild(x); requestAnimationFrame(() => x.classList.add('g')); setTimeout(() => { x.classList.remove('g'); setTimeout(() => x.remove(), 400); }, 2600); };
  // Kurulum sadece bilgisayardan başlatılır (Höşmerim, 24.12.2026); telefon ve tablette düğme uyarı verir
  const TELEFON = !!navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const TELYAZI = ['Güncelleme bilgisayardan yapılır', 'Güncellemeyi bilgisayardan yapabilirsiniz. Bilgisayarınızda paneli açıp güncelleme düğmesine basın.'];
  const suren = d => ['indiriyor', 'is_bekliyor', 'kuruyor', 'geri_donuyor'].includes(d?.durum);

  // ================= 1) güncelleme penceresi =================
  // tip: 'zorunlu' (kapanmaz) | 'istege' (personel kendi başlattı, arka plana alınabilir) | 'onizleme' (sahip, gerçek kurulum yok) | 'test' (sahip, test bilgisayarı)
  let P = null, zaman = null, ilk = true, sonraki = null;
  function kur() {
    if (el('gnc')) return;
    const k = document.createElement('div'); k.id = 'gnc'; k.setAttribute('role', 'dialog'); k.setAttribute('aria-modal', 'true'); k.setAttribute('aria-labelledby', 'gnBas');
    k.innerHTML = `<div class="gnK" id="gnKart" tabindex="-1"><div class="gnL"><img src="logo.png" alt="Metropol TV"></div><div class="gnOn" id="gnOn" hidden></div><div class="gnTk" id="gnTk" hidden><i class="ti ti-check"></i></div>
      <div class="gnU" id="gnUst"></div><h2 id="gnBas"></h2><div class="gnP" id="gnAlt"></div>
      <div class="gnV" id="gnVer"><span id="gnEski"></span><i class="ti ti-arrow-right" aria-label="yeni sürüm"></i><b id="gnYeni"></b><small id="gnBoy"></small></div><div class="gnN" id="gnNot" tabindex="0" aria-label="Güncelleme içeriği"></div>
      <div class="gnI" id="gnIl" hidden><div class="gnC"><span>İndirme</span><b id="gnIy"></b></div><div class="gnB" id="gnIc" role="progressbar" aria-label="İndirme" aria-valuemin="0" aria-valuemax="100"><i></i></div>
        <div class="gnC"><span>Kurulum</span><b id="gnKy"></b></div><div class="gnB" id="gnKc" role="progressbar" aria-label="Kurulum" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="gnAs" role="status"><i class="ti ti-loader-2"></i><span id="gnAs"></span></div></div>
      <div class="gnH" id="gnHata" role="alert" hidden><b></b><span></span></div><button type="button" class="bg" id="gnBtn"></button><p class="gnA" id="gnAcik"></p><button type="button" class="gnX" id="gnCik"></button></div>`;
    document.body.appendChild(k);
    k.addEventListener('keydown', o => { if (o.key === 'Escape') { o.preventDefault(); o.stopPropagation(); if (P && P.tip !== 'zorunlu') kapat(); } }, true);
    el('gnBtn').onclick = dugme; el('gnCik').onclick = cikis;
    const s = document.createElement('div'); s.id = 'gncS'; s.setAttribute('role', 'status');
    s.innerHTML = '<i class="ti ti-refresh"></i><div><b id="gnSb"></b><small id="gnSa"></small></div><button type="button" class="gnSo" id="gnSs">Sonra</button><button type="button" class="bg" id="gnSk">Kur</button>';
    document.body.appendChild(s);
    el('gnSk').onclick = () => { s.classList.remove('acik'); ac('istege', sonraki); dugme(); };
    el('gnSs').onclick = () => { s.classList.remove('acik'); try { localStorage.setItem('gncSonra', JSON.stringify({ s: sonraki?.hedef?.surum, g: new Date().toDateString() })); } catch {} };
  }
  // Pencere açıkken arkadaki hiçbir şeye klavyeyle de ulaşılamaz
  function arkaKilit(ac) { for (const c of document.body.children) if (c.id !== 'gnc' && c.id !== 'kilit' && !/^(SCRIPT|STYLE|LINK)$/.test(c.tagName)) { if (ac) { if (!c.inert) { c.inert = true; c.dataset.gnc = 1; } } else if (c.dataset.gnc) { c.inert = false; delete c.dataset.gnc; } } }
  function ac(tip, d) { kur(); const yeni = !P; P = { tip, d, basildi: 0, gordu: suren(d), bitti: '', cihaz: d?.cihaz || null }; ciz(); el('gnc').classList.add('acik'); document.body.classList.add('gncAcik'); arkaKilit(true); if (yeni) el('gnKart').focus({ preventScroll: true }); }
  function kapat() { if (!P) return; clearInterval(P.oyna); P = null; el('gnc').classList.remove('acik'); document.body.classList.remove('gncAcik'); arkaKilit(false); planla(suren(sonraki) ? 5000 : 1500); }

  const kilitli = v => { const m = /^v(\d+)(?:\.(\d+))?$/.exec(v || ''); return !!m && +m[1] * 1000 + +(m[2] || 0) >= 47002; };   // Claude kilidi v47.2 ile geldi; daha eski kurulu bilgisayarda bu söz yazılmaz
  function ciz() {
    const { d, tip } = P, h = d.hedef || {}, geri = h.tur === 'geri_donus', bek = !!P.basildi && !suren(d) && !P.bitti, hata = d.durum === 'hata' && !P.basildi, git = suren(d) || bek, kapali = !d.acik && !git && !P.bitti;
    const yaz = (id, t) => { if (el(id).textContent !== t) el(id).textContent = t; }, gizle = (id, g) => { el(id).hidden = g; };
    gizle('gnOn', tip !== 'onizleme' && tip !== 'test'); yaz('gnOn', tip === 'test' ? 'Test bilgisayarı · gerçek kurulum' : 'Önizleme · gerçek kurulum yapılmaz');
    yaz('gnUst', P.bitti ? 'Metropol AI' : tip === 'istege' ? 'Güncelleme' : 'Zorunlu güncelleme');
    yaz('gnBas', P.bitti === 'tamam' ? 'Güncelleme tamamlandı' : P.bitti === 'cekildi' ? 'Güncelleme geri çekildi' : git ? (d.durum === 'geri_donuyor' ? 'Önceki sürüme dönülüyor' : 'Güncelleme sürüyor') : geri ? `${h.surum} sürümüne dönülecek` : `${h.surum || ''} sürümü hazır`);
    yaz('gnAlt', P.bitti === 'tamam' ? `${d.ad || 'Bilgisayarın'} artık ${d.surum} ile çalışıyor.` : P.bitti === 'cekildi' ? 'Paneli kullanmaya devam edebilirsin.' : `${d.ad || 'Bilgisayarın'} için`);
    gizle('gnTk', P.bitti !== 'tamam'); gizle('gnVer', !!P.bitti); gizle('gnNot', !!P.bitti || git); gizle('gnIl', !git); gizle('gnAcik', !!P.bitti);
    yaz('gnEski', d.surum || '?'); yaz('gnYeni', h.surum || ''); yaz('gnBoy', h.boyut ? boyut(h.boyut) : '');
    const n = notHtml(h.notlar); if (el('gnNot')._h !== n) { el('gnNot')._h = n; el('gnNot').innerHTML = n; }
    if (git) { const i = d.durum === 'indiriyor' ? d.indirme : bek ? 0 : 100, k = d.durum === 'kuruyor' || d.durum === 'geri_donuyor' ? d.kurulum : 0;
      for (const [y, c, v, don] of [['gnIy', 'gnIc', i, bek], ['gnKy', 'gnKc', k, d.durum === 'geri_donuyor']]) { yaz(y, `%${v || 0}`); el(c).classList.toggle('gnDn', !!don); el(c).firstElementChild.style.width = (v || 0) + '%'; el(c).setAttribute('aria-valuenow', v || 0); }
      yaz('gnAs', bek ? (d.acik ? 'Bilgisayarına haber verildi, başlıyor' : 'Bilgisayar bağlanınca başlayacak') : !d.acik ? 'Bilgisayarla bağlantı koptu; açılınca kaldığı yerden sürer' : d.asama || (d.durum === 'indiriyor' ? 'İndiriliyor' : 'Kuruluyor')); }
    const kutu = el('gnHata'); kutu.hidden = !(hata || kapali || P.uyari || P.telefon) || git || !!P.bitti;
    if (!kutu.hidden) { kutu.classList.toggle('sari', P.telefon || !hata && !P.uyari); const [b, s] = P.telefon ? TELYAZI : P.uyari ? ['İstek gönderilemedi', P.uyari] : hata ? ['Güncelleme tamamlanamadı', `${d.hata || 'Bilinmeyen hata.'} Yöneticine bildirildi.`] : ['Bilgisayarın kapalı görünüyor', 'Güncelleme bilgisayar açıkken kurulur. Açıldığında düğme burada çıkar.']; if (kutu.children[0].textContent !== b) kutu.children[0].textContent = b; if (kutu.children[1].textContent !== s) kutu.children[1].textContent = s; }
    const b = el('gnBtn'), b2 = kapali ? (P.acildi ? '' : 'ac') : hata ? 'yeniden' : 'kur', yazi = { ac: 'Bilgisayarı aç', yeniden: 'Yeniden dene', kur: geri ? 'İndir ve bu sürüme dön' : 'Güncellemeyi indir ve kur' }[b2] || 'Bilgisayar açılıyor…';
    b.hidden = git || !!P.bitti; b.disabled = !b2; b.dataset.ne = b2; { const t = TELEFON && !!b2 && b2 !== 'ac'; b.style.opacity = t ? '.5' : ''; b.setAttribute('aria-disabled', t); } if (b.textContent !== yazi) b.textContent = yazi;
    yaz('gnAcik', git ? (tip === 'zorunlu' ? 'Bu pencere kurulum bitince kendiliğinden kapanır. Sayfayı kapatsan da kurulum sürer.' : 'Pencereyi kapatsan da kurulum arka planda sürer.') : (tip === 'zorunlu' || tip === 'onizleme') && !hata && !d.claude_acik && kilitli(d.surum) ? 'Kurulana kadar bilgisayarındaki Claude yeni işe başlamaz. Devam eden montaj varsa bitmesi beklenir.' : 'Devam eden montaj varsa bitmesi beklenir. Ayarlarına, projelerine ve videolarına dokunulmaz.');
    const x = el('gnCik'), xy = P.bitti ? '' : tip === 'zorunlu' ? (document.body.classList.contains('hesapgec') ? 'Kendi hesabıma dön' : 'Çıkış yap') : tip === 'istege' && git ? 'Arka planda sürsün' : 'Pencereyi kapat'; x.hidden = !xy; if (x.textContent !== xy) x.textContent = xy;
  }
  async function cikis() { if (!P) return; if (P.tip !== 'zorunlu') return kapat(); if (document.body.classList.contains('hesapgec') && typeof kendiHesabimaDon === 'function') return kendiHesabimaDon(); el('cikisBtn')?.click(); }
  async function dugme() {
    if (!P) return; const b = el('gnBtn'); if (TELEFON && b.dataset.ne !== 'ac') { P.telefon = true; return ciz(); } if (P.tip === 'onizleme') return oynat(); P.uyari = '';
    if (b.dataset.ne === 'ac') { P.acildi = true; ciz(); const { error } = await sb.from('komut').insert({ tur: 'ac', veri: {}, cihaz: P.d.cihaz }); if (error && P) { P.acildi = false; P.uyari = 'Bilgisayarı açma komutu gitmedi. Bilgisayarı elle açabilirsin.'; ciz(); } return; }
    P.basildi = Date.now(); P.gordu = true; ciz();
    try { await rpc('guncelleme_iste', P.tip === 'test' ? { p_islem: 'kur', p_cihaz: P.d.cihaz } : { p_islem: 'kur' }); planla(900); } catch (h) { if (P) { P.basildi = 0; P.uyari = h.message; ciz(); } }
  }
  function bitir(ne) { P.bitti = ne; ciz(); setTimeout(() => { if (P?.bitti) kapat(); }, ne === 'tamam' ? 2800 : 2400); }
  // önizleme: personelin göreceği akış, bilgisayarda hiçbir şey yapılmaz
  function oynat() { const d = P.d; d.durum = 'indiriyor'; d.indirme = 0; d.kurulum = 0; d.asama = 'Değişen dosyalar indiriliyor'; let n = 0; clearInterval(P.oyna);
    P.oyna = setInterval(() => { if (!P) return; n++; if (n <= 20) d.indirme = n * 5; else if (n <= 32) { d.durum = 'is_bekliyor'; d.asama = 'Süren iş bitince kurulacak: montaj'; } else if (n <= 56) { d.durum = 'kuruyor'; d.kurulum = Math.round((n - 32) * 100 / 24); d.asama = d.kurulum < 20 ? 'Yedek alınıyor' : d.kurulum < 50 ? 'Dosyalar yerleştiriliyor' : 'Yeni sürüm denetleniyor'; } else { clearInterval(P.oyna); d.surum = d.hedef.surum; d.durum = 'guncel'; return bitir('tamam'); } ciz(); }, 150); }

  function planla(ms) { clearTimeout(zaman); zaman = setTimeout(tazele, ms); }
  async function tazele() {
    clearTimeout(zaman); if (typeof rol === 'undefined' || !rol) { document.body.classList.remove('gncBekle'); return; }
    if (P?.tip === 'onizleme') return planla(5000);
    const testte = P?.tip === 'test' ? P.d.cihaz : null; if (!testte && (rol !== 'personel' || olarakGor)) { document.body.classList.remove('gncBekle'); return; }
    let ara = 60000;
    try {
      const d = await rpc('guncelleme_durumum', testte ? { p_cihaz: testte } : {}); sonraki = d;
      if (P && P.tip !== 'onizleme') {
        const eski = P.d; P.d = d; if (suren(d)) P.gordu = true; if (P.basildi && (suren(d) || !d.istek && Date.now() - P.basildi > (d.durum === 'hata' ? 9000 : 60000))) P.basildi = 0; if (d.acik) P.acildi = false;
        if (P.tip === 'zorunlu' && d.gerekli && !d.zorunlu) P.tip = 'istege'; else if (P.tip === 'istege' && d.gerekli && d.zorunlu) P.tip = 'zorunlu';
        if (!P.bitti && !d.gerekli) { P.d = { ...d, hedef: d.hedef || eski.hedef }; bitir(eski.hedef && d.surum === eski.hedef.surum ? 'tamam' : 'cekildi'); } else if (!P.bitti) { ciz(); arkaKilit(true); }
      } else if (d.gerekli && d.zorunlu) { el('gncS')?.classList.remove('acik'); ac('zorunlu', d); }
      if (!P) serit(d);
      ara = P?.bitti ? 5000 : P ? (suren(d) || P.basildi ? 1500 : 4000) : suren(d) ? 5000 : 60000;
    } catch { ara = P ? 4000 : ilk ? 5000 : 30000; if (P && suren(P.d)) el('gnAs').textContent = 'Panel bağlantısı bekleniyor; kurulum bilgisayarda sürüyor'; }
    ilk = false; document.body.classList.remove('gncBekle'); planla(ara);
  }
  function serit(d) { kur(); let g = {}; try { g = JSON.parse(localStorage.getItem('gncSonra') || '{}'); } catch {}
    const v = d.gerekli && !d.zorunlu && d.acik && !suren(d) && !(g.s === d.hedef.surum && g.g === new Date().toDateString()); el('gncS').classList.toggle('acik', !!v); if (v) { el('gnSb').textContent = `${d.hedef.surum} sürümü hazır`; el('gnSa').textContent = 'Uygun olduğunda kurabilirsin.'; } }

  let kuruldu = false;
  window.guncellemeBaslat = () => {
    if (typeof rol === 'undefined' || !rol) return;
    if (rol === 'personel' && !olarakGor) { if (ilk) { document.body.classList.add('gncBekle'); setTimeout(() => document.body.classList.remove('gncBekle'), 8000); } tazele(); }
    else if (rol === 'yonetici') { document.body.classList.remove('gncBekle'); menu(); }
    if (kuruldu) return; kuruldu = true;
    const ac_ = u => { if (rol === 'yonetici' && new URL(u, location.href).searchParams.get('sayfa') === 'guncelleme') setTimeout(() => git('guncelleme'), 300); };   // hata bildirimine dokununca
    navigator.serviceWorker?.addEventListener('message', m => { if (m.data?.url) ac_(m.data.url); }); if (/sayfa=guncelleme/.test(location.search)) { ac_(location.href); history.replaceState(null, '', location.pathname); }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (rol === 'personel') tazele(); else if (sayfada()) ekran(); else menu(); } });
    window.addEventListener('online', () => { if (rol === 'personel') tazele(); });
  };

  // ================= 2) güncelleme merkezi (yönetici) =================
  let E = null, ez = null, kayitTur = 'hepsi', acikD = new Set(), calisiyor = false;
  const sayfada = () => typeof suankiSekme !== 'undefined' && suankiSekme === 'guncelleme' && !document.hidden;
  const siraOf = v => E.surumler.find(s => s.surum === v)?.sira ?? null;
  const canliG = g => g && Date.now() - Date.parse(g.son_gorulme) < 90000;
  const yayindaki = () => E.yayinlar.find(y => y.durum === 'yayinda' && y.tur !== 'test' && !y.hedef)?.surum || E.yayinlar.find(y => y.durum === 'yayinda' && y.tur !== 'test')?.surum || E.surumler.find(s => s.asama === 'kararli')?.surum || null;
  function durumu(c) { const g = c.g; if (!g) return ['', 'Servis kurulu değil']; const v = { indiriyor: ['mavi', `İndiriliyor %${g.indirme}`], is_bekliyor: ['mavi', 'Süren işi bekliyor'], kuruyor: ['mavi', `Kuruluyor %${g.kurulum}`], geri_donuyor: ['uyr', 'Geri dönülüyor'], paketliyor: ['mavi', `Paket hazırlanıyor %${g.kurulum}`], hata: ['kotu', 'Güncelleme hatası'] }[g.durum]; if (v) return v;
    if (c.hedef && c.hedef.surum !== g.surum) return ['uyr', g.istek === 'kur' ? 'Başlıyor' : 'Güncelleme bekliyor']; const y = yayindaki(); return !y || g.surum === y ? ['iyi', 'Güncel'] : (g.sira || 0) > (siraOf(y) || 0) ? ['mavi', g.test ? 'Test sürümünde' : 'Yeni sürümde'] : ['uyr', 'Eski sürüm']; }

  function iskelet() {
    const s = el('p-guncelleme'); if (s.childElementCount > 1) return;
    s.innerHTML = `<button class="geri" type="button" id="gnGeri"><i class="ti ti-arrow-left"></i> Ayarlar</button><div class="hd"><span class="rz"><i class="ti ti-cloud-download"></i></span><div><p class="t1">Güncelleme merkezi</p><p class="t2" id="gnAltB">Yükleniyor…</p></div></div>
      <div id="gnOzet"></div><div class="gnBs">Bilgisayarlar</div><div id="gnPc"></div><div class="gnBs">Güncel sürüm</div><div id="gnSurum"></div><div id="gnYayin"></div>
      <div class="gnBs">Kayıtlar <button type="button" id="gnKf" aria-pressed="false">Sadece sorunlar</button></div><div class="cd" id="gnKayit"></div>`;
    el('gnGeri').onclick = () => git('ayar');
    el('gnKf').onclick = () => { kayitTur = kayitTur === 'hepsi' ? 'sorun' : 'hepsi'; el('gnKf').setAttribute('aria-pressed', kayitTur !== 'hepsi'); el('gnKf').textContent = kayitTur === 'hepsi' ? 'Sadece sorunlar' : 'Hepsini göster'; cizE(); };
    s.addEventListener('click', o => { const b = o.target.closest('[data-is]'); if (b) islem(b.dataset.is, b.dataset.v, b); });
    s.addEventListener('toggle', o => { const k = o.target.dataset?.k; if (k) o.target.open ? acikD.add(k) : acikD.delete(k); }, true);
  }
  const koy = (id, h) => { const k = el(id); if (k._h !== h) { k._h = h; k.innerHTML = h; } };
  const dl = l => `<dl class="gnDl">${l.filter(x => x[1]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  const btn = (is, v, yazi, sinif = '') => `<button type="button" data-is="${is}" data-v="${e(v)}"${sinif ? ` class="${sinif}"` : ''}>${yazi}</button>`;

  // Claude kilidi (v47.2): zorunlu güncelleme beklerken o bilgisayardaki Claude yeni işe başlamaz. 'kuruluyor' | 'kilitli' | 'acildi' (sahip elle açtı) | ''   (servis.js › claudeKilidi ile aynı kurallar)
  const claudeKilidi = c => { const g = c.g, h = c.hedef; if (!canliG(g) || !(+g.servis >= 2)) return ''; if (['kuruyor', 'geri_donuyor'].includes(g.durum)) return 'kuruluyor';
    if (!h?.zorunlu || h.surum === g.surum || h.tur !== 'geri_donus' && +h.sira < +g.sira || g.durum === 'hata' && g.hedef === h.surum) return ''; if (g.claude_ac === h.surum && +g.claude_ac_yayin === +h.yayin) return 'acildi'; return g.claude_kilit && Date.now() - Date.parse(g.claude_kilit) < 90000 ? 'kilitli' : ''; };
  const CKYAZI = { kuruluyor: ['ti-lock', 'Kurulum bitene kadar Claude beklemede'], kilitli: ['ti-lock', 'Claude, güncelleme kurulana kadar yeni işe başlamaz'], acildi: ['ti-lock-open', 'Claude kilidini açtın, güncelleme hâlâ bekliyor'] };
  // v57: yöneticiler herkesin bilgisayarını güncelleyebilir (Höşmerim, 30.12.2026); yayınlama, geri alma ve ana bilgisayar sahibindedir. Yetki sunucudadır (guncelleme_iste)
  const kurar = c => E.sahip || c.cihaz !== 'ofis', bekleyen = () => E.cihazlar.filter(c => c.g && kurar(c) && c.hedef && c.hedef.surum !== c.g.surum && !suren(c.g) && c.g.durum !== 'paketliyor' && c.g.istek !== 'kur');
  function pcCiz(c) {
    const g = c.g, d = g?.donanim || {}, [r, t] = durumu(c), ac = canliG(g) || (c.ajan_son && Date.now() - Date.parse(c.ajan_son) < 90000), gun = ['indiriyor', 'kuruyor', 'is_bekliyor', 'geri_donuyor', 'paketliyor'].includes(g?.durum), k = 'pc-' + c.cihaz, son = [g?.son_gorulme, c.ajan_son].filter(Boolean).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
    const aj = Object.entries(g?.ajanlar || {}).map(([a, v]) => `${e(a)} ${e(v)}`).join('<br>'), disk = (d.diskler || []).map(x => `${e(x.harf)} ${x.bos} GB boş / ${x.toplam} GB`).join('<br>'), coz = d.cozucu ? ['h264', 'hevc10'].filter(x => d.cozucu[x]).map(x => ({ h264: 'H.264', hevc10: 'HEVC 10 bit' }[x])).join(', ') : '';
    const dg = [], ck = claudeKilidi(c);
    if (g && kurar(c) && c.hedef && c.hedef.surum !== g.surum && !gun) dg.push(btn('kur', c.cihaz, g.durum === 'hata' ? '<i class="ti ti-refresh"></i> Yeniden dene' : `<i class="ti ti-download"></i> ${e(c.hedef.surum)} kur`, 'bg'));
    if (E.sahip) {
      if (g && !gun) dg.push(btn('denetle', c.cihaz, '<i class="ti ti-stethoscope"></i> Denetle'));
      if (ck && ck !== 'kuruluyor') dg.push(btn(ck === 'kilitli' ? 'claudeac' : 'claudekapa', c.cihaz, ck === 'kilitli' ? '<i class="ti ti-lock-open"></i> Claude kilidini aç' : '<i class="ti ti-lock"></i> Claude kilidini geri koy'));
      if (!g) dg.push(btn('bagla', c.cihaz, '<i class="ti ti-plug-connected"></i> Bu bilgisayarı bağla'));
    }
    return `<div class="cd"><div class="gnSr"><span class="dt${ac ? ' on' : ''}" title="${ac ? 'Açık' : 'Kapalı'}"></span><b>${e(c.pc)}</b><span class="m">${e(c.kisi || (g?.test ? 'Ana bilgisayar' : ''))}</span><span class="gnR ${r}">${t}</span></div>
      <div class="gnSr" style="margin-top:8px"><span class="gnSv">${e(g?.surum || (g ? 'v45 öncesi' : '–'))}</span>${c.hedef && g && c.hedef.surum !== g.surum ? `<i class="ti ti-arrow-right" style="color:#7bd88f"></i><span class="gnSv">${e(c.hedef.surum)}</span>` : ''}${g?.test ? '<span class="gnR">Test bilgisayarı</span>' : ''}<span class="m" style="text-align:right">${ac ? 'açık' : son ? `son bağlantı ${ne(son)}` : 'hiç bağlanmadı'}</span></div>
      ${gun ? `<div class="gnMi">${g.durum === 'paketliyor' ? '' : `<div class="gnC"><span>İndirme</span><b>%${g.durum === 'indiriyor' ? g.indirme : 100}</b></div><div class="gnB"><i style="width:${g.durum === 'indiriyor' ? g.indirme : 100}%"></i></div>`}<div class="gnC"><span>${g.durum === 'paketliyor' ? 'Paket' : 'Kurulum'}</span><b>%${g.kurulum}</b></div><div class="gnB"><i style="width:${g.kurulum}%"></i></div><div class="m">${e(g.asama)}</div></div>` : g?.asama ? `<div class="m" style="margin-top:8px">${e(g.asama)}…</div>` : ''}
      ${g?.hata ? `<div class="gnHt">${e(g.hata)}</div>` : ''}${(d.uyari || []).length ? `<div class="gnHt sari">${d.uyari.map(e).join('<br>')}</div>` : ''}
      ${ck ? `<div class="m" style="margin-top:8px"><i class="ti ${CKYAZI[ck][0]}"></i> ${CKYAZI[ck][1]}</div>` : ''}
      ${dg.length ? `<div class="gnBt">${dg.join('')}</div>` : ''}
      <details class="gnDt" data-k="${k}"${acikD.has(k) ? ' open' : ''}><summary><i class="ti ti-chevron-right"></i> Ayrıntılar</summary>${dl([['Son bağlantı', son ? ne(son) : 'hiç bağlanmadı'], ['Son güncelleme', g ? ne(g.son_guncelleme) : ''], ['İşlemci', d.islemci && `${e(d.islemci)}${d.cekirdek ? ` · ${d.cekirdek} iş parçacığı` : ''}`], ['Bellek', d.ram_gb && `${d.ram_gb} GB`], ['Ekran kartı', d.ekran_karti && `${e(d.ekran_karti)}${d.vram_gb ? ` · ${d.vram_gb} GB` : ''}`], ['Disk', disk], ['Video kodlama', d.kodlayici && (d.kodlayici === 'libx264' ? 'İşlemci (libx264)' : e(d.kodlayici))], ['Hızlı çözme', coz], ['Hız sınıfı', e(d.sinif)], ['Panel ajanı', c.ajan_surum && `sürüm ${e(c.ajan_surum)}`], ['Servis', g?.servis && `sürüm ${e(g.servis)}`], ['Claude ajanları', aj], ['Elle değişen', g?.bozuk ? `${g.bozuk} dosya` : '']])}
        ${E.sahip && g ? `<div class="gnBt">${btn('test', c.cihaz, g.test ? 'Test bilgisayarı olmasın' : 'Test bilgisayarı yap')}${g.test && c.hedef && c.hedef.surum !== g.surum ? btn('pencere', c.cihaz, 'Personel penceresiyle kur') : ''}</div>` : ''}</details></div>`;
  }
  function surumCiz(s) {
    const y = yayindaki(), testte = E.cihazlar.find(c => c.g?.test), sag = testte?.g.surum === s.surum && testte.g.durum === 'guncel' && !testte.g.hata, ay = E.yayinlar.filter(x => x.surum === s.surum && x.durum === 'yayinda'), dg = [];
    const [r, t] = s.asama === 'geri_cekildi' ? ['kotu', 'Geri çekildi'] : s.surum === y ? ['iyi', 'Yayında'] : s.asama === 'kararli' ? ['', 'Kararlı'] : sag ? ['mavi', 'Testte, kurulu ve sağlıklı'] : ['uyr', ay.length ? 'Testte' : 'Test bekliyor'];
    if (E.sahip && s.asama !== 'geri_cekildi') {
      if (s.asama === 'test' && !ay.length && !sag) dg.push(btn('testyay', s.surum, '<i class="ti ti-flask"></i> Testte dene'));
      if (s.asama === 'test') dg.push(`<button type="button" data-is="yayinla" data-v="${e(s.surum)}" class="bg"${sag ? '' : ' disabled title="Önce test bilgisayarında kurulup doğrulanmalı"'}><i class="ti ti-send"></i> Personele yayınla</button>`);
      else dg.push(btn('yayinla', s.surum, `<i class="ti ti-send"></i> ${s.surum === y ? 'Yeniden yayınla' : 'Yayınla'}`));
      dg.push(btn('not', s.surum, '<i class="ti ti-pencil"></i> Notu düzenle'));
    }
    return `<div class="cd"><div class="gnSr"><span class="gnSv">${e(s.surum)}</span><span class="gnR ${r}">${t}</span><span class="m" style="text-align:right">${ne(s.hazirlama)} · ${boyut(s.boyut)} · ${s.dosya_sayisi} dosya</span></div>${s.notlar ? `<div class="gnNo">${notHtml(s.notlar)}</div>` : ''}${dg.length ? `<div class="gnBt">${dg.join('')}</div>` : ''}</div>`;
  }
  function yayinCiz(y) { const tur = { test: 'Test', kararli: 'Kararlı', geri_donus: 'Geri dönüş' }[y.tur], kim = y.hedef ? y.hedef.map(h => E.cihazlar.find(c => c.cihaz === h)?.pc || h).join(', ') : 'Bütün bilgisayarlar';
    return `<div class="cd"><div class="gnSr"><b>${e(y.surum)}</b><span class="gnR ${y.tur === 'test' ? 'mavi' : 'iyi'}">${tur}</span><span class="gnR">${y.zorunlu ? 'Zorunlu' : 'İsteğe bağlı'}</span><span class="m" style="text-align:right">${ne(y.zaman)}</span></div><div class="m" style="margin-top:6px;font-size:13px">${e(kim)}${y.kendiliginden ? ' · boştayken kendiliğinden kurulur' : ''}</div>${E.sahip ? `<div class="gnBt">${btn('durdur', y.id, '<i class="ti ti-player-pause"></i> Yayını durdur')}${y.tur === 'geri_donus' ? '' : btn('cek', y.id, '<i class="ti ti-trash-x"></i> Sürümü geri çek', 'br')}</div>` : ''}</div>`; }
  function cizE() {
    if (!E) return; iskelet(); const y = yayindaki(), kurulu = E.cihazlar.filter(c => c.g), sorun = kurulu.filter(c => c.g.durum === 'hata'), gun = kurulu.filter(c => c.g.surum === y), testS = E.surumler.find(s => s.asama === 'test'), testte = E.cihazlar.find(c => c.g?.test);
    const sag = testS && testte?.g.surum === testS.surum && testte.g.durum === 'guncel' && !testte.g.hata, hazir = E.sahip && testte && canliG(testte.g);
    koy('gnAltB', y ? `Personelde yayındaki sürüm: ${e(y)}` : 'Henüz yayınlanmış sürüm yok');
    koy('gnOzet', `<div class="cd">${dl([['Yayındaki sürüm', y ? `<b>${e(y)}</b>` : 'henüz yok'], ['Kurulu olan', `${kurulu.length} bilgisayarda servis var, ${gun.length} tanesi yayındaki sürümde`], ['Test', testS ? `<b>${e(testS.surum)}</b> ${sag ? 'test bilgisayarında kurulu ve sağlıklı, yayına hazır' : 'test bekliyor'}` : 'bekleyen test sürümü yok'], ['Sorunlu', sorun.length ? `<span style="color:#f09595">${sorun.map(c => e(c.pc)).join(', ')}</span>` : 'yok']])}
      ${bekleyen().length ? `<div class="gnBt">${btn('hepsi', '', `<i class="ti ti-download"></i> Herkesi güncelle (${bekleyen().length} bilgisayar)`, 'bg')}</div>` : ''}
      ${E.sahip ? `<div class="gnBt">${hazir ? btn('hazirla', '', '<i class="ti ti-package"></i> Yeni sürüm hazırla') : ''}${btn('onizle', '', '<i class="ti ti-eye"></i> Personel penceresini önizle')}</div>` : '<div class="m" style="margin-top:10px">Yayınlama ve geri alma sistem sahibindedir.</div>'}</div>`);
    const sr = c => c.g?.test ? 0 : c.g ? 1 : c.ajan_son ? 2 : 3; koy('gnPc', [...E.cihazlar].sort((a, b) => sr(a) - sr(b)).map(pcCiz).join('')); koy('gnSurum', E.surumler.slice(0, 1).map(surumCiz).join('') || '<div class="cd gnBos">Henüz hazırlanmış sürüm yok.</div>');
    const sy = E.yayinlar.filter(x => x.durum === 'yayinda'), ay = sy.filter(x => x.surum === sy.find(z => (z.tur === 'test') === (x.tur === 'test')).surum); koy('gnYayin', ay.length ? `<div class="gnBs">Süren yayınlar</div>${ay.map(yayinCiz).join('')}` : '');
    const kl = E.kayitlar.filter(k => kayitTur === 'hepsi' || ['hata', 'geri', 'kod_hatasi'].includes(k.tur)).slice(0, 60);
    koy('gnKayit', kl.map(k => `<div class="gnLg ${k.tur}"><i class="ti ti-${{ basari: 'circle-check', hata: 'alert-circle', geri: 'arrow-back-up', kod_hatasi: 'key-off' }[k.tur] || 'info-circle'}"></i><div>${e(k.metin)}<div class="m">${[k.cihaz && (E.cihazlar.find(c => c.cihaz === k.cihaz)?.pc || k.cihaz), k.surum, ne(k.zaman)].filter(Boolean).map(e).join(' · ')}</div></div></div>`).join('') || `<div class="gnBos">${kayitTur === 'hepsi' ? 'Henüz kayıt yok.' : 'Sorun kaydı yok.'}</div>`);
  }
  async function ekran() {
    clearTimeout(ez); if (calisiyor) return; calisiyor = true; let ara = 15000;
    try { E = await rpc('guncelleme_ekran'); cizE(); if (E.cihazlar.some(c => c.g && (suren(c.g) || c.g.durum === 'paketliyor' || c.g.istek || c.g.asama))) ara = 2000; }
    catch (h) { if (!E) { iskelet(); koy('gnAltB', 'Bilgiler alınamadı: ' + e(h.message)); } } finally { calisiyor = false; }
    menuYaz(); if (sayfada()) ez = setTimeout(ekran, ara);
  }
  window.guncellemeAc = () => { iskelet(); ekran(); };
  let mz = null;
  async function menu() { clearTimeout(mz); if (rol !== 'yonetici') return; if (!document.hidden && !sayfada()) try { E = await rpc('guncelleme_ekran'); menuYaz(); } catch {} mz = setTimeout(menu, 180000); }
  function menuYaz() { const m = el('gnMenu'); if (!m || !E) return; const s = E.cihazlar.filter(c => c.g?.durum === 'hata'), y = yayindaki(), t = E.surumler.find(x => x.asama === 'test');
    m.textContent = s.length ? `Sorun var: ${s.map(c => c.pc).join(', ')}` : y ? `Yayındaki sürüm ${y}${t ? ` · testte ${t.surum}` : ''}` : 'Sürümler, bilgisayarlar, yayınlama'; m.classList.toggle('gnSrn', !!s.length); }

  // ---------- onay penceresi ----------
  function pencere({ baslik, govde, dugme: d = 'Tamam', sinif = 'bg', hazir = () => true, yap, bittiMesaj, kapatYazi = 'Vazgeç' }) {
    let k = el('gnD'); if (!k) { k = document.createElement('div'); k.id = 'gnD'; k.setAttribute('role', 'dialog'); k.setAttribute('aria-modal', 'true'); k.setAttribute('aria-labelledby', 'gnDb'); document.body.appendChild(k); }
    const once = document.activeElement; k.innerHTML = `<div class="gnDk"><h3 id="gnDb">${e(baslik)}</h3>${govde}<div class="hata" role="alert" style="margin-top:8px"></div><div class="g2"${yap ? '' : ' style="grid-template-columns:1fr"'}><button type="button" data-k="1">${e(kapatYazi)}</button>${yap ? `<button type="button" class="${sinif}" data-t="1">${e(d)}</button>` : ''}</div></div>`;
    const kapa = () => { k.classList.remove('acik'); k.innerHTML = ''; k.onkeydown = null; if (once?.isConnected) once.focus({ preventScroll: true }); }, t = k.querySelector('[data-t]'), bak = () => { if (t) t.disabled = !hazir(k); };
    k.querySelector('[data-k]').onclick = kapa; k.onkeydown = o => { if (o.key === 'Escape') { o.stopPropagation(); kapa(); } }; k.onclick = o => { if (o.target === k && !yap) kapa(); }; k.oninput = k.onchange = bak;
    if (t) t.onclick = async () => { t.disabled = true; k.querySelector('.hata').textContent = ''; try { const r = await yap(k); if (r !== false) { kapa(); if (bittiMesaj) bildir(bittiMesaj); } ekran(); } catch (h) { const y = k.querySelector('.hata'); if (y) y.textContent = h.message; bak(); } };
    k.classList.add('acik'); bak(); (k.querySelector('textarea,input:not([type=radio]):not([type=checkbox])') || k.querySelector('button')).focus({ preventScroll: true }); return { k, kapa };
  }
  const sec = (ad, v, bas, alt, isaretli, tip = 'radio') => `<label class="gnSec"><input type="${tip}" name="${ad}" value="${e(v)}"${isaretli ? ' checked' : ''}><span>${e(bas)}${alt ? `<small>${e(alt)}</small>` : ''}</span></label>`;
  function yayinPenceresi(v) {
    const L = E.cihazlar.filter(c => c.g && !c.g.test), yok = E.cihazlar.filter(c => !c.g).map(c => c.pc);
    pencere({ baslik: `${v} sürümünü yayınla`, dugme: 'Personele yayınla', bittiMesaj: `${v} yayınlandı`,
      govde: `<div class="m">Bu adımdan sonra sürüm personel bilgisayarlarına gider.</div>
        ${sec('gnK', 'hepsi', 'Bütün bilgisayarlar', yok.length ? `Servisi henüz kurulmamış olanlar bağlanınca alır: ${yok.join(', ')}` : '', true)}${sec('gnK', 'secili', 'Sadece seçtiklerim', '')}
        <div data-l hidden style="padding-left:14px">${L.map(c => sec('gnC', c.cihaz, c.pc, `${c.kisi || ''} ${c.g.surum || ''}`.trim(), false, 'checkbox')).join('') || '<div class="gnBos" style="margin-top:8px">Servisi kurulu başka bilgisayar yok.</div>'}</div>
        <div style="height:10px"></div><div class="m"><b>Zorunlu güncelleme.</b> Personel kurmadan paneli ve montaj klasöründeki Claude'u kullanamaz. Süren iş yarıda kalmaz.</div>
        <div style="height:10px"></div>${sec('gnO', '1', 'Bilgisayar boştayken kendiliğinden kurulsun', '10 dakika montaj yapılmadıysa sormadan kurar', false, 'checkbox')}
        <div class="gnOy"><label for="gnOyI">Onay için sürüm adını yaz: <b>${e(v)}</b></label><input id="gnOyI" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${e(v)}"></div>`,
      hazir: k => { const s = k.querySelector('[name=gnK]:checked').value === 'secili'; k.querySelector('[data-l]').hidden = !s; return k.querySelector('#gnOyI').value.trim() === v && (!s || k.querySelectorAll('[name=gnC]:checked').length > 0); },
      yap: k => rpc('guncelleme_yayinla', { p_surum: v, p_tur: 'kararli', p_hedef: k.querySelector('[name=gnK]:checked').value === 'secili' ? [...k.querySelectorAll('[name=gnC]:checked')].map(x => x.value) : null, p_zorunlu: true, p_kendiliginden: k.querySelector('[name=gnO]').checked, p_onay: k.querySelector('#gnOyI').value.trim() }) });
  }
  async function islem(is, v, b) {
    const c = E.cihazlar.find(x => x.cihaz === v), s = E.surumler.find(x => x.surum === v), y = E.yayinlar.find(x => String(x.id) === v), pcAd = c?.pc || v;
    if (is === 'hepsi') { b.disabled = true; const L = bekleyen(), S = await Promise.allSettled(L.map(x => rpc('guncelleme_iste', { p_islem: 'kur', p_cihaz: x.cihaz }))), K = L.filter((x, i) => S[i].status === 'rejected'), kap = L.filter(x => !canliG(x.g) && !K.includes(x)); bildir(K.length ? `Başlatılamadı: ${K.map(x => x.pc).join(', ')}` : `Kurulum başlıyor${kap.length ? ` · kapalı olan açılınca kurar: ${kap.map(x => x.pc).join(', ')}` : ''}`); return ekran(); }
    if (is === 'kur' || is === 'denetle') { b.disabled = true; try { await rpc('guncelleme_iste', { p_islem: is, p_cihaz: v }); bildir(is === 'kur' ? `${pcAd}: kurulum başlıyor` : `${pcAd} denetleniyor`); } catch (h) { bildir(h.message); } return ekran(); }
    if (is === 'claudeac' || is === 'claudekapa') { b.disabled = true; try { await rpc('guncelleme_claude_ac', { p_cihaz: v, p_acik: is === 'claudeac' }); bildir(is === 'claudeac' ? `${pcAd}: Claude kilidi açılıyor` : `${pcAd}: Claude yeniden kilitleniyor`); } catch (h) { bildir(h.message); } return ekran(); }
    if (is === 'pencere') { try { ac('test', await rpc('guncelleme_durumum', { p_cihaz: v })); planla(2000); } catch (h) { bildir(h.message); } return; }
    if (is === 'onizle') { const t = E.surumler.find(x => x.asama !== 'geri_cekildi') || {}; return ac('onizleme', { cihaz: 'ornek', ad: 'Örnek PC', servis: true, acik: true, durum: 'bekliyor', surum: yayindaki() && yayindaki() !== t.surum ? yayindaki() : 'v45', gerekli: true, zorunlu: true, indirme: 0, kurulum: 0, hedef: { surum: t.surum && t.surum !== 'v45' ? t.surum : 'v46', notlar: t.notlar || '- Daha hızlı montaj\n- Küçük düzeltmelerde sadece değişen yer yenilenir', boyut: t.boyut || 300000, tur: 'kararli' } }); }
    if (is === 'yayinla') return yayinPenceresi(v);
    if (is === 'testyay') return pencere({ baslik: `${v} testte denensin mi?`, govde: '<div class="m">Sadece test bilgisayarına gider. Personel bilgisayarlarına hiçbir şey gönderilmez.</div>', dugme: 'Teste gönder', bittiMesaj: `${v} test bilgisayarına gönderildi`, yap: () => rpc('guncelleme_yayinla', { p_surum: v, p_tur: 'test', p_zorunlu: false, p_kendiliginden: false }) });
    if (is === 'durdur') return pencere({ baslik: `${y.surum} yayını durdurulsun mu?`, govde: '<div class="m">Henüz kurmamış bilgisayarlara gitmez, açık pencereler kapanır. Kurmuş olanlarda bir şey değişmez.</div>', dugme: 'Yayını durdur', bittiMesaj: 'Yayın durduruldu', yap: () => rpc('guncelleme_durdur', { p_yayin: y.id, p_geri_cek: false }) });
    if (is === 'cek') return pencere({ baslik: `${y.surum} geri çekilsin mi?`, govde: '<div class="m">Bu sürümün bütün yayınları kapanır ve sürüm bir daha yayınlanamaz. Kurmuş olan bilgisayarlarda bir şey değişmez; düzeltmesi yeni sürümle gönderilir.</div>', dugme: 'Sürümü geri çek', sinif: 'br', bittiMesaj: `${y.surum} geri çekildi`, yap: () => rpc('guncelleme_durdur', { p_yayin: y.id, p_geri_cek: true }) });
    if (is === 'not') { const w = pencere({ baslik: `${v} güncelleme notu`, govde: '<div class="m">Personel bu notu güncelleme penceresinde görür. Her satır bir madde olsun, başına “-” koy.</div><textarea id="gnNt" maxlength="4000"></textarea>', dugme: 'Notu kaydet', bittiMesaj: 'Not kaydedildi', yap: k => rpc('guncelleme_not', { p_surum: v, p_not: k.querySelector('#gnNt').value.trim() }) }); w.k.querySelector('#gnNt').value = s?.notlar || ''; return; }
    if (is === 'test') return pencere({ baslik: c.g.test ? `${pcAd} test bilgisayarı olmasın mı?` : `${pcAd} test bilgisayarı olsun mu?`, govde: `<div class="m">${c.g.test ? 'Test sürümleri artık bu bilgisayara gitmez.' : 'Test sürümleri personelden önce bu bilgisayara da gider.'}</div>`, dugme: c.g.test ? 'Testten çıkar' : 'Test bilgisayarı yap', yap: () => rpc('guncelleme_test_pc', { p_cihaz: v, p_acik: !c.g.test }) });
    if (is === 'hazirla') { const t = E.cihazlar.find(x => x.g?.test); return pencere({ baslik: 'Yeni sürüm hazırla', govde: `<div class="m">Geliştirme klasöründeki hali ${e(t.pc)} paketler, imzalar ve depoya yükler. Personele gitmez; önce testte denenir.</div><textarea id="gnNt" maxlength="4000" placeholder="- Bu sürümde ne değişti?"></textarea><div class="gnOy"><label for="gnSa2">Sürüm adı (boş bırakırsan sıradaki ad verilir)</label><input id="gnSa2" autocomplete="off" placeholder="v46.1"></div>`, dugme: 'Hazırla', bittiMesaj: 'Paket hazırlanıyor',
      hazir: k => k.querySelector('#gnNt').value.trim().length > 2 && /^$|^v\d{2,4}(\.\d{1,3})?$/.test(k.querySelector('#gnSa2').value.trim()), yap: k => rpc('guncelleme_iste', { p_islem: 'paketle', p_cihaz: t.cihaz, p_veri: { not: k.querySelector('#gnNt').value.trim(), surum: k.querySelector('#gnSa2').value.trim() || null } }) }); }
    if (is === 'bagla') return pencere({ baslik: `${pcAd} nasıl bağlanır?`, govde: `<div class="m" style="font-size:14px">1. Kurulum dosyasını (Metropol_Guncelleme_Kurulum.exe) o bilgisayarda bir kez çalıştır.<br>2. ${c.ajan_son ? 'Panel ajanı zaten kurulu olduğu için kod istemez, kendiliğinden bağlanır.' : 'Kurulum kod isterse aşağıdaki düğmeyle üret ve oraya yaz.'}</div><div data-kod></div>`, dugme: 'Bağlantı kodu üret', kapatYazi: 'Kapat',
      yap: async k => { const kod = await rpc('guncelleme_kod_uret', { p_cihaz: v }); k.querySelector('[data-kod]').innerHTML = `<div class="gnKod">${e(kod.slice(0, 5))}-${e(kod.slice(5))}</div><div class="m">30 dakika geçerli, bir kez kullanılır.</div>`; k.querySelector('[data-t]').textContent = 'Yeni kod üret'; k.querySelector('[data-t]').disabled = false; return false; } });
  }

  // ana kod bu dosyadan önce oturumu açtıysa
  if (typeof rol !== 'undefined' && rol) window.guncellemeBaslat();
})();
