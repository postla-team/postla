# Postiz Upstream Entegrasyon TODO Listesi (Postla)

Bu doküman, upstream **`gitroomhq/postiz-app`** deposundaki açık Pull Request'leri ve açık Issue'ları **Postla** projesine adım adım entegre etmek için hazırlanmış kapsamlı yol haritasıdır.

- **Upstream Depo:** [gitroomhq/postiz-app](https://github.com/gitroomhq/postiz-app)
- **Anlık Görüntü (Snapshot) Tarihi:** `2026-12-05`
- **Postla Baz Commit'i:** `b4b7d80f` (Upstream PR `#2544` birleşimine kadar güncel)
- **Postla Özel Commit'leri (Mevcut Farklar):**
  - `ccfff366` — Postla marka dönüşümü (Nordic Slate & Emerald UI, AGPL-3.0 bildirimleri)
  - `869efd21` — Aktif/yakında kanallar, X OAuth 2.0 PKCE ve LinkedIn scope fallback
  - `1a6a5326` — Herkese açık gizlilik, kullanım şartları ve veri silme sayfaları

---

## Özet Tablo

| Kategori | Upstream Toplam | Hariç Tutulan | Aksiyon Alınacak TODO | Açıklama |
| :--- | :---: | :---: | :---: | :--- |
| **Açık Pull Request'ler** | 71 | 2 | **69** | `#1902` (otomatik staging→prod meta PR) ve `#1804` (`#1860` kopyası) hariç |
| **Açık Issue'lar** | 149 | 6 | **143** | Hazır bir PR tarafından zaten çözülen 6 issue (`#510`, `#1124`, `#1570`, `#1964`, `#2222`, `#2548`) hariç |
| **Toplam TODO Maddesi** | **220** | **8** | **212** | **69 PR + 143 Issue** |

---

## Önerilen Entegrasyon Akışı ve Yardımcı Komutlar

1. **Önce Postla Durumunu Doğrula (Bölüm 2.1):** X OAuth 2.0 (`#2525`, `#2543`), LinkedIn API versiyonu (`#2005`) ve LinkedIn scope fallback (`#2496`, `#2400`, `#1582`) maddelerini mevcut Postla koduyla karşılaştırıp kapat.
2. **Hazır PR'lardan Başla (Bölüm 1):** 55 açık PR `staging` dalını, 15 PR `main` dalını ve 1 PR (`#1745`) `fix/default-org-prefer-subscribed` dalını hedefler. `staging` hedefli PR'lar Postla'nın `main` bazına göre çakışma çıkarabileceğinden doğrudan merge yerine `gh pr diff` ile inceleyip seçici port etmek en güvenli yoldur.
3. **Yüksek Öncelikli Düzeltmelerle İlerle:** Güvenlik/Auth (1.1), Temporal/Yayınlama (1.2), Medya/Depolama (1.4) ve Sosyal Sağlayıcı (1.3) başlıklarını ön sıraya al.
4. **Hata Issue'larını Çöz (Bölüm 2.2 – 2.6):** PR'ı olmayan güvenlik, altyapı, sağlayıcı ve API hatalarını sırayla ele al.
5. **Özellik & Kanal Taleplerini Planla (Bölüm 2.7 – 2.9):** Ürün yol haritasına göre seçerek uygula; `2.10` bölümündeki Postiz Cloud'a özel veya geçersiz maddeleri Postla için eleyerek kapat.

```powershell
# Bir PR'ın açıklamasını ve diff'ini incele
gh pr view <NO> --repo gitroomhq/postiz-app
gh pr diff <NO> --repo gitroomhq/postiz-app

# Bir PR'ı doğrudan patch olarak uygulamayı dene (çakışma varsa --3way veya manuel uyarlama)
gh pr diff <NO> --repo gitroomhq/postiz-app | git apply --check

# Bir Issue'nun detaylarını ve yorumlarını oku
gh issue view <NO> --repo gitroomhq/postiz-app --comments
```

---

## BÖLÜM 1: Hazır Pull Request'ler (69 Adet)

> **Not:** `PR #1902` (staging batch release) ve `PR #1804` (`#1860` kopyası) ayrı TODO olarak eklenmemiştir (bkz. Bölüm 3).

### 1.1 Güvenlik, Auth & OAuth Düzeltmeleri (6)

- [x] **[PR #1671](https://github.com/gitroomhq/postiz-app/pull/1671)** — `fix(security): block literal private/loopback IPs in SSRF-safe dispatcher` — SSRF korumasında doğrudan yazılan private/loopback IP adreslerini engeller (`staging`, `+31/-27, 1f`) — *(doğrulandı: mevcut kodda zaten var)*
- [x] **[PR #2050](https://github.com/gitroomhq/postiz-app/pull/2050)** — `fix: return 400 for an expired or reused OAuth connect state` — Süresi dolmuş veya tekrar kullanılmış OAuth connect state isteklerinde 500 yerine 400 döner (`staging`, `+15/-6, 2f`)
- [x] **[PR #2052](https://github.com/gitroomhq/postiz-app/pull/2052)** — `fix: return 4xx for missing post/media/integration and bad OAuth login callbacks` — Eksik post/medya/entegrasyon ve hatalı OAuth login callback'lerinde 500 yerine anlamlı 4xx döner (`staging`, `+24/-6, 4f`)
- [x] **[PR #1390](https://github.com/gitroomhq/postiz-app/pull/1390)** — `fix: wire POSTIZ_OAUTH_SCOPE env var into OAuth generateLink (#1382)` — `POSTIZ_OAUTH_SCOPE` ortam değişkenini OAuth `generateLink` akışına bağlar (`staging`, `+7/-1, 1f`)
- [ ] **[PR #1976](https://github.com/gitroomhq/postiz-app/pull/1976)** — `feat: implement user registration approval process and update registration mode handling` — Kullanıcı kayıt onay süreci ve kayıt modu yönetimini ekler (`staging`, `+375/-28, 21f`)
- [x] **[PR #1795](https://github.com/gitroomhq/postiz-app/pull/1795)** — `fix: trim trailing slashes from URL env vars` — URL ortam değişkenlerinin sonundaki fazla `/` karakterlerini temizler (`staging`, `+18/-6, 5f`)

### 1.2 Yayınlama, Orchestrator (Temporal) & Token Yenileme Düzeltmeleri (12)

- [x] **[PR #1323](https://github.com/gitroomhq/postiz-app/pull/1323)** — `fix(orchestrator): catch WorkflowExecutionAlreadyStartedError to prevent retry loop` — Temporal'da `WorkflowExecutionAlreadyStartedError` hatasını yakalayarak sonsuz yeniden deneme döngüsünü önler (`staging`, `+34/-30, 1f`) — *(doğrulandı: mevcut kodda zaten var)*
- [x] **[PR #1690](https://github.com/gitroomhq/postiz-app/pull/1690)** — `fix: keep Temporal workflow when a scheduled post is edited without a time change` — Zamanı değişmeden düzenlenen zamanlanmış gönderilerde mevcut Temporal iş akışını korur (`staging`, `+31/-2, 1f`)
- [x] **[PR #1681](https://github.com/gitroomhq/postiz-app/pull/1681)** — `fix(instagram): persist publish state at the publish boundary to prevent duplicates and false failures` — Instagram'da mükerrer paylaşım ve sahte başarısızlıkları önlemek için yayın durumunu sınırda kalıcı kaydeder (`staging`, `+147/-34, 8f`) — *(uygulandı: `post.activity.ts` `getPostReleaseId` idempotency + `progress` callback + `igPermalink` fallback & `comment()` koruması)*
- [x] **[PR #1822](https://github.com/gitroomhq/postiz-app/pull/1822)** — `fix(refresh): only disconnect channels on recognized auth errors, log refresh failures` — Token yenilemede kanalları yalnızca tanınan auth hatalarında koparır ve yenileme hatalarını loglar (`main`, `+67/-6, 4f`)
- [x] **[PR #2043](https://github.com/gitroomhq/postiz-app/pull/2043)** — `fix(orchestrator): skip blank thread items when publishing` — Yayınlama sırasında boş thread öğelerini atlar (`staging`, `+9/-1, 1f`)
- [x] **[PR #2048](https://github.com/gitroomhq/postiz-app/pull/2048)** — `fix: treat failing reConnect as a refresh failure (YouTube 'Channel not found')` — Başarısız `reConnect` durumunu token yenileme hatası olarak ele alır (`staging`, `+48/-29, 1f`)
- [x] **[PR #2051](https://github.com/gitroomhq/postiz-app/pull/2051)** — `fix(gmb): keep pending channels pending on refresh/reconnect, guard posts without a location` — GMB pending kanalları yenileme/yeniden bağlanmada pending tutar ve lokasyonsuz gönderileri engeller (`staging`, `+45/-5, 4f`, Çözdüğü issue: [#1964](https://github.com/gitroomhq/postiz-app/issues/1964)) — *(uygulandı: `no.auth.integrations.controller.ts` pending reconnect, `integration.service.ts` `inBetweenSteps`/`Disconnect`, `gmb.provider.ts` `checkLocationId` + 404 + YouTube typo fix; `#1964` çözüldü)*
- [x] **[PR #2071](https://github.com/gitroomhq/postiz-app/pull/2071)** — `fix(channels): offer already-connected pages in the continue-integration picker` — Entegrasyon tamamlama seçicisinde halihazırda bağlı sayfaları da sunar (`staging`, `+10/-33, 3f`)
- [x] **[PR #2072](https://github.com/gitroomhq/postiz-app/pull/2072)** — `fix(integrations): keep inBetweenSteps across a token refresh` — Token yenileme sırasında `inBetweenSteps` bayrağını korur (`staging`, `+3/-1, 1f`)
- [x] **[PR #1719](https://github.com/gitroomhq/postiz-app/pull/1719)** — `fix(instagram,facebook): prevent broken page-grant channels and guide reconnection` — Meta bozuk sayfa izni (page-grant) kaynaklı kanalları önler ve yeniden bağlanma yönlendirmesi ekler (`staging`, `+349/-41, 25f`) — *(uygulandı: `tasks`/`CREATE_CONTENT` `no_publish_permission`, Meta error 190/impersonate mesajları, `toolTip`, EN/TR Postla çevirileri; `not_granted`/`auth_type=rerequest` zaten mevcuttu)*
- [x] **[PR #1882](https://github.com/gitroomhq/postiz-app/pull/1882)** — `fix(posts): validate posts when they become publishable` — Taslak gönderiler zamanlanmış/yayınlanabilir duruma geçerken sağlayıcı kurallarını doğrular (`staging`, `+146/-51, 18f`) — *(uygulandı: `posts.service.ts` `validateExistingPostOrThrow` + `calendar.tsx` 400 rollback/toast)*
- [x] **[PR #1923](https://github.com/gitroomhq/postiz-app/pull/1923)** — `fix(posts): reject post creation on disabled channels outside the dashboard` — Dashboard dışındaki API/MCP yollarından devre dışı kanallara gönderi oluşturmayı reddeder (`staging`, `+24/-8, 4f`)

### 1.3 Sosyal Medya Sağlayıcı Düzeltmeleri & İyileştirmeleri (9)

- [x] **[PR #2441](https://github.com/gitroomhq/postiz-app/pull/2441)** — `fix(youtube): log the raw error when setting the thumbnail fails` — YouTube küçük resim ayarlama hatasında ham hatayı loglar (`main`, `+27/-14, 1f`)
- [x] **[PR #1450](https://github.com/gitroomhq/postiz-app/pull/1450)** — `fix(tiktok): move video_cover_timestamp_ms from source_info to post_info` — TikTok API payload'unda `video_cover_timestamp_ms` alanını `post_info` altına taşır (`staging`, `+95/-75, 1f`, Not: Postla bazında `881ac768` ile çakışma/güncellik kontrolü yap) — *(doğrulandı & tamamlandı: `DIRECT_POST` zaten `post_info.video_cover_timestamp_ms` içeriyordu, `MEDIA_UPLOAD` dalına da eklendi)*
- [x] **[PR #1460](https://github.com/gitroomhq/postiz-app/pull/1460)** — `fix(tiktok): add privacy_level to UPLOAD mode post_info body` — TikTok `UPLOAD` modunda `post_info` gövdesine `privacy_level` alanını ekler (`staging`, `+3/-0, 1f`)
- [x] **[PR #1439](https://github.com/gitroomhq/postiz-app/pull/1439)** — `fix(bluesky): normalize URL length to 23 chars in character count` — Bluesky karakter sayacında URL uzunluklarını 23 karakter olarak normalize eder (`staging`, `+17/-1, 1f`)
- [x] **[PR #1438](https://github.com/gitroomhq/postiz-app/pull/1438)** — `fix(facebook): remove deprecated read_insights scope from OAuth` — Facebook OAuth kapsamından kaldırılmış `read_insights` scope'unu çıkarır (`staging`, `+1/-1, 1f`)
- [x] **[PR #1332](https://github.com/gitroomhq/postiz-app/pull/1332)** — `fix: migrate LinkedIn comment API from deprecated v2 to REST` — LinkedIn yorum API'sini kullanımdan kaldırılan v2'den REST uç noktasına taşır (`staging`, `+32/-37, 2f`)
- [x] **[PR #1947](https://github.com/gitroomhq/postiz-app/pull/1947)** — `fix: enforce Telegram 1024-character caption limit when media is attached` — Telegram'da medya eklendiğinde 1024 karakterlik başlık sınırını zorunlu kılar (`staging`, `+118/-42, 8f`)
- [x] **[PR #1887](https://github.com/gitroomhq/postiz-app/pull/1887)** — `feat(instagram): add "Share Reel to Feed" toggle (share_to_feed)` — Instagram Reel gönderileri için "Akışta Paylaş" (`share_to_feed`) anahtarı ekler (`staging`, `+45/-1, 19f`) — *(uygulandı: Instagram Reel `share_to_feed` DTO + `postPending` + checkbox)*
- [ ] **[PR #1499](https://github.com/gitroomhq/postiz-app/pull/1499)** — `feat: add more text formats to telegram editor` — Telegram editörüne ek metin biçimlendirme seçenekleri ekler (`staging`, `+612/-118, 12f`)

### 1.4 Medya Yükleme & Depolama (8)

- [ ] **[PR #1660](https://github.com/gitroomhq/postiz-app/pull/1660)** — `feat: add S3-compatible storage provider` — AWS S3 ve MinIO uyumlu S3 depolama sağlayıcısı desteği ekler (`staging`, `+482/-13, 14f`, Çözdüğü issue: [#1124](https://github.com/gitroomhq/postiz-app/issues/1124))
- [x] **[PR #1860](https://github.com/gitroomhq/postiz-app/pull/1860)** — `feat(upload): reject mp4 uploads missing the moov atom` — `moov` atomu eksik/bozuk MP4 yüklemelerini reddeder (`main`, `+60/-1, 3f`, kopya PR: `#1804`) — *(doğrulandı: main akışlı yükleme mimarisine geçtiği için bellek-tamponlu kontrol geçersiz)*
- [x] **[PR #1785](https://github.com/gitroomhq/postiz-app/pull/1785)** — `fix(uploads): don't let Transloadit override local storage uploads` — Transloadit ayarlarının yerel depolama yüklemelerini ezmesini engeller (`main`, `+18/-3, 3f`) — *(doğrulandı: Transloadit main'den kaldırıldı)*
- [x] **[PR #1948](https://github.com/gitroomhq/postiz-app/pull/1948)** — `fix: reject post attachments that were never uploaded to the media library` — Medya kütüphanesine hiç yüklenmemiş/geçersiz dosya eklerini reddeder (`staging`, `+66/-9, 3f`)
- [ ] **[PR #1995](https://github.com/gitroomhq/postiz-app/pull/1995)** — `feat(settings): Skip Media Rescale user setting` — Kullanıcı ayarlarına "Medya Yeniden Ölçeklemeyi Atla" seçeneğini ekler (`staging`, `+191/-6, 9f`)
- [x] **[PR #2024](https://github.com/gitroomhq/postiz-app/pull/2024)** — `fix: keep the original file name on API, MCP and agent uploads` — API, MCP ve Agent yüklemelerinde orijinal dosya adını korur (`staging`, `+17/-5, 4f`)
- [x] **[PR #2063](https://github.com/gitroomhq/postiz-app/pull/2063)** — `fix(media): guard against an upload result without Transloadit results` — Transloadit sonucu içermeyen yükleme yanıtlarına karşı koruma ekler (`staging`, `+7/-1, 1f`) — *(doğrulandı: Transloadit main'den kaldırıldı)*
- [x] **[PR #2064](https://github.com/gitroomhq/postiz-app/pull/2064)** — `fix(media): reset the uploader with cancelAll instead of clear on error` — Yükleme hatasında Uppy/uploader durumunu `clear` yerine `cancelAll` ile sıfırlar (`staging`, `+1/-1, 1f`) — *(doğrulandı: new.uploader.tsx zaten cancelAll() kullanıyor)*

### 1.5 Performans, Altyapı & Bakım (6)

- [x] **[PR #1651](https://github.com/gitroomhq/postiz-app/pull/1651)** — `perf(orchestrator): add POSTIZ_ACTIVE_PROVIDERS to limit idle Temporal workers` — `POSTIZ_ACTIVE_PROVIDERS` ile boşta çalışan Temporal worker sayısını sınırlar (`staging`, `+21/-1, 2f`, Çözdüğü issue: [#1570](https://github.com/gitroomhq/postiz-app/issues/1570))
- [x] **[PR #1505](https://github.com/gitroomhq/postiz-app/pull/1505)** — `lazy load wallet provider on auth page` — Auth sayfasında cüzdan sağlayıcısını (Web3) lazy load ile yükler (`staging`, `+8/-1, 1f`)
- [x] **[PR #2185](https://github.com/gitroomhq/postiz-app/pull/2185)** — `fix(sentry): stop reporting pre-controller body-parser and aborted-request errors` — Controller öncesi body-parser ve iptal edilen istek hatalarının Sentry'ye raporlanmasını durdurur (`main`, `+4/-0, 1f`)
- [x] **[PR #1772](https://github.com/gitroomhq/postiz-app/pull/1772)** — `feat(email): optional EMAIL_REPLY_TO_ADDRESS reply-to for all outgoing emails` — Tüm giden e-postalar için opsiyonel `EMAIL_REPLY_TO_ADDRESS` reply-to desteği ekler (`staging`, `+10/-13, 5f`)
- [x] **[PR #1627](https://github.com/gitroomhq/postiz-app/pull/1627)** — `fix: prevent TypeError in Chatbase embed` — Chatbase embed bileşenindeki TypeError hatasını önler (`main`, `+2/-4, 1f`)
- [x] **[PR #1464](https://github.com/gitroomhq/postiz-app/pull/1464)** — `chore: removed unused import and fix typos` — Kullanılmayan import'ları temizler ve yazım hatalarını düzeltir (`staging`, `+4/-5, 1f`) — *(uygulandı: `picks.socials.component.tsx` `exising`→`existing`; `makeId` zaten temizlenmişti)*

### 1.6 Agent, MCP & Public API (6)

- [x] **[PR #1850](https://github.com/gitroomhq/postiz-app/pull/1850)** — `fix(mcp): return 405 for GET/DELETE on the streamable-HTTP endpoints` — Streamable-HTTP MCP uç noktalarındaki GET/DELETE isteklerine 405 döner (`main`, `+26/-0, 1f`) — *(uygulandı: `start.mcp.ts` Streamable-HTTP GET/DELETE → 405; `subscriptions/listen` korundu)*
- [x] **[PR #1949](https://github.com/gitroomhq/postiz-app/pull/1949)** — `feat: tell MCP agents to upload before scheduling and use the returned path` — MCP ajanlarını zamanlamadan önce medya yükleyip dönen yolu kullanmaya yönlendirir (`staging`, `+7/-2, 3f`) — *(uygulandı: `generate.image.tool.ts`, `integration.schedule.post.ts`, `upload.from.url.tool.ts`)*
- [x] **[PR #2012](https://github.com/gitroomhq/postiz-app/pull/2012)** — `feat(posts): opt-in attachments on the posts list (API + agent tool)` — Gönderi listeleme API'sinde ve agent aracında isteğe bağlı eklenti (attachments) dönüşü sağlar (`staging`, `+79/-9, 6f`) — *(uygulandı: `includeAttachments` API + `postsListTool` + `load.tools.service.ts`)*
- [x] **[PR #2109](https://github.com/gitroomhq/postiz-app/pull/2109)** — `fix(agent): page postsListTool results` — Agent `postsListTool` sonuçlarına sayfalama (pagination) desteği ekler (`main`, `+32/-9, 2f`) — *(uygulandı: `postsListTool` `PAGE_SIZE = 50` sayfalama; mevcut `error` ve `deletePostTool` korundu)*
- [x] **[PR #2110](https://github.com/gitroomhq/postiz-app/pull/2110)** — `feat(agent): add deletePostTool` — Agent'a gönderi silme aracı (`deletePostTool`) ekler (`main`, `+79/-4, 5f`, Not: Postla bazında `b53f41bd` ChatGPT submission commit'i ile uyumunu doğrula) — *(doğrulandı: `delete.post.tool.ts` zaten mevcut, yorum ID koruması dahil)*
- [x] **[PR #2291](https://github.com/gitroomhq/postiz-app/pull/2291)** — `fix(seedance): allow text-to-video generation without images` — Seedance AI video üretiminde görsel olmadan metinden videoya üretime izin verir (`staging`, `+318/-44, 33f`) — *(kapsam dışı: Postla'da AI video üretimi kullanıcı kararıyla kapalı)*

### 1.7 Çekirdek Ürün Özellikleri, Organizasyon, Takım, Admin & UI/UX (16)

- [x] **[PR #1916](https://github.com/gitroomhq/postiz-app/pull/1916)** — `feat: create additional organizations + rename organization` — Mevcut hesaptan yeni organizasyon oluşturma ve organizasyon adını değiştirme özelliği ekler (`staging`, `+418/-18, 26f`, Çözdüğü issue: [#2222](https://github.com/gitroomhq/postiz-app/issues/2222)) — *(uygulandı: ek organizasyon oluşturma + ad değiştirme, `makeSecureId`, `#2222` çözüldü)*
- [ ] **[PR #1745](https://github.com/gitroomhq/postiz-app/pull/1745)** — `fix: persist last selected org on the user` — Kullanıcının son seçtiği organizasyonu kalıcı olarak saklar (`fix/default-org-prefer-subscribed`, `+41/-1, 6f`, Çözdüğü issue: [#2222](https://github.com/gitroomhq/postiz-app/issues/2222) ile ilişkili, Uyarı: Eski dalda — doğrudan `main` üzerine rebase/uyarlama gerektirir)
- [x] **[PR #1963](https://github.com/gitroomhq/postiz-app/pull/1963)** — `feat: user timezone setting via a display-lens conversion` — Gösterim dönüşümü (display-lens) yaklaşımıyla kullanıcı saat dilimi ayarı ekler (`staging`, `+393/-136, 44f`) — *(doğrulandı: `timezoneName` ve `set.timezone.tsx` display-lens saat dilimi sistemi zaten `main` üzerinde mevcut)*
- [x] **[PR #1826](https://github.com/gitroomhq/postiz-app/pull/1826)** — `feat: per-channel schedule time override in group posts` — Grup gönderilerinde kanal bazlı farklı zamanlama saati belirlemeyi sağlar (`staging`, `+176/-8, 22f`) — *(uygulandı: çoklu kanallı yeni ve mevcut gönderilerde kanal bazlı özel saat seçimi + sıfırlama)*
- [x] **[PR #1842](https://github.com/gitroomhq/postiz-app/pull/1842)** — `feat: mark recurrence projections as projected` — Takvimdeki tekrar eden gönderi projeksiyonlarını görsel olarak işaretler (`staging`, `+50/-15, 19f`) — *(uygulandı: `projected` alanı + minify `pj` + `CalendarItem` tekrar rozeti)*
- [ ] **[PR #1501](https://github.com/gitroomhq/postiz-app/pull/1501)** — `feat: End Recurring posts` — Tekrarlayan gönderiler için bitiş tarihi/koşulu belirleme özelliği ekler (`staging`, `+465/-31, 28f`)
- [x] **[PR #1574](https://github.com/gitroomhq/postiz-app/pull/1574)** — `feat: adds custom  post repeat option` — Gönderiler için özel tekrarlama aralığı seçeneği ekler (`staging`, `+126/-9, 1f`) — *(uygulandı: `repeat.component.tsx` özel tekrar aralığı — gün/hafta/ay)*
- [x] **[PR #1642](https://github.com/gitroomhq/postiz-app/pull/1642)** — `feat: show "invitation expired" message for late team-invite acceptances` — Süresi dolmuş (1 saat+) takım davetlerinde sessiz başarısızlık yerine "davet süresi doldu" mesajı gösterir (`staging`, `+133/-8, 6f`)
- [x] **[PR #1448](https://github.com/gitroomhq/postiz-app/pull/1448)** — `Feature: Fuzzy search for channels` — Kanal seçicide bulanık arama (fuzzy search) desteği ekler (`staging`, `+187/-110, 4f`) — *(uygulandı: `add.provider.component.tsx` bağımlılıksız fuzzy kanal arama, Aktif/Yakında ayrımı korundu)*
- [ ] **[PR #1435](https://github.com/gitroomhq/postiz-app/pull/1435)** — `Auto scroll posts to view` — Gönderileri görünür alana otomatik kaydırır (`staging`, `+16/-1, 1f`)
- [x] **[PR #1675](https://github.com/gitroomhq/postiz-app/pull/1675)** — `fix: handle missing integrations in launch editor` — Launch editöründe eksik/silinmiş entegrasyon durumlarını yönetir (`staging / DRAFT`, `+91/-49, 4f`, Not: Taslak PR, kodunu inceleyerek uygula) — *(uygulandı: kayıtsız sağlayıcı atlama + `calendar.tsx`/`launches.component.tsx`/`store.ts` null korumaları)*
- [x] **[PR #2062](https://github.com/gitroomhq/postiz-app/pull/2062)** — `feat(frontend): show that paid-only AI video generators are unavailable during the trial` — Deneme sürecinde yalnızca ücretli planlara açık AI video üreticilerinin kullanılamadığını arayüzde gösterir (`staging`, `+67/-3, 18f`) — *(kapsam dışı: Postla'da AI video üretimi kullanıcı kararıyla kapalı)*
- [ ] **[PR #2214](https://github.com/gitroomhq/postiz-app/pull/2214)** — `feat: implement privacy export functionality` — Kullanıcı/organizasyon verileri için gizlilik dışa aktarma (GDPR/privacy export) işlevi ekler (`main`, `+1343/-1, 7f`)
- [x] **[PR #1721](https://github.com/gitroomhq/postiz-app/pull/1721)** — `fix(admin): don't hit Stripe for admin-granted subscriptions` — Admin tarafından verilen aboneliklerde Stripe çağrısı yapılmasını önler (`staging`, `+62/-8, 4f`)
- [x] **[PR #1723](https://github.com/gitroomhq/postiz-app/pull/1723)** — `feat(admin): allow removing an admin-granted subscription` — Admin panelinden manuel verilen abonelikleri kaldırabilmeyi sağlar (`staging`, `+117/-16, 7f`)
- [x] **[PR #1744](https://github.com/gitroomhq/postiz-app/pull/1744)** — `feat: admin can activate an impersonated local user` — Admin'in impersonate ettiği yerel bir kullanıcıyı aktive edebilmesini sağlar (`main`, `+55/-2, 2f`)

### 1.8 Yeni Yayınlama Kanalları / Sağlayıcılar (3)

- [ ] **[PR #1628](https://github.com/gitroomhq/postiz-app/pull/1628)** — `feat: add Pixelfed support via shared Fediverse provider` — Ortak Fediverse sağlayıcısı üzerinden Pixelfed entegrasyonu ekler (`staging`, `+1046/-307, 29f`, Çözdüğü issue: [#510](https://github.com/gitroomhq/postiz-app/issues/510))
- [ ] **[PR #1663](https://github.com/gitroomhq/postiz-app/pull/1663)** — `feat: add Ghost publishing provider` — Ghost CMS yayınlama sağlayıcısı ekler (`staging`, `+468/-33, 8f`, Çözdüğü issue: [#2548](https://github.com/gitroomhq/postiz-app/issues/2548))
- [ ] **[PR #1798](https://github.com/gitroomhq/postiz-app/pull/1798)** — `Integration of Peertube Provider` — PeerTube video yayınlama sağlayıcısı ekler (`staging`, `+775/-0, 9f`)

### 1.9 Bağımlılık & Güvenlik Güncellemeleri (3)

- [ ] **[PR #1386](https://github.com/gitroomhq/postiz-app/pull/1386)** — `[Snyk] Security upgrade nodemailer from 7.0.13 to 8.0.5` — Güvenlik için `nodemailer` paketini 8.0.5 sürümüne yükseltir (`main`, `+1/-1, 1f`)
- [ ] **[PR #1385](https://github.com/gitroomhq/postiz-app/pull/1385)** — `[Snyk] Security upgrade @nestjs/core from 10.4.22 to 11.1.18` — Güvenlik için `@nestjs/core` paketini 11.1.18 sürümüne yükseltir (`main`, `+1/-1, 1f`, Not: NestJS major sürüm geçişi uyumluluğunu test et)
- [ ] **[PR #1536](https://github.com/gitroomhq/postiz-app/pull/1536)** — `build(deps): bump the npm_and_yarn group across 1 directory with 10 updates` — Dependabot güvenlik/bağımlılık güncellemelerini uygular (`main`, `+1721/-829, 2f`)

---

## BÖLÜM 2: Açık Issue'lar (143 Adet — PR ile Çakışan 6 Issue Hariç)

> **Not:** Hazır bir PR tarafından çözülen `#510`, `#1124`, `#1570`, `#1964`, `#2222` ve `#2548` numaralı issue'lar çakışmayı önlemek amacıyla bu listeye dahil edilmemiştir (bkz. Bölüm 1 ve Bölüm 3).

### 2.1 Postla'da Zaten Çözülmüş / Kısmen Çözülmüş — Önce Doğrula (6)

- [x] **[#2525](https://github.com/gitroomhq/postiz-app/issues/2525)** — `X: support OAuth 2.0 sign-in (X disabled OAuth 1.0a for new apps and retires it on January 31, 2027)` — X için OAuth 2.0 desteği (`👍2, 💬8`, Postla'da commit `869efd21` ile OAuth 2.0 PKCE eklendi — tüm uç durumları doğrula) — *(doğrulandı: commit `869efd21` ile X OAuth 2.0 PKCE mevcut)*
- [x] **[#2543](https://github.com/gitroomhq/postiz-app/issues/2543)** — `X provider: new X apps (created after Dec 1, 2026) cannot use OAuth 1.0a — OAuth 2.0 support needed before Jan 1, 2027 retirement` — X yeni uygulamalar için OAuth 2.0 zorunluluğu (kopya: `#2525`, Postla'da OAuth 2.0 PKCE mevcut — doğrula) — *(doğrulandı: commit `869efd21` ile X OAuth 2.0 PKCE mevcut)*
- [x] **[#2005](https://github.com/gitroomhq/postiz-app/issues/2005)** — `LinkedIn posts fail with 426 NONEXISTENT_VERSION (20250101) – please update LinkedIn provider version` — Eski `20250101` LinkedIn API versiyonu 426 hatası (`type: bug, stale`, `💬1`, Fork tabanında `LINKEDIN_API_VERSION = '202611'` güncel — çalışma zamanını doğrula) — *(doğrulandı: `LINKEDIN_API_VERSION = '202611'` tüm LinkedIn uç noktalarında aktif)*
- [x] **[#2496](https://github.com/gitroomhq/postiz-app/issues/2496)** — `Personal LinkedIn profile can never connect with a self-serve LinkedIn app (organization scopes requested)` — Kişisel LinkedIn profilinin organizasyon scope'ları nedeniyle bağlanamaması (Postla'da `869efd21` ile scope fallback eklendi — self-serve senaryosunu doğrula) — *(doğrulandı: kişisel LinkedIn `getEffectiveScopes()` self-serve fallback aktif)*
- [x] **[#2400](https://github.com/gitroomhq/postiz-app/issues/2400)** — `LinkedIn Page cannot be connected on apps with the Community Management API (openid/profile scopes)` — Community Management API kullanan uygulamalarda LinkedIn Page bağlantısı (`type: bug`, `💬5`, Postla'da scope fallback eklendi — `linkedin-page` için doğrula) — *(LinkedIn Page `openid`/`profile`/`w_member_social` kaldırıldı ve `/v2/me` fallback eklendi)*
- [x] **[#1582](https://github.com/gitroomhq/postiz-app/issues/1582)** — `Personal LinkedIn OAuth fails for self-hosted instances (prompt=none + unauthorized scopes)` — Self-hosted kişisel LinkedIn OAuth `prompt=none` ve yetkisiz scope hatası (`type: bug`, `👍5, 💬16`, Postla'da scope fallback eklendi — `prompt=none` davranışını doğrula) — *(LinkedIn kişisel ve sayfa OAuth URL'lerinden `prompt=none` kaldırıldı)*

### 2.2 Güvenlik, Yetkilendirme, OAuth & Cookie Hataları (15)

- [x] **[#866](https://github.com/gitroomhq/postiz-app/issues/866)** — `User Level Role can invite an Admin` — `USER` rolündeki kullanıcının `ADMIN` davet edebilmesi yetki açığı (`type: bug, no-stale-bot`, `👍2, 💬17`)
- [x] **[#2220](https://github.com/gitroomhq/postiz-app/issues/2220)** — `[Security] Moltbook provider: API key leaks into error output via AxiosError.config.headers` — Moltbook hata çıktısında API anahtarının `AxiosError.config.headers` üzerinden sızması
- [ ] **[#2508](https://github.com/gitroomhq/postiz-app/issues/2508)** — `Encrypt integration credentials before they enter Temporal workflow history` — Entegrasyon kimlik bilgilerinin Temporal workflow geçmişine yazılmadan önce şifrelenmesi
- [x] **[#2503](https://github.com/gitroomhq/postiz-app/issues/2503)** — `Deleting media only hides it: the file stays in storage and publicly reachable` — Medya silindiğinde fiziksel dosyanın depolamada ve herkese açık URL'de kalmaya devam etmesi
- [x] **[#2135](https://github.com/gitroomhq/postiz-app/issues/2135)** — `Login loop: custom fetch reads the first cookie containing "auth=" (e.g. _pin_unauth) instead of the auth cookie` — Özel fetch'in `auth` çerezi yerine içinde `"auth="` geçen ilk çerezi (`_pin_unauth` vb.) okuması nedeniyle giriş döngüsü (`💬1`)
- [ ] **[#1143](https://github.com/gitroomhq/postiz-app/issues/1143)** — `Using domain name for cookies may be rejected by browsers, leaving users unable to get past login screen` — Çerezlerde domain adı kullanımının tarayıcılarca reddedilip giriş ekranında takılmaya yol açması (`type: bug`, `👍4, 💬12`)
- [ ] **[#1212](https://github.com/gitroomhq/postiz-app/issues/1212)** — `Cookies not saved  when accessing Postiz via Tailscale` — Tailscale üzerinden erişimde oturum çerezlerinin tarayıcıya kaydedilmemesi (`type: bug`, `💬9`)
- [x] **[#2009](https://github.com/gitroomhq/postiz-app/issues/2009)** — `Generic OAuth: authorize request has no 'state' — login fails with fosite-based IdPs (Pocket ID, Authelia); re-tracking #924/#1797` — Generic OAuth yetkilendirme isteğinde `state` parametresi eksikliği (`stale`, `👍1, 💬2`) — *(uygulandı: `oauth.provider.ts` 32 karakterlik `randomBytes(16).toString('hex')` `state`)*
- [x] **[#2199](https://github.com/gitroomhq/postiz-app/issues/2199)** — `Invite link registration is broken: always creates a new org for the invited user, invite context silently dropped (15-min cookie vs 2-day JWT)` — Davet linkiyle kayıtta davet bağlamının düşüp kullanıcıya hep yeni boş organizasyon açılması (`💬2`)
- [x] **[#2384](https://github.com/gitroomhq/postiz-app/issues/2384)** — `"Reconnect channel" always fails for Instagram/Facebook/LinkedIn (and 4 more): authenticate() adds ?refresh= to redirect_uri` — "Reconnect channel" akışında `redirect_uri`'ye `?refresh=` eklenmesi yüzünden OAuth callback'inin kırılması (`type: bug`)
- [x] **[#2486](https://github.com/gitroomhq/postiz-app/issues/2486)** — `Failed OAuth token exchange is reported as "Not enough scopes" with nothing logged (masks invalid_client and other provider errors)` — OAuth token değişimi hatalarının loglanmadan "Not enough scopes" olarak maskelenmesi
- [x] **[#2238](https://github.com/gitroomhq/postiz-app/issues/2238)** — `Add channel redirects to the provider with an empty or undefined client ID when its credentials are unset (all OAuth providers)` — Sağlayıcı env anahtarları tanımlı değilken boş/`undefined` client ID ile yönlendirme yapılması
- [x] **[#2510](https://github.com/gitroomhq/postiz-app/issues/2510)** — `Users should be able to disable unsafe URL protection (DISABLE_SSRF_PROTECTION=true is not enough)` — Güvenli olmayan URL/SSRF korumasını devre dışı bırakma ayarının tüm yollarda tam çalışmaması — *(uygulandı: `webhook.url.validator.ts` `DISABLE_SSRF_PROTECTION=true` desteği eklendi; varsayılan katı koruma sürer)*
- [ ] **[#2511](https://github.com/gitroomhq/postiz-app/issues/2511)** — `The app should not try to connect to its own public IP before allowing publishing` — Yayınlamadan önce uygulamanın kendi public IP'sine bağlanmaya çalışıp başarısız olması (`💬1`)
- [ ] **[#2456](https://github.com/gitroomhq/postiz-app/issues/2456)** — `Docker image: nginx 1.22.1 from Debian bookworm has 2026 CVEs without a fix — consider a trixie base` — Docker imajındaki Debian bookworm `nginx 1.22.1` CVE güvenlik açıkları (trixie tabanına geçiş önerisi)

### 2.3 Altyapı, Docker, Temporal & Backend Kararlılık Hataları (11)

- [x] **[#2035](https://github.com/gitroomhq/postiz-app/issues/2035)** — `Orchestrator's Temporal worker never retries a failed initial connection — silently stops polling forever, no crash, no log after the first attempt` — Orchestrator'ın ilk Temporal bağlantısı başarısız olursa yeniden denemeyip sessizce durması (`💬6`)
- [x] **[#1748](https://github.com/gitroomhq/postiz-app/issues/1748)** — `Orchestrator never retries the Temporal worker connection, leaving posts stuck in QUEUE with a healthy-looking process` — Temporal worker bağlantısının yeniden denenmemesi nedeniyle gönderilerin `QUEUE` durumunda asılı kalması (`👍1, 💬2`, kopya: `#2035`)
- [x] **[#2026](https://github.com/gitroomhq/postiz-app/issues/2026)** — `Backend hangs on cold boot without binding its port when Temporal isn't ready yet (docker-compose)` — Soğuk başlatmada Temporal henüz hazır değilken backend'in port dinlemeden kilitlenmesi (`💬1`)
- [x] **[#2227](https://github.com/gitroomhq/postiz-app/issues/2227)** — `Backend never listens if the Mastra storage init fails: startMcp() is awaited before app.listen() with no try/catch` — `startMcp()` try/catch olmadan `app.listen()` öncesi beklendiği için Mastra init hatasında backend'in açılmaması
- [ ] **[#2057](https://github.com/gitroomhq/postiz-app/issues/2057)** — `Backend silently fails to start after restart: orphaned Node processes keep port 3000 (EADDRINUSE)` — Yeniden başlatmada yetim Node süreçlerinin 3000 portunu tutması nedeniyle backend'in sessizce açılmaması (`type: bug`)
- [x] **[#2081](https://github.com/gitroomhq/postiz-app/issues/2081)** — `Docker entrypoint runs pnpm dlx prisma@6.5.0 db push at runtime — downloads Prisma from registry.npmjs.org on every container start` — Docker entrypoint'in her konteyner başlangıcında internetten `prisma` indirmesi
- [x] **[#1476](https://github.com/gitroomhq/postiz-app/issues/1476)** — `Workspace invite emails silently dropped — sendMail() never invoked despite working nodemailer configuration` — Çalışan nodemailer yapılandırmasına rağmen çalışma alanı davet e-postalarının gönderilmemesi (`type: bug`, `💬3`)
- [x] **[#2275](https://github.com/gitroomhq/postiz-app/issues/2275)** — `Draft API posts can enter publishing workflow without an auditable state transition` — API üzerinden oluşturulan taslak gönderilerin denetlenebilir bir durum geçişi olmadan yayın akışına girebilmesi — *(uygulandı: `posts.service.ts` taslakta `startWorkflow` atlama + `[PostStateTransition]` denetim logu ve status doğrulama)*
- [x] **[#2479](https://github.com/gitroomhq/postiz-app/issues/2479)** — `User.lastOnline is never updated after user creation` — `User.lastOnline` alanının kullanıcı oluşturulduktan sonra hiç güncellenmemesi (`💬2`)
- [x] **[#2504](https://github.com/gitroomhq/postiz-app/issues/2504)** — `Channel profile pictures are re-saved as a new file on every refresh and never cleaned up` — Kanal profil resimlerinin her yenilemede yeni dosya olarak kaydedilip eski dosyaların temizlenmemesi
- [x] **[#2157](https://github.com/gitroomhq/postiz-app/issues/2157)** — `stripe.js is loaded and makes fingerprinting requests when Stripe is disabled` — Stripe devre dışıyken bile `stripe.js` script'inin yüklenip parmak izi istekleri atması (`type: bug`)

### 2.4 Sosyal Medya Sağlayıcı Hataları (29)

#### Instagram & Facebook (8)

- [ ] **[#2350](https://github.com/gitroomhq/postiz-app/issues/2350)** — `Instagram (Standalone and Facebook Business) can't connect with newly created Meta apps (Meta now forces "Unified login")` — Yeni Meta uygulamalarında zorunlu "Unified login" nedeniyle Instagram bağlantısının kurulamaması (`👍8, 💬2`)
- [x] **[#2299](https://github.com/gitroomhq/postiz-app/issues/2299)** — `Facebook/Instagram: Page-token channels flagged "refresh needed" after 59 days; Instagram status polling uses the expiring user token` — Sayfa token'lı kanalların 59 gün sonra gereksiz yere yenileme uyarısı vermesi ve Instagram durum sorgusunun kullanıcı token'ı kullanması — *(uygulandı: FB/IG `authenticate()` 59 günlük `expiresIn` kaldırıldı; IG `checkPostStatus`/`finalizePost`/`comment` Page token kullanır)*
- [x] **[#2477](https://github.com/gitroomhq/postiz-app/issues/2477)** — `Reconnecting an existing Instagram Standalone channel via Facebook Business keeps provider instagram-standalone but stores Facebook tokens (error 190)` — Sağlayıcı uyumsuzluğu nedeniyle error 190 oluşması — *(doğrulandı: `integration.repository.ts:285-291` `providerIdentifier` eşleştirmesiyle çapraz sağlayıcı token ezmesi zaten engelli)*
- [x] **[#2251](https://github.com/gitroomhq/postiz-app/issues/2251)** — `Facebook Page connection fails: pages_read_user_content scope rejected by Meta` — Meta'nın `pages_read_user_content` scope'unu reddetmesi yüzünden Facebook Sayfası bağlantısının başarısız olması — *(doğrulandı: kodda pages_read_user_content yok; eski read_insights PR #1438 ile kaldırıldı)*
- [ ] **[#2219](https://github.com/gitroomhq/postiz-app/issues/2219)** — `Could not add provider authentication failed for instagram (business)` — Instagram Business kanalı eklerken yaşanan kimlik doğrulama hatası (`type: bug`, `💬1`)
- [x] **[#2000](https://github.com/gitroomhq/postiz-app/issues/2000)** — `Instagram: "Timeout downloading media" (Meta 2207003) doesn't say which media failed, or that Meta is the one fetching` — Meta 2207003 hatasında hangi medyanın indirilemediğinin açıkça belirtilmemesi (`💬1`) — *(uygulandı: Meta 2207003 mesajı netleştirildi ve `postPending` içinde başarısız medya sırası/dosya adı eklendi)*
- [ ] **[#2505](https://github.com/gitroomhq/postiz-app/issues/2505)** — `Facebook: video cover/thumbnail set in Postiz is ignored (works for Instagram & YouTube)` — Facebook video paylaşımlarında ayarlanan kapak/küçük resmin yok sayılması
- [ ] **[#918](https://github.com/gitroomhq/postiz-app/issues/918)** — `Cannot add channels - "Could not add provider" error when trying to add Instagram or other providers` — Kanal eklerken genel "Could not add provider" hatası ve tanı eksikliği (`👍5, 💬56`)

#### LinkedIn (2)

- [x] **[#2472](https://github.com/gitroomhq/postiz-app/issues/2472)** — `LinkedIn Page lookup returns HTTP 400 after OAuth on self-hosted Postiz` — Self-hosted kurulumlarda LinkedIn OAuth sonrası sayfa sorgusunun HTTP 400 dönmesi — *(uygulandı: `linkedin.page.provider.ts` v2 hata loglama + `/rest/organizationAcls` ve `/rest/organizations/{id}` fallback)*
- [x] **[#2338](https://github.com/gitroomhq/postiz-app/issues/2338)** — `LinkedIn provider: fixText() escapes underscores and breaks URLs with query strings (utm_source, utm_campaign)` — `fixText()` fonksiyonunun URL'lerdeki alt çizgileri (`_`) escape ederek UTM parametrelerini bozması (`👍1, 💬1`)

#### X / Twitter (3)

- [x] **[#2018](https://github.com/gitroomhq/postiz-app/issues/2018)** — `X provider uploads GIF bytes labelled with the original file's mime type` — X sağlayıcısının GIF baytlarını dönüştürse bile orijinal dosyanın MIME tipiyle yüklemesi (`💬1`)
- [x] **[#2375](https://github.com/gitroomhq/postiz-app/issues/2375)** — `X integration published one post four times in 17 seconds` — X entegrasyonunun tek bir gönderiyi 17 saniyede 4 kez mükerrer yayınlaması — *(doğrulandı: `x.provider.ts` `attempting`/`confirmed` arm→confirm→publish handshake + Faz A `getPostReleaseId` koruması mevcut)*
- [x] **[#2231](https://github.com/gitroomhq/postiz-app/issues/2231)** — `X returns 402 "credits depleted", UI says "Added successfully" and then "Unknown Error"` — X API 402 kredi tükendi hatasında arayüzün önce başarılı sonra belirsiz hata göstermesi (`type: bug`) — *(uygulandı: `x.provider.ts` HTTP 402 / `CreditsDepleted` net `bad-body` hatası)*

#### TikTok (4)

- [x] **[#2383](https://github.com/gitroomhq/postiz-app/issues/2383)** — `TikTok: connection fails because video.list can no longer be added to new TikTok apps (NotEnoughScopes)` — Yeni TikTok uygulamalarında `video.list` scope'u bulunmadığı için bağlantının reddedilmesi (`💬2`)
- [x] **[#2369](https://github.com/gitroomhq/postiz-app/issues/2369)** — `TikTok: a failed FILE_UPLOAD is reported as pending, the post sits in QUEUE for ~30 min and then errors with a misleading message` — Başarısız `FILE_UPLOAD` durumunun pending sanılıp 30 dk beklemesi
- [ ] **[#1563](https://github.com/gitroomhq/postiz-app/issues/1563)** — `TikTok Direct Post audit rejection: UI does not comply with TikTok Content Sharing UX Guidelines` — TikTok Direct Post onayının Content Sharing UX kuralları nedeniyle reddedilmesi (`💬14`)
- [ ] **[#2297](https://github.com/gitroomhq/postiz-app/issues/2297)** — `Self-hosted TikTok: TikTok rejects apps for internal/own-account use — please document it and flag the provider` — Self-hosted TikTok uygulama onay kısıtlarının belgelenmesi ve arayüzde uyarılması (`👍2, 💬1`)

#### YouTube (2)

- [x] **[#2233](https://github.com/gitroomhq/postiz-app/issues/2233)** — `YouTube: reconnecting an existing channel via "Add Channel" drops its refresh credentials, channel silently breaks after 1h` — Mevcut YouTube kanalını yeniden eklemenin refresh token'ı silip 1 saat sonra kanalı bozması — *(doğrulandı: integration.repository.ts zaten refreshToken/tokenExpiration taşıyor)*
- [x] **[#2168](https://github.com/gitroomhq/postiz-app/issues/2168)** — `YouTube provider requests unused youtubepartner scope, blocks clean OAuth verification` — Kullanılmayan `youtubepartner` scope'unun istenmesinin Google OAuth doğrulamasını engellemesi (`💬2`)

#### Diğer Sağlayıcılar: Slack, Twitch, Discord, GMB, Pinterest, Mastodon, WordPress, Short.io & Ortak Alt Metin (10)

- [x] **[#2019](https://github.com/gitroomhq/postiz-app/issues/2019)** — `[Bug] Slack integration persists posts to Postiz queue but never delivers to Slack workspace (missing bot chat:write scope)` — Slack bot `chat:write` scope eksikliği nedeniyle iletilerin Slack'e düşmemesi (`stale`, `💬1`) — *(doğrulandı: slack.provider.ts zaten chat:write içeriyor; Postiz Cloud app manifest kaynaklı)*
- [x] **[#2491](https://github.com/gitroomhq/postiz-app/issues/2491)** — `Twitch: announcements are always reported as posted, even when Twitch rejects them` — Twitch duyuruları reddedilse bile başarılı olarak raporlanması (`💬1`)
- [x] **[#2017](https://github.com/gitroomhq/postiz-app/issues/2017)** — `Discord provider reports status: 'success' without checking the HTTP response` — Discord sağlayıcısının HTTP yanıt durumunu kontrol etmeden başarılı dönmesi (`💬1`) — *(doğrulandı: discord.provider.ts artık axios ile non-2xx hata fırlatıyor)*
- [x] **[#2432](https://github.com/gitroomhq/postiz-app/issues/2432)** — `Google My Business: OFFER posts fail because the required event title and dates are never sent` — GMB `OFFER` gönderilerinde zorunlu etkinlik başlığı ve tarihlerin gönderilmemesi (`💬1`)
- [x] **[#2448](https://github.com/gitroomhq/postiz-app/issues/2448)** — `Pinterest: /v5/pins timeout (code 21) fails the post as non-retryable and shows only "Unknown Error"` — Pinterest zaman aşımı (code 21) hatasının yeniden denenemez sayılması ve "Unknown Error" göstermesi (`type: bug`)
- [x] **[#2273](https://github.com/gitroomhq/postiz-app/issues/2273)** — `Mastodon HTTP 503 is treated as non-retryable, with no useful error displayed in Postiz` — Mastodon HTTP 503 hatasının geçici/yeniden denenebilir olarak ele alınmaması
- [ ] **[#1054](https://github.com/gitroomhq/postiz-app/issues/1054)** — `When trying to add a Mastodon channel, instance is not asked. Account on mastodon.social seems mandatory for the moment.` — Mastodon kanalı eklerken özel sunucu (instance) adresi sorulmaması (`type: bug`, `👍1, 💬11`)
- [x] **[#2224](https://github.com/gitroomhq/postiz-app/issues/2224)** — `WordPress provider: composer attachments are silently dropped — map them to body images or warn the user` — WordPress gönderilerinde eklenen görsellerin sessizce düşürülmesi — *(uygulandı: `wordpress.provider.ts` composer görsel eklerini `/wp/v2/media` yükleyip içerik sonuna ekler)*
- [x] **[#1732](https://github.com/gitroomhq/postiz-app/issues/1732)** — `Short.io integration broken` — Short.io link kısaltma entegrasyonunun çalışmaması (`type: bug`, `💬3`) — *(uygulandı: `short.io.ts` `PR #1731` düzeltmesi — `Bearer` kaldırıldı, `SHORT_IO_DOMAIN`, `originalURL` ve `link.id`)*
- [x] **[#2387](https://github.com/gitroomhq/postiz-app/issues/2387)** — `Image alt text is saved but never sent by the LinkedIn, X, Facebook, Threads, Pinterest, Discord, Lemmy, Nostr and WordPress providers` — Kaydedilen görsel alt metinlerinin (alt text) 9 sağlayıcıya hiç gönderilmemesi (`type: bug`) — *(uygulandı: LinkedIn, X, Facebook, Threads, Discord, Lemmy, Nostr ve WordPress alt text gönderimi; Pinterest zaten mevcuttu)*

### 2.5 Public API, MCP, Agent & Webhook Hataları (10)

- [x] **[#1998](https://github.com/gitroomhq/postiz-app/issues/1998)** — `Public API: DELETE /posts/{id} returns 500 for any id that does not resolve (unguarded posts[0] in getPost)` — Bulunamayan veya silinmiş ID'lerde `posts[0]` kontrolü olmadığı için 404 yerine 500 dönmesi (`💬1`)
- [x] **[#2103](https://github.com/gitroomhq/postiz-app/issues/2103)** — `Public API ignores posts[].group — a multi-channel post created via the API becomes N separate groups` — API ile çoklu kanala oluşturulan gönderide `posts[].group` alanının yok sayılıp N ayrı grup oluşturulması
- [x] **[#2187](https://github.com/gitroomhq/postiz-app/issues/2187)** — `Public API / MCP report 0 video credits while the web app shows credits (subscription.createdAt not loaded for API key & OAuth orgs)` — API/MCP'de video kredilerinin 0 görünmesi
- [x] **[#2223](https://github.com/gitroomhq/postiz-app/issues/2223)** — `Your Postiz instance is missing tools this connection needs (mediaListTool)` — MCP bağlantısında `mediaListTool` eksikliği hatası (`type: bug`, `👍1`) — *(doğrulandı: `media.list.tool.ts` zaten mevcut ve `tool.list.ts` + MCP üzerinden sunulu)*
- [x] **[#2334](https://github.com/gitroomhq/postiz-app/issues/2334)** — `MCP upload widget calls uploadWidgetTicketTool by its bare name and fails behind gateways that prefix tool names` — Araç adlarına önek ekleyen MCP gateway'leri arkasında upload widget çağrısının başarısız olması (`💬2`) — *(uygulandı: `upload.widget.ts` gateway önek algılama + `tools/list` fallback)*
- [x] **[#2377](https://github.com/gitroomhq/postiz-app/issues/2377)** — `MCP: integrationSchedulePostTool rejects self-hosted upload URLs ("URL must contain the domain: uploads.postiz.com") despite RESTRICT_UPLOAD_DOMAINS` — MCP zamanlama aracının self-hosted yükleme URL'lerini reddetmesi — *(doğrulandı: self-hosted kodda uploads.postiz.com yok, RESTRICT_UPLOAD_DOMAINS dinamik)*
- [x] **[#2278](https://github.com/gitroomhq/postiz-app/issues/2278)** — `MCP self-hosted relay validates attachments against Postiz Cloud's RESTRICT_UPLOAD_DOMAINS, so posts with media always fail` — Self-hosted MCP relay'in Cloud alan adına göre medya doğrulaması yapması (`👍1`, kopya: `#2377`) — *(doğrulandı: self-hosted kodda uploads.postiz.com yok, RESTRICT_UPLOAD_DOMAINS dinamik)*
- [x] **[#2426](https://github.com/gitroomhq/postiz-app/issues/2426)** — `MCP OAuth discovery drops the /api path of NEXT_PUBLIC_BACKEND_URL (resource_metadata, issuer, resource)` — MCP OAuth discovery yanıtlarında `/api` alt yolunun düşmesi (`💬2`)
- [x] **[#2449](https://github.com/gitroomhq/postiz-app/issues/2449)** — `Webhooks: Discord-style URLs fail silently, the Test button always reports success, and there is no webhook for failed posts` — Webhook test butonunun hep başarılı dönmesi, Discord URL hatası ve başarısız gönderi webhook eksikliği (`type: bug`, `💬1`)
- [x] **[#2169](https://github.com/gitroomhq/postiz-app/issues/2169)** — `Agent doesnt load old convo` — AI Agent arayüzünün eski sohbet geçmişini yüklememesi (`type: bug`) — *(doğrulandı: `agent.chat.tsx` `LoadMessages` eski sohbetlerin CopilotKit tarafından ezilmesini zaten önlüyor)*

### 2.6 Frontend, UI/UX, Takvim, Ödeme & i18n Hataları (5)

- [x] **[#2532](https://github.com/gitroomhq/postiz-app/issues/2532)** — `A duplicated post does not inherit the original post scheduled time.` — Kopyalanan (duplicate) gönderinin orijinal gönderinin zamanlanmış saatini miras almaması (`type: bug`)
- [x] **[#2181](https://github.com/gitroomhq/postiz-app/issues/2181)** — `Mention suggestion dropdown text is unreadable in dark theme` — Koyu temada bahsetme (@mention) öneri açılır listesi metinlerinin okunamaması (`💬1`)
- [x] **[#1700](https://github.com/gitroomhq/postiz-app/issues/1700)** — `Organization selector dropdown is covered by the sticky calendar header on /launches` — `/launches` sayfasında organizasyon seçici menüsünün yapışkan takvim başlığının altında kalması (`💬1`)
- [x] **[#2516](https://github.com/gitroomhq/postiz-app/issues/2516)** — `[i18n] Bangla locale drops interpolation placeholders in several strings` — Bengalce (`bn`) çeviri dosyasında interpolasyon yer tutucularının eksik bırakılması (`💬2`) — *(uygulandı: `bn/translation.json` `{{number}}`, `{{title}}`, `{{name}}` yer tutucuları düzeltildi)*
- [ ] **[#2245](https://github.com/gitroomhq/postiz-app/issues/2245)** — `Trial signups fail for India-issued cards: checkValidCard places an off-session $1 hold with no RBI e-mandate (follow-up to #1542)` — Hindistan kartlarında RBI e-mandate olmadan \$1 doğrulama provizyonu nedeniyle deneme kaydının başarısız olması (`type: bug`)

### 2.7 Özellik Talepleri — AI, API, MCP, Webhook, Medya, UX & Kurumsal (27)

- [x] **[#1074](https://github.com/gitroomhq/postiz-app/issues/1074)** — `Support ENV Variables for Custom OpenAI Base URL & Model` — Özel OpenAI uyumlu Base URL ve model için env değişkeni desteği (`type: feature-request`, `👍25, 💬23`) — *(uygulandı: `OPENAI_BASE_URL`, `OPENAI_MODEL`, `OPENAI_IMAGE_MODEL` desteği + BYOK AI sağlayıcı sistemi)*
- [x] **[#2230](https://github.com/gitroomhq/postiz-app/issues/2230)** — `Configurable model provider for AI features (e.g. Anthropic) instead of hard-coded OpenAI models` — Sabit OpenAI yerine Anthropic vb. yapılandırılabilir AI model sağlayıcısı desteği — *(uygulandı: BYOK AI sağlayıcıları [OpenRouter, Gemini, NVIDIA NIM, Groq, OpenAI, Ollama] + OpenAI-uyumlu `OPENAI_BASE_URL`/`OPENAI_MODEL`)*
- [ ] **[#2197](https://github.com/gitroomhq/postiz-app/issues/2197)** — `Feature: use a ChatGPT subscription for Postiz AI features (Sign in with ChatGPT plan usage)` — ChatGPT aboneliği ile giriş yaparak AI özelliklerini kullanabilme
- [ ] **[#2450](https://github.com/gitroomhq/postiz-app/issues/2450)** — `Agents: opt-in public-source lookup before saving a draft` — Agent taslak kaydetmeden önce isteğe bağlı açık kaynak doğrulaması yapabilmesi
- [ ] **[#2512](https://github.com/gitroomhq/postiz-app/issues/2512)** — `Public API: read a full thread, edit in place, reschedule, and merge settings without re-creating the post` — Public API ile thread okuma, yerinde düzenleme, yeniden zamanlama ve ayar birleştirme (`type: feature-request`)
- [ ] **[#2527](https://github.com/gitroomhq/postiz-app/issues/2527)** — `The MCP should have an option to allow the agent to upload files directly` — MCP üzerinden ajanın doğrudan dosya yükleyebilmesi için seçenek eklenmesi
- [ ] **[#2363](https://github.com/gitroomhq/postiz-app/issues/2363)** — `Agent/MCP: update a draft in place and read/resolve preview review comments` — Agent/MCP üzerinden taslağı yerinde güncelleme ve önizleme yorumlarını okuyup çözümleme
- [x] **[#2373](https://github.com/gitroomhq/postiz-app/issues/2373)** — `Public API: expose refreshNeeded, inBetweenSteps and tokenExpiration in GET /public/v1/integrations` — `GET /public/v1/integrations` yanıtında token yenileme ve ara adım durumlarını döndürme (`💬1`) — *(uygulandı: `refreshNeeded`, `inBetweenSteps` ve ISO `tokenExpiration` Public API yanıtına eklendi)*
- [ ] **[#1587](https://github.com/gitroomhq/postiz-app/issues/1587)** — `Granular API Key permissions + support for multiple API keys with different scopes/accounts` — İnce taneli (granular) izinlere ve kanal kapsamlarına sahip çoklu API anahtarı desteği (`type: feature-request`, `💬1`)
- [ ] **[#1191](https://github.com/gitroomhq/postiz-app/issues/1191)** — `Send webhooks on post lifecycle events (create, update, delete, publish, fail)` — Gönderi yaşam döngüsü olaylarında (oluşturma, güncelleme, silme, yayınlama, hata) webhook gönderimi (`type: feature-request`, `👍7, 💬5`)
- [ ] **[#2374](https://github.com/gitroomhq/postiz-app/issues/2374)** — `Webhooks: optional per-webhook secret with HMAC-SHA256 signature and timestamp headers` — Webhook başına opsiyonel HMAC-SHA256 imza ve zaman damgası başlığı doğrulaması (`💬1`)
- [x] **[#2522](https://github.com/gitroomhq/postiz-app/issues/2522)** — `Update the calendar when posts change elsewhere` — Gönderiler başka sekme/API/MCP üzerinden değiştiğinde takvimin canlı güncellenmesi — *(uygulandı: takvim ve liste SWR sorgularında odak dönüşü yenilemesi + `focusThrottleInterval`)*
- [ ] **[#2521](https://github.com/gitroomhq/postiz-app/issues/2521)** — `Let me choose where the calendar opens` — Takvim açılış görünümü/başlangıç günü tercihi seçebilme — *(kısmi: `calendar-display` çerezi son açılan görünümü `day`/`week`/`month`/`list` saklar; hafta başlangıç günü tercihi açık)*
- [x] **[#2413](https://github.com/gitroomhq/postiz-app/issues/2413)** — `Do not show confirmation dialog on posts that have not been edited` — Düzenlenmemiş gönderi modalını kapatırken onay penceresi göstermeme (`type: feature-request`) — *(uygulandı: düzenlenmemiş yeni ve mevcut gönderilerde fail-safe anlık görüntü kontrolüyle doğrudan kapatma)*
- [ ] **[#2376](https://github.com/gitroomhq/postiz-app/issues/2376)** — `Campaigns and Events to group posts across channels` — Kanallar arası gönderileri gruplamak için Kampanyalar ve Etkinlikler özelliği (`type: feature-request`)
- [ ] **[#2502](https://github.com/gitroomhq/postiz-app/issues/2502)** — `Media library: show file details and embedded metadata, with an option to strip EXIF/GPS on upload` — Medya kütüphanesinde dosya/EXIF bilgisi gösterimi ve yüklemede EXIF/GPS temizleme seçeneği
- [ ] **[#1431](https://github.com/gitroomhq/postiz-app/issues/1431)** — `Upload over the 1gb limit` — 1 GB üzerindeki büyük video/medya dosyalarının yüklenebilmesi (`type: feature-request`, `👍3, 💬3`)
- [ ] **[#2069](https://github.com/gitroomhq/postiz-app/issues/2069)** — `Preview: inline annotations, replies, resolve, named anonymous commenting with reCAPTCHA, dashboard styling` — Paylaşımlı önizleme bağlantılarında satır içi not, yanıt ve çözümleme akışı
- [ ] **[#1944](https://github.com/gitroomhq/postiz-app/issues/1944)** — `Comments/Messages inbox, combined analytics, and a Post for Me provider (running in production on a fork)` — Yorum/Mesaj gelen kutusu, birleşik analitik ve Post for Me sağlayıcısı (`👍3, 💬1`)
- [ ] **[#737](https://github.com/gitroomhq/postiz-app/issues/737)** — `OIDC roles/scopes  mapping` — Kurumsal OIDC gruplarını/scope'larını uygulama rollerine eşleme (`type: feature-request, no-stale-bot`, `👍2, 💬8`)
- [ ] **[#2120](https://github.com/gitroomhq/postiz-app/issues/2120)** — `Support multiple provider app credentials per instance (bindable to a Customer)` — Tek kurulumda müşteri/organizasyon bazlı çoklu OAuth uygulama kimlik bilgisi desteği (`type: feature-request`)
- [ ] **[#2198](https://github.com/gitroomhq/postiz-app/issues/2198)** — `Feature request: warn when registering an organization whose name matches an existing org (self-host UX)` — Self-hosted kayıtta mevcut bir organizasyonla aynı isim girildiğinde uyarı gösterilmesi
- [ ] **[#2304](https://github.com/gitroomhq/postiz-app/issues/2304)** — `Add Thai (th) to the supported languages` — Desteklenen dillere Tayca (`th`) eklenmesi (`💬5`)
- [ ] **[#2316](https://github.com/gitroomhq/postiz-app/issues/2316)** — `Feature: Groundmail as an email provider, next to Resend` — Resend yanında Groundmail e-posta sağlayıcısı desteği (`💬1`)
- [ ] **[#2351](https://github.com/gitroomhq/postiz-app/issues/2351)** — `Native Cloudflare Workers Support` — Yerel Cloudflare Workers çalışma ortamı desteği (`type: feature-request`, `💬1`)
- [ ] **[#2252](https://github.com/gitroomhq/postiz-app/issues/2252)** — `Desktop Software` — Masaüstü (Desktop) uygulama paketi talebi (`type: feature-request`)
- [ ] **[#612](https://github.com/gitroomhq/postiz-app/issues/612)** — `Ability to Back-Feed YouTube Links Into Other Platforms` — YouTube linklerini otomatik olarak diğer sosyal platformlara geri besleme/paylaşma (`type: feature-request, no-stale-bot`, `💬3`)

### 2.8 Mevcut Kanallara Yeni Özellikler & Analitik (18)

- [x] **[#2487](https://github.com/gitroomhq/postiz-app/issues/2487)** — `YouTube Shorts: custom thumbnails are now supported if set after processing (API change of November 3, 2026)` — İşleme tamamlandıktan sonra YouTube Shorts için özel küçük resim (thumbnail) ayarlama — *(doğrulandı: `youtube.provider.ts` video işleme sonrası Shorts thumbnail yüklemesi zaten `main` üzerinde mevcut)*
- [x] **[#2370](https://github.com/gitroomhq/postiz-app/issues/2370)** — `YouTube: allow declaring altered or synthetic content (status.containsSyntheticMedia)` — YouTube gönderilerinde sentetik/AI içerik beyanı (`containsSyntheticMedia`) (`💬1`) — *(doğrulandı: `youtube.provider.ts:705` + `youtube_made_with_ai` ayarı zaten `main` üzerinde mevcut)*
- [x] **[#1770](https://github.com/gitroomhq/postiz-app/issues/1770)** — `The ability to post Instagram Reel` — Instagram Reel kapak görseli ve Reel paylaşım parametrelerinin tam desteği (`type: feature-request`, `👍3, 💬2`) — *(doğrulandı: `media_type=REELS`, kapak/`thumb_offset`, ses adı, trial reels ve `PR #1887` `share_to_feed` tam destekleniyor)*
- [ ] **[#2495](https://github.com/gitroomhq/postiz-app/issues/2495)** — `Instagram post analytics: add Reels watch time, skip rate and reposts` — Instagram gönderi analitiklerine Reels izlenme süresi, atlama oranı ve yeniden paylaşım metrikleri
- [ ] **[#2436](https://github.com/gitroomhq/postiz-app/issues/2436)** — `Facebook: let video posts carry Meta's AI label (is_ai_generated via /video_reels)` — Facebook video/reels gönderilerinde Meta AI etiketi (`is_ai_generated`) desteği — *(kısmi: metin/fotoğraf `made_with_ai` `v27.0` ile aktif; video için `/video_reels` göçü gerekir)*
- [ ] **[#2494](https://github.com/gitroomhq/postiz-app/issues/2494)** — `Support clarification: native partner mentions for Facebook video, Instagram, LinkedIn and YouTube` — Facebook video, Instagram, LinkedIn ve YouTube için yerel partner etiketleme/bahsetme desteği
- [x] **[#2213](https://github.com/gitroomhq/postiz-app/issues/2213)** — `Threads: support the topic_tag parameter (re-opening #1497, which was closed by the stale bot)` — Threads gönderileri için `topic_tag` etiketi desteği (`👍2, 💬2`) — *(uygulandı: `ThreadsDto.topic_tag` + UI alanı + kök konteynerde `#` temizlenerek gönderim)*
- [x] **[#2492](https://github.com/gitroomhq/postiz-app/issues/2492)** — `Bluesky: link preview card (app.bsky.embed.external) for text posts with a link` — Link içeren Bluesky metin gönderileri için otomatik link önizleme kartı (`app.bsky.embed.external`) — *(uygulandı: SSRF-korumalı OG/meta çekimi ve küçük resim blob yükleme ile otomatik link kartı)*
- [x] **[#2329](https://github.com/gitroomhq/postiz-app/issues/2329)** — `Telegram: spoilers and protected content (has_spoiler, tg-spoiler, protect_content)` — Telegram gönderilerinde spoiler ve korumalı içerik (`protect_content`) desteği — *(uygulandı: `TelegramDto` + `<tg-spoiler>` tag koruması + foto/video `has_spoiler` ve `protect_content`)*
- [x] **[#2328](https://github.com/gitroomhq/postiz-app/issues/2328)** — `Telegram: let the text go above the media (show_caption_above_media)` — Telegram gönderilerinde metni medyanın üstünde gösterme (`show_caption_above_media`) — *(uygulandı: `TelegramDto.show_caption_above_media` + UI ayarı + foto/video/grup gönderimi)*
- [ ] **[#2545](https://github.com/gitroomhq/postiz-app/issues/2545)** — `Support TikTok Shop product tags on scheduled videos` — Zamanlanmış TikTok videolarında TikTok Shop ürün etiketi desteği
- [ ] **[#2546](https://github.com/gitroomhq/postiz-app/issues/2546)** — `Allow workspace-owned OAuth credentials for TikTok on self-hosted Postiz` — Self-hosted kurulumda çalışma alanı bazlı TikTok OAuth kimlik bilgileri kullanabilme
- [ ] **[#2531](https://github.com/gitroomhq/postiz-app/issues/2531)** — `Historical TikTok analytics through periodic snapshots` — Periyodik anlık görüntülerle geçmiş TikTok analitik verilerini saklama (`type: feature-request`)
- [x] **[#2401](https://github.com/gitroomhq/postiz-app/issues/2401)** — `LinkedIn Page: allow separate app credentials (LINKEDIN_PAGE_CLIENT_ID/SECRET)` — LinkedIn Sayfaları için ayrı OAuth uygulama anahtarları tanımlayabilme (`💬1`) — *(uygulandı: `LINKEDIN_PAGE_CLIENT_ID`/`SECRET` opsiyonel desteği + `integration.manager.ts` yapılandırma kontrolü)*
- [ ] **[#1680](https://github.com/gitroomhq/postiz-app/issues/1680)** — `feat: Add LinkedIn personal profile post analytics via memberCreatorPostAnalytics API` — `memberCreatorPostAnalytics` API ile kişisel LinkedIn profil gönderi analitiği (`👍3, 💬2`)
- [ ] **[#1367](https://github.com/gitroomhq/postiz-app/issues/1367)** — `Analytics support for Telegram and Bluesky channels` — Telegram ve Bluesky kanalları için analitik desteği (`no-stale-bot`, `💬5`)
- [ ] **[#2106](https://github.com/gitroomhq/postiz-app/issues/2106)** — `Improve Nostr integration: identifier detection, Blossom media storage and multi-account auto-reposts` — Nostr kimlik algılama, Blossom medya depolama ve çoklu hesap otomatik repost iyileştirmesi
- [ ] **[#1486](https://github.com/gitroomhq/postiz-app/issues/1486)** — `Location tagging?` — Gönderilere konum etiketleme (location tagging) desteği (`👍3, 💬4`)

### 2.9 Yeni Kanal / Sağlayıcı Talepleri (6)

- [ ] **[#657](https://github.com/gitroomhq/postiz-app/issues/657)** — `Add support for Snapchat` — Snapchat entegrasyonu (`type: feature-request, no-stale-bot`, `👍5, 💬13`)
- [ ] **[#2547](https://github.com/gitroomhq/postiz-app/issues/2547)** — `Add a Substack draft handoff to Postiz` — Substack taslak aktarım (handoff) entegrasyonu
- [ ] **[#321](https://github.com/gitroomhq/postiz-app/issues/321)** — `WebHook as a provider` — Özel Webhook'u doğrudan yayınlama kanalı/sağlayıcısı olarak ekleyebilme (`type: feature-request, no-stale-bot`, `👍7, 💬8`)
- [x] **[#2539](https://github.com/gitroomhq/postiz-app/issues/2539)** — `Official Kling AI (Global) Video & Image Provider + Remote MCP Integration` — Kling AI video/görsel sağlayıcısı ve uzak MCP entegrasyonu — *(kapsam dışı: Postla'da AI video/görsel üretimi kullanıcı kararıyla kapalı)*
- [ ] **[#2282](https://github.com/gitroomhq/postiz-app/issues/2282)** — `Proposal: add Dailymotion (youtube alternative) as a provider` — Dailymotion video sağlayıcısı (`type: feature-request`)
- [ ] **[#2277](https://github.com/gitroomhq/postiz-app/issues/2277)** — `Feature: Add Einblik as a shortening link provider` — Einblik link kısaltma sağlayıcısı (`type: feature-request`, `💬5`)

### 2.10 Postiz Cloud'a Özel, Eski Sürüm, Genel Destek & Geçersiz Issue'lar (16)

> **Not:** Bu gruptaki maddeler çoğunlukla Postiz Cloud altyapısına özeldir, eski sürümlere aittir veya yetersiz bilgi içerir; Postla'yı etkileyip etkilemediğini hızlıca doğrulayıp kapatabilirsin.

- [x] **[#1854](https://github.com/gitroomhq/postiz-app/issues/1854)** — `Postiz Cloud TikTok Direct Post fails with reached_active_user_cap` — Postiz Cloud TikTok uygulamasının aktif kullanıcı kotasına takılması (`stale`, `💬2`) — *(Postla dışı: Postiz Cloud TikTok uygulaması kotası)*
- [x] **[#2011](https://github.com/gitroomhq/postiz-app/issues/2011)** — `Postiz Cloud: scheduled YouTube Shorts and long-form uploads fail with “couldn’t confirm it was published” and no release ID/URL` — Postiz Cloud zamanlanmış YouTube yükleme doğrulama hatası (`type: bug, stale`, `💬1`) — *(Postla dışı: Postiz Cloud ortam bildirimi)*
- [x] **[#2055](https://github.com/gitroomhq/postiz-app/issues/2055)** — `Postiz Cloud: TikTok analytics stuck on "Refresh Channel" after reconnect` — Postiz Cloud'da yeniden bağlanma sonrası TikTok analitik takılması (`💬1`) — *(Postla dışı: Postiz Cloud bildirim + `PR #2051` yeniden bağlanma düzeltildi)*
- [x] **[#2056](https://github.com/gitroomhq/postiz-app/issues/2056)** — `Postiz Cloud: YouTube 7-day analytics miss recent posts (stale platform rollup)` — Postiz Cloud YouTube 7 günlük analitiklerde son gönderilerin eksik kalması — *(Postla dışı: Postiz Cloud / YouTube platform gecikmesi)*
- [x] **[#2538](https://github.com/gitroomhq/postiz-app/issues/2538)** — `Verify chat.z.ai for MCP OAuth dynamic client registration` — Postiz Cloud MCP dinamik istemci kaydı için `chat.z.ai` doğrulama talebi (`type: feature-request`, `💬1`) — *(Postla dışı: Postiz Cloud DCR allowlist; Postla'da `DCR_VERIFIED_DOMAINS` env üzerinden yönetilir)*
- [x] **[#2475](https://github.com/gitroomhq/postiz-app/issues/2475)** — `Verify app.holyshift.ai for MCP OAuth dynamic client registration` — Postiz Cloud MCP dinamik istemci kaydı için `app.holyshift.ai` doğrulama talebi — *(Postla dışı: Postiz Cloud DCR allowlist; Postla'da `DCR_VERIFIED_DOMAINS` env üzerinden yönetilir)*
- [x] **[#1857](https://github.com/gitroomhq/postiz-app/issues/1857)** — `v2.22.1 has broken backend` — Eski `v2.22.1` sürümü backend açılış hatası (`type: bug`, `💬2`) — *(eski sürüm: Postla `b4b7d80f` üzerine kurulu ve güncel)*
- [x] **[#2089](https://github.com/gitroomhq/postiz-app/issues/2089)** — `v2.23.0 container omits LinkedIn Page personal-channel collision fix` — Eski `v2.23.0` imaj paketleme farkı — *(eski sürüm: LinkedIn Page kişisel kanal ayrımı güncel kodda mevcut)*
- [x] **[#1053](https://github.com/gitroomhq/postiz-app/issues/1053)** — `Issue sign in` — Genel giriş yapılamama destek bildirimi (`💬20`) — *(genel destek başlığı: spesifik kod hatası yok)*
- [x] **[#2196](https://github.com/gitroomhq/postiz-app/issues/2196)** — `Posts with images fail` — Yetersiz detay içeren görselli gönderi hatası (`type: bug`) — *(yetersiz detay: tekrarlanabilir teknik bağlam yok)*
- [x] **[#2268](https://github.com/gitroomhq/postiz-app/issues/2268)** — `X not connect` — Yetersiz detay içeren X bağlantı bildirimi — *(yetersiz detay: Postla'da X OAuth 2.0 PKCE + X error handling doğrulandı)*
- [x] **[#2300](https://github.com/gitroomhq/postiz-app/issues/2300)** — `MCP issue on latest release` — Yetersiz detay içeren MCP hatası (`type: bug`, `💬1`) — *(yetersiz detay: MCP 405 + widget prefix düzeltmeleri Paket 3'te uygulandı)*
- [x] **[#2362](https://github.com/gitroomhq/postiz-app/issues/2362)** — `AssertionError: The expression evaluated to a falsy value:` — Bağlamsız AssertionError kaydı (`type: bug`) — *(geçersiz/bağlamsız stack trace yok)*
- [x] **[#1222](https://github.com/gitroomhq/postiz-app/issues/1222)** — `502 Bad Gateway HTML response` — Ters proxy / kurulum kaynaklı 502 yanıtı (`no-stale-bot`, `👍4, 💬7`) — *(operasyonel destek: Postla nginx/Docker yapılandırmasına özel değil)*
- [x] **[#2036](https://github.com/gitroomhq/postiz-app/issues/2036)** — `[DOUBT] Can Meta ban accounts for using Postiz self-hosted?` — Meta API politikası soru/tartışma başlığı (`💬3`) — *(soru/tartışma: kod değişikliği gerektirmiyor)*
- [x] **[#2534](https://github.com/gitroomhq/postiz-app/issues/2534)** — `gitroomhq/postiz-app` — Boş/geçersiz issue kaydı — *(boş/geçersiz issue)*

---

## BÖLÜM 3: Referans — Çakışma / Meta Nedeniyle Hariç Tutulanlar

Bu bölümdeki kayıtlar kasıtlı olarak TODO (`- [ ]`) listesine eklenmemiştir.

### 3.1 Hazır PR Tarafından Çözüldüğü İçin Hariç Tutulan Issue'lar (6 Adet)

| Hariç Tutulan Issue | Başlık | Çözen Hazır PR | Nedeni |
| :--- | :--- | :--- | :--- |
| [#510](https://github.com/gitroomhq/postiz-app/issues/510) | New provider: Pixelfed | [PR #1628](https://github.com/gitroomhq/postiz-app/pull/1628) | Pixelfed desteği PR #1628 ile doğrudan geliyor |
| [#1124](https://github.com/gitroomhq/postiz-app/issues/1124) | Add AWS S3 and MinIO (S3-compatible) Storage Provider Support | [PR #1660](https://github.com/gitroomhq/postiz-app/pull/1660) | PR #1660 doğrudan `Closes #1124` ile S3 depolamayı ekliyor |
| [#1570](https://github.com/gitroomhq/postiz-app/issues/1570) | Temporal: 32 auto-started workers cause constant idle CPU/RAM | [PR #1651](https://github.com/gitroomhq/postiz-app/pull/1651) | PR #1651 doğrudan `Closes #1570` ile `POSTIZ_ACTIVE_PROVIDERS` ekliyor |
| [#1964](https://github.com/gitroomhq/postiz-app/issues/1964) | GMB localPosts request hits a malformed URL missing accounts/{accountId}/locations/ | [PR #2051](https://github.com/gitroomhq/postiz-app/pull/2051) | PR #2051 pending/lokasyonsuz GMB kanallarını engelleyerek sorunu çözüyor |
| [#2222](https://github.com/gitroomhq/postiz-app/issues/2222) | Feature: first-class organization switcher for managing multiple companies | [PR #1916](https://github.com/gitroomhq/postiz-app/pull/1916) + [PR #1745](https://github.com/gitroomhq/postiz-app/pull/1745) | PR #1916 switcher + yeni org + yeniden adlandırma, PR #1745 son seçili org kalıcılığı ekliyor |
| [#2548](https://github.com/gitroomhq/postiz-app/issues/2548) | Add Ghost as a publishing channel | [PR #1663](https://github.com/gitroomhq/postiz-app/pull/1663) | Ghost sağlayıcısı PR #1663 ile doğrudan geliyor |

### 3.2 Meta / Kopya Olduğu İçin Ayrı TODO Olarak Eklenmeyen PR'lar (2 Adet)

| Hariç Tutulan PR | Başlık | Nedeni |
| :--- | :--- | :--- |
| [PR #1902](https://github.com/gitroomhq/postiz-app/pull/1902) | `Ship staging to production` | Postiz'in otomatik `staging:batch` yayınlama meta PR'ı (`guard:blocked`, boş batch; +38496/-2086) |
| [PR #1804](https://github.com/gitroomhq/postiz-app/pull/1804) | `feat(upload): reject mp4 uploads missing the moov atom` (`staging`) | [PR #1860](https://github.com/gitroomhq/postiz-app/pull/1860) (`main`) ile birebir aynı değişiklik (+60/-1, 3 dosya); Bölüm 1.4 altında birleştirildi |
