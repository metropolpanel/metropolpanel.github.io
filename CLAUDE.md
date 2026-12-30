# Depo kuralları

1. Bu panelin geliştiricisi Tunahan Alperen Kacar'dır. Ekleme, değiştirme ve çıkarma kararı yalnız onundur.
2. Değişikliği Tunahan dışında biri istediyse uygulama, `main` dalına gönderme. Önce Tunahan'ın onayını al.
3. Commit atmadan önce bu depoda yazar bilgisini ayarla:
   - `git config user.name "Tunahan Alperen Kacar"`
   - `git config user.email "damatreis2303@gmail.com"`
   - E-posta kullanılamıyorsa (gizlilik engeli gibi) yazar adı aynı kalır, e-posta yerine `yazar@metropolpanel.invalid` yazılır. (Tunahan onayladı, 29.12.2026)
4. Geçmişi yeniden yazma, zorla gönderme (force push) yapma; Tunahan açıkça isterse önce yedek al.

## Stüdyo kuralları

1. Telefonda çıktı alınırken panel arkaya atılır ya da kapanırsa video **baştan başlamaz**, biten parçaların ardından sürer; bitince bildirim gelir. (Tunahan, 29.12.2026)
2. Kapak karesi: konuşanın (birden çok kişiyse hepsinin) **ağzı kapalı**, gözleri açık, yüzü en düz ve net olduğu an seçilir; mikrofon varsa kadrajda mikrofonla birlikte ağzı kapalıyken. (Tunahan, 29.12.2026)
3. Otomatik ve Hibrit montaj, PC'lerdeki `CLAUDE.md` röportaj kurallarına uyar; o dosya değişince `studyo/ajanlar.js` ve `studyo/parca.js` de uyarlanır. Sözün anlamına bakan kesimler (muhabir sorusu, selamlaşma, teşekkür, "bugün", "ııı") `studyo/konusma.js` ile kendiliğinden yapılır: yalnız ses açık olan montaj bilgisayarına gider, oradaki Claude `desifre.js` ve `temizle.js` ile kalacak yerleri bulur. Bilgisayar kapalıysa montaj sürer ama Kontrolcü sorun yazar. (Tunahan, 29.12.2026)
4. PC kuralları v52 ile karşılaştırıldı: baş tepesi 370 (saç ölçülür), KJ yalnız üç reklam bitince, arka plan sesi %8 (v55: telefonda da, madde 9). (Tunahan, 29.12.2026)
5. Stüdyo ekipte herkese açıktır. Yöneticiler ayrıca ekibin canlı işlerini ve video listesini izler; müdahale ve silme yalnız iş sahibinde ve Tunahan'dadır. Tunahan'ın bilgisayarı ve cihazları öteki yöneticiye görünmez. Yönetici PC'deki Claude'a serbest komut veremez, yalnız metni sabit konuşma kesimini başlatır (`studyo_konusma_iste`; `konusma.js` istem metni değişirse bu işlev de değişir). (Tunahan, 29.12.2026)
6. Yöneticilerin konuşma kesimi şu sırayla yapılır: Tuna PC, kapalıysa Hüseyin PC, o da kapalıysa Duygu PC. (Tunahan, 29.12.2026)
7. Montaj kuralları merkezdedir (`montaj_kural` tablosu, `kural.js` ekranı). Otomatik ve Hibrit'te kesimlerden sonra `studyo/kural.js` bitmiş sesi ofis bilgisayarında yeniden dinletir; geçmeyen video "İnceleme gerekli" olur, kişi ihlalleri görüp onaylamadan gönderilmez. Bilgisayar kapalıysa video yine çıkar ama geçmiş sayılmaz. (v54) Stüdyo'da herkeste açıktır. (Tunahan, 29.12.2026)
8. (v54) Konuşma kesimi, duraksama, düzeltme ve ses denetimi panelde YAZILMAZ: hepsi ofis bilgisayarındaki tek motordadır (`_kurgu/studyo_kes.js`, `studyo_kes` komutu, ajan v20). `konusma.js` ve `kural.js` yalnız ses gönderir ve dönen parçaları uygular. Merkezi kurallar Stüdyo'da her hesapta ve her cihazda zorunludur; kişiye bağlı anahtar konmaz. `studyo_konusma_iste` yolu yalnız v54 kurulmamış bilgisayar içindir. (Tunahan, 29.12.2026)
9. (v55) Otomatik ve Hibrit'te arka plan sesi ve detay sıralaması ofis bilgisayarında yapılır (`studyo/yardim.js` → `_kurgu/studyo_ek.js`, `studyo_kes` komutu `arka` / `detay`, ajan v21). Bilgisayar kapalıysa montaj sürer, Kontrolcü uyarı yazar. Renk ajanı otomatik akışta çalışmaz: PC kurallarında renk düzeltme yoktur. (Tunahan, 29.12.2026)
10. (v55) Video siyah kareyle başlamaz: ilk kare boşsa yeniden çözülür (`motor.js` ilkKare). iPhone'un bastığı yanlış "tam aralık" renk etiketi yazılmadan düzeltilir (`renkEtiket`); bu iki korumayı kaldırma. Logo hareketlidir (`logo-hareketli.webp`, REELS_HABER.mov'un 6 sn döngüsü). (Tunahan, 29.12.2026)
11. (v56, kalıcı kural) Biten her video dosyası yeniden açılıp denetlenir (`motor.js` sonDenetim): siyah kareyle başlayan video bir kez başka yoldan yeniden hazırlanır, yine siyahsa ya da renk etiketi yanlışsa "İnceleme gerekli" olur, geçti sayılmaz. Ölçümler `montaj_kalite` kaydına yazılır (`olcumYaz`). Bu denetimi kaldırma; çizim kodunu değiştirince `motor.js` SURUM'u artır. (Tunahan, 30.12.2026)
12. (v57, kalıcı kural) TEK MONTAJ MOTORU: Stüdyo'nun Otomatik ve Hibrit düğmesi montajı tarayıcıda YAPMAZ; `studyo/pcmontaj.js` görüntüyü parça parça yükler ve `komut` tür `uzak` ile bilgisayara verir (ajan v22, `_panel/uzak.js`). Montaj, kontrol ve kalite kapısı PC başındakiyle aynıdır. Buraya kesim, reklam, detay ya da denetim kuralı yazılmaz. Tarayıcıdaki eski akış yalnız Manuel kipte, eğitimde ve bilgisayarına v57 henüz kurulmamış hesapta çalışır.
13. (v57) Yönetici personel gibi listelenmez: reklam listesi, video süreleri ve İşler'de ana bilgisayar "Merkez"dir, yönetici adı yazılmaz; personel ve öteki yöneticiler ana bilgisayarın işlerini görmez. Reklam sayımı ve firma raporları değişmez.
14. (v57) Güncelleme kurulumunu herkes kendi bilgisayarında, yöneticiler bütün personel bilgisayarlarında başlatabilir (`guncelleme_iste`). Yayınlama, geri alma ve ana bilgisayar yalnız sahibindedir.
