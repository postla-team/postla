# Özel günler: organizasyonun kendi günleri

## Amaç
Hazır listede olmayan günler (kampanya başlangıcı, şirket yıldönümü, yerel etkinlik) de takvimde
işaretlensin ve yaklaşınca banner çıksın. Her organizasyon kendi günlerini ekler ve siler.
Özel günler v1'in (`2026-12-11-special-days-design.md`) rozet ve banner altyapısını kullanır.

## Kararlar
1. Tarih modeli: tek tarih ve "her yıl tekrarla" kutusu. Kutu kapalıysa yalnız o gün, açıksa her
   yıl aynı ay ve gün. Aralık, haftanın günü kuralı, "ayın N. Pazarı" yok.
2. Yetki: organizasyondaki herkes ekler ve siler. Kayıt organizasyona aittir, herkes görür.
3. Yer: Ayarlar > Özel Günler kartı. Takvimde hücre tıklaması değişmez.
4. Kendi günler ülke ayarından bağımsızdır. Ülke "Kapalı" olsa da görünür.
5. Düzenleme yok, yalnız ekle ve sil. Yanlış yazılırsa silinip yeniden eklenir.
6. Rozet ve banner kuralları hazır günlerle aynıdır (0–3 gün penceresi, kapatma çerezi).

## Veri
Yeni model, `Signatures` ile aynı kalıp. Tablo ekleme niteliğindedir, mevcut satırlara dokunmaz.
Uygulama `prisma db push` ile gidiyor, migration klasörü yok.

```prisma
model CustomSpecialDay {
  id             String       @id @default(uuid())
  organizationId String
  name           String
  date           String       // 'YYYY-MM-DD'
  repeatYearly   Boolean      @default(false)
  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt
  deletedAt      DateTime?
  organization   Organization @relation(fields: [organizationId], references: [id])

  @@index([organizationId])
  @@index([deletedAt])
}
```

`Organization` tarafına `customSpecialDays CustomSpecialDay[]` ilişkisi eklenir.

`date` bilerek `DateTime` değil, `YYYY-MM-DD` metni: v1'in tüm gün mantığı bu biçimde çalışıyor
(`daysUntil`, `byDate` anahtarı), saat dilimi kayması bir özel günü bir gün öteye atmasın.

## Backend
Katman kalıbı: DTO → Controller → Service → Repository (emsal: `SignatureController`).

- DTO: `libraries/nestjs-libraries/src/dtos/special-days/custom.special.day.dto.ts`.
  `name`: `@IsString`, kırpılmış, 1–60 karakter. `date`: `@Matches(/^\d{4}-\d{2}-\d{2}$/)` ve
  `@IsISO8601({ strict: true })` birlikte. Biçim kuralı saat içeren metni, `strict` kuralı
  `2027-02-30` gibi var olmayan günü reddeder. `repeatYearly`: `@IsBoolean`.
- Controller: `apps/backend/src/api/routes/custom.special.days.controller.ts`,
  `@Controller('/custom-special-days')`, `api.module.ts` içine kayıt.
  - `GET /` liste, `POST /` ekle, `DELETE /:id` sil. Yetki politikası yok (karar 2).
  - Her istek `@GetOrgFromRequest() org` ile organizasyona bağlanır.
- Service: `CustomSpecialDayService`, ince delegasyon. Organizasyon başına en çok 100 kayıt:
  aşılırsa `HttpException('...', 400)` (emsal: `automation.service.ts`).
- Repository: `CustomSpecialDayRepository`, `PrismaRepository<'customSpecialDay'>`.
  - Okuma: `findMany({ where: { organizationId, deletedAt: null }, orderBy: { date: 'asc' },
    select: { id, name, date, repeatYearly } })`.
  - Ekleme: `create` ve aynı `select`.
  - Silme: soft delete, `updateMany({ where: { id, organizationId, deletedAt: null },
    data: { deletedAt: new Date() } })`. Başka organizasyonun ya da var olmayan id 0 satır
    etkiler, 500 atmaz. Yanıt `{ id }`.
  - Her sorgu `select`'lidir. Ham satır dönmez.
- `database.module.ts` içine repository ve service kaydı.
- Yanıt şekli: `[{ id, name, date, repeatYearly }]`.
- `/user/self`, public API, MCP, webhook ve orchestrator etkilenmez.

## Ortak mantık (statik dosya)
Dosya: `libraries/nestjs-libraries/src/special-days/special.days.ts` (yeni dosya açılmaz).

- `SpecialDay` tipine isteğe bağlı `name?: string` eklenir. Özel günde dolu, hazır günde boş.
  Özel gün: `key: 'custom:<id>'`, `countries: []`, `name` kullanıcının yazdığı metin.
- `expandCustomSpecialDays(custom, fromYear, toYear): SpecialDay[]`, saf fonksiyon:
  - Tekrarsız gün: olduğu gibi tek kayıt.
  - Tekrarlı gün: girilen yıldan itibaren (`yıl >= girilen yıl`) `fromYear..toYear` arasındaki
    her yıl için ay-gün aynı kalır. 29 Şubat yalnız artık yıllarda üretilir.
  - Çıktı aynı `key` ve farklı `date` taşır, bu yüzden kapatma kimliği (`key:date`) her yıl için
    ayrıdır.
- `daysUntil` ve `getUpcomingSpecialDay` değişmez.

## Frontend
### Ayar kartı
- `apps/frontend/src/components/settings/custom-special-days.component.tsx`, mevcut Özel Günler
  kartının (`special-days-country.component.tsx`) içine ülke satırının altına, ayraçla yerleştirilir.
- Kendi SWR hook'u `useCustomSpecialDays` (anahtar `'custom-special-days'`), aynı dosyadan
  export edilir (emsal: `useSpecialDayCountries`).
- Liste: ad, tarih (kullanıcı diline göre biçimli), "Her yıl" etiketi, Sil butonu. Sil
  `deleteDialog` ile onay ister. Boş liste için kısa açıklama.
- "Gün ekle" butonu `useModals().openModal` ile modal açar (emsal: `signatures.component.tsx`).
  Form `react-hook-form` ve `yupResolver`: ad (60), tarih, "Her yıl tekrarla" kutusu.
- Ekleme ya da silme başarısız olursa `toaster.show(..., 'warning')`. Başarıda `mutate()`.
- Telefon genişliği: satırlar kart olarak alt alta, `mobile:` sınıfları (emsal: Signatures).

### Takvim ve banner
`use.special.days.ts`:
- `useCustomSpecialDays()` ile liste alınır, `expandCustomSpecialDays` ile bu yıl-1 ile bu yıl+3
  arası açılır. Aralığın dışındaki yıllarda tekrarlı gün görünmez (hazır liste de 2027'de biter,
  çok ileri gezinen takvim için bu kabul edilir).
- Cevap dizi değilse (hata, `useFetch` non-2xx'te atmaz) özel günler boş kalır. Ülke hook'unun
  mevcut kuralı (`Array.isArray` yoksa hiçbir hazır gün gösterme) olduğu gibi kalır, iki kural
  birbirinden bağımsızdır: biri hata verirse diğeri etkilenmez.
- `days` = özel günler önce, hazır günler sonra. `byDate` aynı tarihte özel gün varsa onu tutar
  (hücrede tek etiket).
- `useSpecialDayName`: `day.name` doluysa onu, değilse `special_day_<key>` çevirisini döner.
  Özel gün adı olduğu gibi gösterilir, çeviri anahtarı aranmaz.

Banner:
- Aynı 0–3 gün penceresi ve en yakın gün kuralı. Aynı tarihte hem özel hem hazır gün varsa
  özel olan önce gelir (`days` sırası, `sort` kararlı), kapatılınca ikincisi çıkar.
- Kapatma kimliği `custom:<id>:<tarih>`, mevcut `key:date` kalıbıyla aynı kod yolu.
- Silinen ya da süresi geçen kimlikler çerezde kalır, zararsız (çerez 400 gün).
- "Post hazırla" aynı modalı özel günün tarihiyle açar, değişmez.

## Çeviri
`en` ve `tr` `translation.json`: bölüm başlığı, açıklama, "Gün ekle", form etiketleri,
"Her yıl", boş liste, hata ve başarı metinleri. Diğer diller `fallbackLng: 'en'` ile İngilizceye
düşer (v1 ile aynı karar). Özel gün adları çeviriye girmez.

## Hata durumları
- Liste yüklenemezse özel günler gizlenir, takvim ve hazır günler etkilenmez.
- Ekleme ya da silme hatasında uyarı toast'u, liste değişmez.
- Geçersiz ad ya da tarih DTO'da 400 ile reddedilir. Form tarafında aynı kurallar anında gösterilir.
- 100 kayıt sınırı aşılırsa 400, form hatayı toast'ta gösterir.
- Silinmiş ya da başka organizasyonun kaydı: sessizce 0 satır, 500 yok.

## Test
Jest kırık, vitest çalışıyor (`pnpm exec vitest run libraries/nestjs-libraries/src/special-days`).

- `expandCustomSpecialDays`: tekrarsız gün aralık dışında da olduğu gibi döner, tekrarlı gün
  girilen yıldan önce üretilmez, aralık sınırları dahil, 29 Şubat yalnız artık yıllarda,
  aynı `key` farklı `date`, boş liste.
- DTO tarih doğrulaması yerelde curl ile denenir: geçerli gün, `2027-02-30`, `2027-13-01`,
  saatli metin, boş ad, 61 karakterlik ad.
- Arayüz ve backend yerelde doğrulanır: ekleme, silme, takvim etiketi, banner, "Kapalı" ülkede
  özel gün, başka organizasyonun id'siyle silme denemesi (curl), liste hatasında gizlenme.

## Kapsam dışı
- Düzenleme, aralık ya da "ayın N. Pazarı" kuralı.
- Kişiye özel (organizasyon dışı) gün, paylaşılan gün listesi, içe aktarma.
- Hazır listeye ülke eklemek.
- E-posta ya da `Notifications` hatırlatması.
- Takvim hücresi tıklamasından gün ekleme.
