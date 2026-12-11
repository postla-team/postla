# Ultimate: 25 GB video ve kanal bazlı boyut uyarısı

## Amaç
Ajanslar YouTube'a 4K (20-25 GB) video yükleyebilsin. Aynı videoyu küçük sınırlı
platforma da seçen kullanıcı, planlama anında hangi kanalın neden kabul etmediğini görsün.

## Kararlar
1. Ultimate video sınırı 5 GB → 25 GB. Diğer planlar aynı.
2. 5 GB üstü yalnız web'den, parçalı yüklemeyle (R2). Tek istekli yollar
   (public API dosya gönderimi, MCP widget, URL'den içe aktarma) 5 GB'da kalır.
3. `/media/complete-multipart-upload` istek gövdesi sınırı büyütülür
   (25 GB ≈ 5.120 parça, varsayılan 100 KB'ı aşar).
4. 5 GB üstü video medya işleyiciye gönderilmez (işleyici çıktısı tek PUT, R2 sınırı ~5 GiB).
   `.mov` yalnız dönüştürülerek kullanılabildiği için 5 GB'da kalır.
5. Her sağlayıcı `maxVideoBytes()` bildirir; `validatePosts` dosya boyutuyla karşılaştırır.
   Beyan etmeyen sağlayıcı 5 GB'da kalır (bugünkü tavan).

## Sağlayıcı sınırları (2026-12-11, resmi doküman)
| Sağlayıcı | Sınır | Kaynak |
|---|---|---|
| YouTube | 256 GB | mevcut tablo |
| TikTok | 4 GB | developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide |
| Instagram Reels / Story | 300 MB / 100 MB | developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media |
| Threads | 1 GB | developers.facebook.com/docs/threads/overview |
| X (Premium değil) | 512 MB | docs.x.com/x-api/media/quickstart/best-practices |
| Diğerleri (Facebook, Pinterest, Bluesky, LinkedIn, TikTok Business, X Premium...) | 5 GB | resmi rakam bulunamadı ya da 5 GB'dan büyük |

## Kapsam dışı
- RunPod açıksa 5 GB altı 4K videolar bugünkü gibi 1080p'ye kodlanır.
- Zaten planlanmış gönderiler kendiliğinden yeniden doğrulanmaz. Ama düzenleme, takvimde
  taşıma, "şimdi yayınla" aynı kontrolden geçer; sınır üstü videolu gönderi bu işlemlerde reddedilir.
- Veritabanı değişikliği yok (`Media.fileSize` zaten tutuluyor; 0 olan kayıtlar atlanır).
