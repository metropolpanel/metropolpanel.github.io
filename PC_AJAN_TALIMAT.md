# Tuna PC ajanı: güncelleme talimatı (bunu PC'deki Claude'a ver)

Supabase'e yeni fonksiyonlar eklendi. Hepsi PC anahtarıyla çağrılır (`anahtar` = ajanın mevcut anahtarı), mevcut `ajan_*` fonksiyonları gibi.

## 1) Haber fotoğrafı: kim eklerse kabul et, devam et
Fotoğraf panelden (`haber_foto` komutu, `veri.kaynak = "panel"`) ya da Telegram'dan gelebilir. İkisinde de AYNI adımı izle:

1. `rpc ajan_haber_foto_al(anahtar, p_id, p_kaynak)` çağır (`p_kaynak`: `"panel"` veya `"telegram"`).
2. Dönen `kabul: true` ise: bu fotoğrafla kapağı yap (1600x1066), sitede kapağı güncelle, haberi aktif et, sonra
   `rpc ajan_haber_guncelle(anahtar, p_id, {"durum":"yayinda"})` yaz. Bota ve panele "Kapak yapıldı, haber yayında" bildir.
3. Dönen `kabul: false` ise: fotoğraf zaten öbür kaynaktan gelmiş (`kaynak` alanında yazar). İkinci fotoğrafı işleme;
   gönderene "Fotoğraf zaten <kaynak> üzerinden geldi, kapak hazırlanıyor/yayında" de. Panel komutunu `bitti` olarak kapat.
4. Telegram botu, panelden gelen fotoğrafları `rpc bot_haber_foto(anahtar)` ile görüp kendi tarafında "gönderildi" göstersin.

## 2) Haber listesini ASLA bütün olarak üstüne yazma
Telegram botu ve ajan aynı anda yazınca birbirinin değişikliğini siliyordu. Artık tek haber değişikliği için:
`rpc ajan_haber_guncelle(anahtar, p_id, p_alanlar)` kullan (örn. `{"durum":"beklemede"}`, `{"durum":"foto_bekliyor","manset":"...","kategori":"..."}`).
Liste yoksa haberi en üste ekler, varsa sadece verilen alanları değiştirir. `ajan_veri("haberler", ...)` ile tüm listeyi yazma.

## 3) Haber listesi sürekli güncel kalsın
Ajan, siteden haber durumlarını (yayında / pasif) **her 2 dakikada bir** okusun. Değişen her haberi `ajan_haber_guncelle` ile yazsın.
Panel bu kaydı anında gösteriyor ve "Liste X dk önce güncellendi" yazıyor.

## 4) Reklam sırası kilidi (montaja başlarken)
- `rpc ajan_reklam_al(anahtar, p_cihaz)` → `kilitli: true` dönerse 15 sn bekle, tekrar dene. `kilitli: false` ise `kayit` içindeki güncel kayda göre reklam seç.
- Montaj bitince: `rpc ajan_reklam_yaz(anahtar, p_cihaz, p_deger)`. `son[]` içindeki her video kaydına `zaman` (ISO) ve `foto` (küçük kare/thumbnail URL) ekle, kural yüzünden atlananları `ertelenen` içine yaz.
- Montaj iptal olursa: `rpc ajan_reklam_birak(anahtar, p_cihaz)`. Kilit 10 dk içinde bırakılmazsa kendiliğinden düşer.

## 5) PC kesinti bildirimi
Supabase artık her dakika kontrol ediyor; ajanın ayrıca bir şey yapması gerekmiyor. Sadece her dakika `ajan_sinyal` göndermeye devam etsin.
