# Özel günler: takvim rozeti ve geri sayım banner'ı

## Amaç
İşletmeler ve sosyal medya yöneticileri özel günleri (Anneler Günü, Kara Cuma, bayramlar)
kaçırmadan içerik hazırlasın. Takvimde özel günler işaretli görünür, yaklaşan gün için uygulama
içinde "3 gün kaldı" uyarısı çıkar.

## Kararlar
1. Veri kaynağı bizim tuttuğumuz hazır liste. Kullanıcının kendi günlerini eklemesi kapsam dışı.
2. Ülke organizasyon ayarından seçilir. Alan boşsa arayüz dilinden tahmin edilir
   (`tr` → TR, `en` → US, diğerleri → gün gösterilmez). İlk sürümde ülkeler: `TR`, `US`.
3. Veri repoda statik dosya. Tarihler yıl yıl açık yazılır, tekrar eden kural ya da hesaplama yok.
4. Uyarı yalnız uygulama içi (banner). `Notifications`, e-posta, orchestrator işi yok.
5. Banner penceresi 0–3 gün. Tam 3 ve 1 gün gösterilseydi 2. günde açan kullanıcı hiçbir şey görmezdi.
6. "Kapalı" seçeneği: kullanıcı özelliği kapatabilsin (dil tahmini yanlış ülke gösterebilir).
   Bu seçenek `NONE` değeriyle saklanır.

## Veri
Dosya: `libraries/nestjs-libraries/src/special-days/special.days.ts`
(emsal: `plan-limits.ts`, `pricing.ts`; frontend zaten bu kütüphaneden import ediyor)

```ts
export interface SpecialDay {
  key: string;        // 'mothers_day'
  date: string;       // 'YYYY-MM-DD'
  countries: string[]; // ['TR', 'US']
}
export const SPECIAL_DAY_COUNTRIES = ['TR', 'US'] as const;
export const SPECIAL_DAY_COUNTRY_NONE = 'NONE';
```

- Kapsam: 2026'nın kalan günleri ve 2027 tamamı.
- Gün adı `special_day_<key>` i18n anahtarıyla gelir. `en` ve `tr` `translation.json`
  dosyalarına eklenir (`libraries/react-shared-libraries/src/translation/locales/*`). Diğer diller
  `fallbackLng: 'en'` ile İngilizceye düşer, mevcut dosyalar zaten birbirinden farklı sayıda
  anahtar taşıyor. `ka_ge` aktif dil listesinde değil, dokunulmaz.
- Dini bayram tarihleri Diyanet'in resmi listesinden doğrulandı (vakithesaplama.diyanet.gov.tr,
  2027 dini günler): Ramazan Bayramı 1. gün 9 Mart 2027, Kurban Bayramı 1. gün 16 Mayıs 2027.
  Hareketli diğer günlerin (Anneler Günü 9 Mayıs, Babalar Günü 20 Haziran, Şükran Günü 25 Kasım,
  Paskalya 28 Mart) takvimden hesaplanıp girilir.
- Aynı `key` her yıl tekrar eder, benzersizlik `(key, date)` çiftindedir. Bir ülke için aynı
  tarihte iki gün olamaz (rozet haritası tek gün tutar), bunu test doğrular.
- Dil → ülke tahmini ve `NONE` çözümü saf fonksiyonlarda durur (`resolveSpecialDayCountries`),
  gün farkı da saf `daysUntil(date, today)` fonksiyonudur: `today` kullanıcının zaman diliminde
  (`newDayjs()`) üretilip string olarak verilir.

### İlk gün listesi (taslak, spec incelemesinde gözden geçirilecek)
| Ülke | Günler |
|---|---|
| TR | Yılbaşı, Sevgililer Günü (14 Şub), Kadınlar Günü (8 Mart), Ramazan Bayramı, 23 Nisan, 1 Mayıs, Anneler Günü (Mayıs 2. Pazar), 19 Mayıs, Kurban Bayramı, Babalar Günü (Haziran 3. Pazar), 30 Ağustos, 29 Ekim, Öğretmenler Günü (24 Kasım), Kara Cuma, Yılbaşı gecesi |
| US | Valentine's Day, Easter, Mother's Day, Memorial Day, Father's Day, Independence Day, Halloween, Thanksgiving, Black Friday, Cyber Monday, Christmas, New Year's Eve |

İki ülkede de olan günler (Sevgililer Günü, Anneler Günü, Babalar Günü, Kara Cuma) tek kayıtta
`countries: ['TR', 'US']` ile tutulur, ad çeviri anahtarından dile göre gelir.

## Ayar (backend)
Mevcut `shortlink` ayarıyla aynı katman kalıbı: DTO → Controller → Service → Repository.

- Şema: `Organization.specialDayCountries String[] @default([])`. Varsayılanlı ekleme, mevcut
  satırları etkilemez. Uygulama `prisma db push` ile gidiyor, migration klasörü yok.
- DTO: `libraries/nestjs-libraries/src/dtos/settings/special-days.dto.ts`,
  `@IsArray` + `@IsIn([...SPECIAL_DAY_COUNTRIES, SPECIAL_DAY_COUNTRY_NONE], { each: true })`.
- Controller: `apps/backend/src/api/routes/settings.controller.ts` içinde
  `GET /settings/special-days` ve `POST /settings/special-days`
  (`@CheckPolicies([AuthorizationActions.Create, Sections.ADMIN])`).
- Service: `OrganizationService.getSpecialDayCountries(orgId)` / `updateSpecialDayCountries(orgId, countries)`.
- Repository: `OrganizationRepository` içinde ikisi de `select: { specialDayCountries: true }`.
  `shortlink` güncellemesi tüm org satırını (içinde `apiKey`) dönüyor, bu kalıp kopyalanmaz.
- Yanıt şekli: `{ specialDayCountries: string[] }`.
- `/user/self` ve ortak `select`'lere dokunulmaz. Public API, MCP, orchestrator etkilenmez.

## Ayar (frontend)
- `apps/frontend/src/components/settings/special-days-country.component.tsx`
  (emsal: `shortlink-preference.component.tsx`), kendi SWR hook'uyla
  (`useSpecialDayCountries`). `global.settings.tsx` içine eklenir.
- Tek seçim: Türkiye, ABD, Kapalı. Kayıt `[kod]` olarak gider.
- Alan boşsa seçili görünen değer dilden tahmin edilen ülkedir. Kullanıcı kaydedene kadar
  veritabanına yazılmaz.

## Takvim
Hook: `apps/frontend/src/components/launches/helpers/use.special.days.ts`.
Ülke hook'unu kullanır, statik listeyi süzer, `YYYY-MM-DD → gün` haritası döner (`useMemo`).
SWR yalnız ülke hook'unda.

Rozet ([calendar.tsx](apps/frontend/src/components/launches/calendar.tsx)):
- Ay: `CalendarColumn` hücresinde küçük etiket. Telefonda yalnız nokta, ad tooltip'te.
- Hafta: `WeekView` gün başlığında tarihin altına bir satır. Saatlik `CalendarColumn`'a eklenmez.
- Gün: `DayView` slotların üstüne tek satır.
- Liste: değişmez.

## Banner
Dosya: `apps/frontend/src/components/launches/special.day.banner.tsx`,
`launches.component.tsx` içinde `<Filters />` üstüne yerleşir.

- Metin: "X'e N gün kaldı" / "Yarın" / "Bugün" (anahtarlar i18n'de, 16 dil).
- Gün farkı kullanıcının zaman diliminde, `newDayjs()` ile `startOf('day')` karşılaştırmasıyla
  hesaplanır (UTC değil).
- Aynı anda birden fazla gün yaklaşırsa yalnız en yakını banner olur.
- `✕`: o gün tarayıcıda (gün başına) hatırlanır, bir daha çıkmaz.
- `Post hazırla`: hücre tıklamasındaki mevcut mekanizmayla yeni post modalını özel günün
  tarihi dolu açar.
- Ülke çözülemezse ya da `NONE` ise banner ve rozet görünmez.

## Hata durumları
- SWR hatasında ya da veri yoksa rozet ve banner sessizce gizlenir, takvim etkilenmez.
- Desteklenmeyen ülke kodu DTO'da reddedilir.
- Veri dosyasında olmayan yıl boş döner, hata atmaz.

## Test (vitest: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`)
`pnpm test` (jest) şu an çalışmıyor: `jest.config.ts` `@nx/jest`'i import ediyor, o kurulu değil.
Vitest kurulu ve çalışıyor, bu özellik testlerini onunla yazar. Jest'i onarmak kapsam dışı.

- Veri dosyası: `(key, date)` tekrarı yok, ülke başına tarih tekrarı yok, `date` gerçek bir
  `YYYY-MM-DD`, ülke kodları geçerli, her `key` için `en` ve `tr`'de `special_day_<key>` çevirisi
  var, gelecek yıl için kayıt var.
- Gün farkı: 0, 1, 3, 4 gün, geçmiş gün, yıl sınırı, artık gün. Zaman dilimi çağıran tarafta
  `today` string'i üretilirken uygulanır, fonksiyon saat dilimi bilmez.
- Yaklaşan gün seçimi (pencere, en yakın, geçmiş), ülke çözümü (tahmin, kayıtlı, `NONE`).

## Kapsam dışı
- Kullanıcının kendi özel günleri.
- `Notifications` zili ve e-posta.
- Public landing sitesi.
- Çoklu ülke arayüzü (alan `String[]`, ileride migration gerekmez).
- TR ve US dışındaki ülkeler.
