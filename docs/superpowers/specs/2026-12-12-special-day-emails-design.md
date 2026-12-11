# Özel günler: gün geldiğinde e-posta

## Amaç
Özel günler bugün yalnız sitede görünüyor (takvim rozeti ve 0–3 gün banner'ı). Kullanıcı o gün
siteye girmezse haber almaz. Günün kendisinde organizasyon üyelerine tek bir e-posta gitsin.
Banner'daki "3 gün önce" uyarısı sitede kalır, mail yalnız günün kendisi için gider.

## Kararlar
1. Kapsam: organizasyonun kendi günleri ve seçili ülkenin hazır günleri.
   Ülke kaydedilmemişse ya da "Kapalı" (`NONE`) ise hazır gün maili gitmez, kendi günleri varsa
   onlar gider. Hiçbir şey ayarlamamış organizasyona mail gitmez (ülke tahmini arayüz dilinden
   yapılıyor, sunucu dili bilmiyor).
2. Zamanlama: günün kendisinde, her gün 08:00 UTC'de çalışan tek bir iş. 08:00 UTC, UTC-8 ile
   UTC+14 arasındaki tüm saat dilimlerinde aynı takvim gününe denk gelir, yani mail yanlış güne
   düşmez (Türkiye'de 11:00). "Bugün" UTC tarihidir. Kullanıcı başına saat dilimi yok:
   `User.timezoneName` çoğu kullanıcıda boş.
3. Alıcı: organizasyonun tüm üyeleri (rol fark etmez), `sendSpecialDayEmails` açık olanlar.
4. Gün başına bir mail: aynı organizasyonda aynı gün birden fazla özel gün varsa tek mailde
   listelenir. Kullanıcı birden fazla organizasyondaysa her organizasyon için ayrı mail gider.
5. İngilizce metin, mevcut streak ve digest mailleriyle aynı (kullanıcı dili sunucuda yok).
6. Dışarıda: zil bildirimi, push, kullanıcıya göre dil ve saat, gönderim geçmişi tablosu.

## Veri
`User` tablosuna tek alan, ekleme niteliğinde (mevcut satırlar `true` alır, tablo yeniden
yazılmaz). Uygulama `prisma db push` ile gidiyor, container başlarken `pm2-run` çalıştırıyor.

```prisma
sendSpecialDayEmails  Boolean  @default(true)   // sendStreakEmails'in yanına
```

Varsayılan `true`: streak maili ile aynı. Mevcut kullanıcılar da alır, Ayarlar > Email
Notifications'tan kapatılır. Mailin "abonelikten çık" başlığı (`EmailService.sendEmailSync`)
zaten bu ayarlar sayfasına gider.

## Orchestrator
- Yeni workflow `specialDayEmailWorkflow` (`apps/orchestrator/src/workflows/special.day.email.workflow.ts`),
  `automationCleanupWorkflow` kalıbı: bir sonraki 08:00 UTC'ye kadar `sleep`, sayfa sayfa activity
  çağır, 30 turda ya da `continueAsNewSuggested` olunca `continueAsNew`. Önce uyur, böylece
  deploy ya da yeniden başlatma günün dışında mail göndermez. Hata yutulur, ertesi gün denenir.
  `workflows/index.ts`'e `export *` satırı eklenir, mevcut workflow dosyalarına dokunulmaz.
- Yeni activity metodu `EmailActivity.sendSpecialDayEmails({ cursor })`, mevcut metotların imzası
  değişmez. Bir sayfa organizasyon işler, son organizasyon id'sini ya da `null` döndürür.
- `InfiniteWorkflowRegister`'a `RUN_CRON` ile bir `start` bloğu eklenir
  (`workflowId: 'special-day-email-workflow'`, `taskQueue: 'main'`), diğerleriyle aynı kalıp.

## Backend
Katmanlar: Activity → `CustomSpecialDayService` → `CustomSpecialDayRepository`.

- Repository `getSpecialDayEmailPage(cursor?)`: `Organization.findMany`, `deletedAt: null`,
  `id > cursor`, `orderBy id`, `take 100`. Aday organizasyon: ülkesi kayıtlı ve `NONE` değil
  **ya da** silinmemiş özel günü var. `select`: `id`, `specialDayCountries`, silinmemiş özel
  günler (`id`, `name`, `date`, `repeatYearly`), üyelerin `user.email` ve
  `user.sendSpecialDayEmails`. Ortak `getTeam` select'ine dokunulmaz.
- Service `sendDailyEmails(cursor?)`: bugün (UTC `YYYY-MM-DD`) için günleri bulur:
  `expandCustomSpecialDays(custom, yıl, yıl)` + `getSpecialDaysForCountries(resolveSpecialDayCountries(saved, undefined))`,
  `date === bugün` olanları alır. Gün yoksa organizasyon atlanır. Redis anahtarı
  `special_day_email:<bugün>:<organizationId>` `SET NX EX 86400` ile alınır (aynı kalıp
  `AutomationService.resubscribePage`), alınamazsa organizasyon atlanır: activity yeniden
  denense ya da worker yeniden başlasa da aynı gün ikinci mail gitmez. Sonra bayrağı açık her
  üyeye `EmailService.sendEmail(email, subject, html, 'bottom')`.
- Hazır gün adları İngilizce: `special.days.ts`'e `specialDayEmailNames: Record<string, string>`
  eklenir (anahtar → ad). Veri testi her `specialDays` anahtarının adı olduğunu doğrular, yeni gün
  eklenip ad unutulursa test kırılır. Çeviri JSON'u backend'e bağlanmaz.

## Mail içeriği
- Konu: `Today: <ad>` (birden fazlaysa adlar virgülle). Gövde: `<p>Today is <b>ad</b>. A good day
  to schedule a post.</p><p><a href="FRONTEND_URL/launches">Open your calendar</a></p>`; birden
  fazla gün varsa ad satırları liste olur.
- Özel gün adını kullanıcı yazar: gövdeye HTML kaçırılarak (`& < > " '`) girer, yoksa bir üye
  diğer üyelere HTML gönderebilirdi. Konuda satır sonu ve kontrol karakterleri boşluğa çevrilir.

## Ayar ve arayüz
- `EmailNotificationsDto`: `@IsOptional() @IsBoolean() sendSpecialDayEmails?: boolean`. Alan
  **isteğe bağlı**, çünkü eski istemciler (mobil) üç alanlı gövde gönderiyor, zorunlu olsa 400
  alırlardı. `UsersRepository.getEmailNotifications` select'ine ve `updateEmailNotifications`
  `data`'sına eklenir (`undefined` Prisma'da yok sayılır, mevcut değer korunur).
- `email-notifications.component.tsx`: streak ile aynı kalıpta dördüncü anahtar; `en` ve `tr`
  çeviri anahtarları. Arayüz tarafı `EmailNotifications` tipine alan eklenir.
- Alan eklemeden önce `getEmailNotifications` ve DTO tüketicileri (frontend, mobil tipler)
  taranır, hiçbirini bozmadığı doğrulanır.

## Test
- Vitest (`special.days.test.ts`): her hazır günün e-posta adı var.
- Vitest (`custom.special.day.service.test.ts`, repository ve `EmailService` sahte, `ioRedis`
  `vi.mock`): bugüne denk gelen özel gün mail üretir; tekrarlı gün bu yıl için eşleşir;
  `NONE` ve kayıtsız ülke hazır gün üretmez; bayrağı kapalı üye atlanır; aynı gün iki gün tek
  mail; Redis anahtarı varsa gönderim yok; ad HTML'de kaçırılmış, konuda satır sonu yok;
  sayfa doluysa son id döner.
- Yerel: Temporal ile orchestrator `RUN_CRON` ile açılır, workflow'un çalıştığı ve 08:00 UTC'ye
  uyuduğu Temporal'de görülür. Sorgu ve servis, yerel DB'ye karşı bir kerelik betikle çalıştırılır
  (bugüne özel gün eklenmiş organizasyon, sahte `EmailService` gönderilenleri yazdırır). Gerçek
  e-posta sağlayıcısı yerelde yok, gerçek gönderimi doğrulayamam.

## Bilinen sınırlar
- Mail UTC 08:00'de gider, kullanıcının yerel saatine göre değil.
- Deploy günün 08:00'ından sonra olursa o günün maili atlanır (önce uyuyan iş yeni başlar).
- Redis anahtarı varken gönderim yarıda kalırsa o organizasyon o gün yeniden denenmez (mailin
  kaybolması, çift mailden tercih edildi).
- Redis erişilemezse `resubscribePage` gibi gönderime devam edilir (çift mail riski kabul).
- Bir organizasyonun üyesi çok sayıdaysa o sayfada gönderim uzar, mailler `bottom` kuyruğunda
  saniyede 2 hızla gider.
