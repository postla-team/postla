# Özel Günler Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Takvimde seçili ülkenin özel günlerini işaretlemek ve gün yaklaşınca (0–3 gün) uygulama içinde banner göstermek.

**Architecture:** Gün verisi repoda statik bir dosya (`special.days.ts`), tarihler yıl yıl açık yazılır. Ülke, `Organization.specialDayCountries` alanında tutulur ve `shortlink` ayarının birebir katman kalıbıyla (DTO → Controller → Service → Repository → SWR hook'lu ayar bileşeni) okunup yazılır. Rozet ve banner tamamen frontend'de hesaplanır, orchestrator ve workflow'a dokunulmaz.

**Tech Stack:** NestJS + Prisma 6.5 (`prisma db push`), Next/React + SWR + Tailwind 3, dayjs, vitest 4 (testler için).

**Spec:** [docs/superpowers/specs/2026-12-11-special-days-design.md](../specs/2026-12-11-special-days-design.md)

## Global Constraints

- Sadece `pnpm` kullanılır. Yeni npm bağımlılığı eklenmez.
- Backend katmanları atlanmaz: DTO → Controller → Service → Repository. Ham SQL yok, sadece Prisma.
- `Organization` modelinden dönen her yazma `select` ile sadece `specialDayCountries` alanını döner (modelde `apiKey` var).
- `/user/self` ve ortak `select`'lere dokunulmaz. Workflow ve activity dosyaları değişmez.
- Her SWR kendi hook'unda, `rules-of-hooks`'a uygun, `eslint-disable` yok.
- `--color-custom*` sınıfları kullanılmaz. Yeni bileşenler mevcut tailwind sınıflarını kullanır (`bg-newBgColorInner`, `border-newBorder`, `text-newTextColor`, `text-newTableTextFocused`, `text-textItemBlur`).
- Çeviri anahtarları `libraries/react-shared-libraries/src/translation/locales/{en,tr}/translation.json` dosyalarının sonuna eklenir. Diğer diller İngilizceye düşer (`fallbackLng: 'en'`), mevcut dosyalar zaten birbirinden farklı sayıda anahtar taşıyor. `ka_ge` aktif dil listesinde değil, dokunulmaz.
- `t()` ile isim geçirirken `interpolation: { escapeValue: false }` verilir. Aksi halde i18next `Mother's Day` içindeki `'` işaretini `&#39;` yapar (React zaten metni escape eder).
- Testler vitest ile çalışır: `pnpm exec vitest run <yol>`. `pnpm test` (jest) şu an çalışmıyor çünkü `@nx/jest` kurulu değil, bu planın konusu değil.
- Commit atma: bu repoda kullanıcı istemedikçe commit atılmaz. Aşağıdaki "Commit" adımları sadece kullanıcı commit isterse uygulanır. Mesaj sonuna `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` eklenir.

## Dosya Haritası

| Dosya | Durum | Sorumluluk |
|---|---|---|
| `libraries/nestjs-libraries/src/special-days/special.days.ts` | Yeni | Gün listesi, ülke sabitleri, `daysUntil`, `getUpcomingSpecialDay`, `getSpecialDaysForCountries`, `resolveSpecialDayCountries` |
| `libraries/nestjs-libraries/src/special-days/special.days.test.ts` | Yeni | Veri ve yardımcı fonksiyon testleri |
| `libraries/nestjs-libraries/src/database/prisma/schema.prisma` | Değişir | `Organization.specialDayCountries` |
| `libraries/nestjs-libraries/src/dtos/settings/special-days.dto.ts` | Yeni | İstek doğrulama |
| `libraries/nestjs-libraries/src/database/prisma/organizations/organization.repository.ts` | Değişir | Okuma/yazma, `select` ile |
| `libraries/nestjs-libraries/src/database/prisma/organizations/organization.service.ts` | Değişir | Repository'ye geçiş |
| `apps/backend/src/api/routes/settings.controller.ts` | Değişir | `GET/POST /settings/special-days` |
| `apps/frontend/src/components/settings/special-days-country.component.tsx` | Yeni | `useSpecialDayCountries` SWR hook'u + ayar bileşeni |
| `apps/frontend/src/components/settings/global.settings.tsx` | Değişir | Bileşeni ekler |
| `apps/frontend/src/components/launches/helpers/use.special.days.ts` | Yeni | `useSpecialDays`, `useSpecialDayName` |
| `apps/frontend/src/components/launches/calendar.tsx` | Değişir | Rozetler, `useAddPostModal` çıkarımı |
| `apps/frontend/src/components/launches/special.day.banner.tsx` | Yeni | Geri sayım banner'ı |
| `apps/frontend/src/components/launches/launches.component.tsx` | Değişir | Banner'ı `<Filters />` üstüne koyar |
| `libraries/react-shared-libraries/src/translation/locales/{en,tr}/translation.json` | Değişir | Gün adları ve arayüz metinleri |

---

### Task 1: Veri modülü, yardımcı fonksiyonlar ve gün adı çevirileri

**Files:**
- Create: `libraries/nestjs-libraries/src/special-days/special.days.ts`
- Test: `libraries/nestjs-libraries/src/special-days/special.days.test.ts`
- Modify: `libraries/react-shared-libraries/src/translation/locales/en/translation.json` (dosya sonu)
- Modify: `libraries/react-shared-libraries/src/translation/locales/tr/translation.json` (dosya sonu)

**Interfaces:**
- Produces (sonraki task'lar bunlara dayanır):
  - `SPECIAL_DAY_COUNTRIES: readonly ['TR', 'US']`
  - `SPECIAL_DAY_COUNTRY_NONE: 'NONE'`
  - `interface SpecialDay { key: string; date: string; countries: string[] }`
  - `specialDays: SpecialDay[]`
  - `getSpecialDaysForCountries(countries: string[]): SpecialDay[]`
  - `daysUntil(date: string, today: string): number` (iki parametre de `YYYY-MM-DD`)
  - `interface UpcomingSpecialDay { day: SpecialDay; daysLeft: number }`
  - `getUpcomingSpecialDay(days: SpecialDay[], today: string, windowDays?: number): UpcomingSpecialDay | undefined`
  - `resolveSpecialDayCountries(saved: string[] | undefined, language: string | undefined): string[]`

- [ ] **Step 1: Failing test'i yaz**

`libraries/nestjs-libraries/src/special-days/special.days.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  SPECIAL_DAY_COUNTRIES,
  daysUntil,
  getSpecialDaysForCountries,
  getUpcomingSpecialDay,
  resolveSpecialDayCountries,
  specialDays,
} from './special.days';

const readLocale = (language: string): Record<string, string> =>
  JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../react-shared-libraries/src/translation/locales',
        language,
        'translation.json'
      ),
      'utf8'
    )
  );

describe('specialDays data', () => {
  it('uses real YYYY-MM-DD dates', () => {
    for (const day of specialDays) {
      expect(day.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${day.date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(
        day.date
      );
    }
  });

  it('has no repeated key on the same date', () => {
    const ids = specialDays.map((day) => `${day.key}:${day.date}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('only uses supported countries', () => {
    for (const day of specialDays) {
      expect(day.countries.length).toBeGreaterThan(0);
      for (const country of day.countries) {
        expect(SPECIAL_DAY_COUNTRIES).toContain(country);
      }
    }
  });

  it('has at most one day per date for each country', () => {
    for (const country of SPECIAL_DAY_COUNTRIES) {
      const dates = getSpecialDaysForCountries([country]).map((d) => d.date);
      expect(new Set(dates).size).toBe(dates.length);
    }
  });

  it('has a name in en and tr for every key', () => {
    const en = readLocale('en');
    const tr = readLocale('tr');
    for (const key of new Set(specialDays.map((day) => day.key))) {
      expect(en[`special_day_${key}`], `en ${key}`).toBeTruthy();
      expect(tr[`special_day_${key}`], `tr ${key}`).toBeTruthy();
    }
  });

  it('covers next year so the feature never goes silently empty', () => {
    const nextYear = String(new Date().getUTCFullYear() + 1);
    expect(specialDays.some((day) => day.date.startsWith(nextYear))).toBe(true);
  });
});

describe('daysUntil', () => {
  it('counts whole days', () => {
    expect(daysUntil('2027-03-09', '2027-03-09')).toBe(0);
    expect(daysUntil('2027-03-10', '2027-03-09')).toBe(1);
    expect(daysUntil('2027-03-12', '2027-03-09')).toBe(3);
    expect(daysUntil('2027-03-13', '2027-03-09')).toBe(4);
    expect(daysUntil('2027-03-08', '2027-03-09')).toBe(-1);
  });

  it('crosses a year boundary', () => {
    expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1);
  });

  it('counts the leap day', () => {
    expect(daysUntil('2028-03-01', '2028-02-28')).toBe(2);
  });
});

describe('getUpcomingSpecialDay', () => {
  const today = '2027-03-09';
  const day = (key: string, date: string) => ({
    key,
    date,
    countries: ['TR'],
  });
  const threeDays = day('a', '2027-03-12');
  const oneDay = day('b', '2027-03-10');
  const fourDays = day('c', '2027-03-13');
  const past = day('d', '2027-03-08');

  it('returns the nearest day inside the window', () => {
    expect(
      getUpcomingSpecialDay([threeDays, oneDay, fourDays, past], today)
    ).toEqual({ day: oneDay, daysLeft: 1 });
  });

  it('returns nothing outside the window or in the past', () => {
    expect(getUpcomingSpecialDay([fourDays, past], today)).toBeUndefined();
  });

  it('counts today as 0 days left', () => {
    expect(getUpcomingSpecialDay([day('e', today)], today)?.daysLeft).toBe(0);
  });
});

describe('resolveSpecialDayCountries', () => {
  it('guesses from the language while nothing is saved', () => {
    expect(resolveSpecialDayCountries(undefined, 'tr')).toEqual(['TR']);
    expect(resolveSpecialDayCountries([], 'en')).toEqual(['US']);
    expect(resolveSpecialDayCountries([], 'de')).toEqual([]);
  });

  it('prefers the saved country', () => {
    expect(resolveSpecialDayCountries(['US'], 'tr')).toEqual(['US']);
  });

  it('shows nothing when the user turned it off', () => {
    expect(resolveSpecialDayCountries(['NONE'], 'tr')).toEqual([]);
  });
});
```

- [ ] **Step 2: Test'in düştüğünü doğrula**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: FAIL, `./special.days` bulunamıyor (`Failed to resolve import "./special.days"`).

- [ ] **Step 3: Veri modülünü yaz**

`libraries/nestjs-libraries/src/special-days/special.days.ts`:

```ts
export const SPECIAL_DAY_COUNTRIES = ['TR', 'US'] as const;
export const SPECIAL_DAY_COUNTRY_NONE = 'NONE';
export const SPECIAL_DAY_BANNER_WINDOW_DAYS = 3;

export interface SpecialDay {
  key: string;
  date: string;
  countries: string[];
}

export interface UpcomingSpecialDay {
  day: SpecialDay;
  daysLeft: number;
}

// Dates are written out per year on purpose: the religious holidays move every
// year (checked against Diyanet's 2027 list, vakithesaplama.diyanet.gov.tr),
// and there is no recurrence rule to get wrong. Add the next year before the
// last one ends, the data test fails when next year has no entry.
export const specialDays: SpecialDay[] = [
  { key: 'christmas', date: '2026-12-25', countries: ['US'] },
  { key: 'new_years_eve', date: '2026-12-31', countries: ['TR', 'US'] },

  { key: 'new_year', date: '2027-01-01', countries: ['TR', 'US'] },
  { key: 'valentines_day', date: '2027-02-14', countries: ['TR', 'US'] },
  { key: 'womens_day', date: '2027-03-08', countries: ['TR'] },
  { key: 'eid_al_fitr', date: '2027-03-09', countries: ['TR'] },
  { key: 'easter', date: '2027-03-28', countries: ['US'] },
  { key: 'children_day', date: '2027-04-23', countries: ['TR'] },
  { key: 'labour_day', date: '2027-05-01', countries: ['TR'] },
  { key: 'mothers_day', date: '2027-05-09', countries: ['TR', 'US'] },
  { key: 'eid_al_adha', date: '2027-05-16', countries: ['TR'] },
  { key: 'youth_sports_day', date: '2027-05-19', countries: ['TR'] },
  { key: 'memorial_day', date: '2027-05-31', countries: ['US'] },
  { key: 'fathers_day', date: '2027-06-20', countries: ['TR', 'US'] },
  { key: 'independence_day', date: '2027-07-04', countries: ['US'] },
  { key: 'victory_day', date: '2027-08-30', countries: ['TR'] },
  { key: 'republic_day', date: '2027-10-29', countries: ['TR'] },
  { key: 'halloween', date: '2027-10-31', countries: ['US'] },
  { key: 'teachers_day', date: '2027-11-24', countries: ['TR'] },
  { key: 'thanksgiving', date: '2027-11-25', countries: ['US'] },
  { key: 'black_friday', date: '2027-11-26', countries: ['TR', 'US'] },
  { key: 'cyber_monday', date: '2027-11-29', countries: ['US'] },
  { key: 'christmas', date: '2027-12-25', countries: ['US'] },
  { key: 'new_years_eve', date: '2027-12-31', countries: ['TR', 'US'] },
];

// until the organization saves a country, the interface language decides
const LANGUAGE_COUNTRY: Record<string, string> = { tr: 'TR', en: 'US' };

export const resolveSpecialDayCountries = (
  saved: string[] | undefined,
  language: string | undefined
): string[] => {
  if (saved?.includes(SPECIAL_DAY_COUNTRY_NONE)) {
    return [];
  }
  if (saved?.length) {
    return saved;
  }
  const guess = LANGUAGE_COUNTRY[language || ''];
  return guess ? [guess] : [];
};

export const getSpecialDaysForCountries = (countries: string[]) =>
  specialDays.filter((day) =>
    day.countries.some((country) => countries.includes(country))
  );

const DAY_MS = 24 * 60 * 60 * 1000;

// both are plain YYYY-MM-DD strings, so the caller decides which timezone
// "today" is in and there is no clock arithmetic to get wrong here
export const daysUntil = (date: string, today: string) =>
  Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS);

export const getUpcomingSpecialDay = (
  days: SpecialDay[],
  today: string,
  windowDays = SPECIAL_DAY_BANNER_WINDOW_DAYS
): UpcomingSpecialDay | undefined =>
  days
    .map((day) => ({ day, daysLeft: daysUntil(day.date, today) }))
    .filter((item) => item.daysLeft >= 0 && item.daysLeft <= windowDays)
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];
```

- [ ] **Step 4: Çeviri hariç testlerin geçtiğini doğrula**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: yalnız `has a name in en and tr for every key` testi FAIL (`en christmas: expected undefined to be truthy`), diğer 14 test PASS.

- [ ] **Step 5: `en` çevirilerini ekle**

`libraries/react-shared-libraries/src/translation/locales/en/translation.json` dosyasının son anahtarı:
`"ai_provider_error_api_key_required_for_models": "Enter your API key to fetch the live model list."`
Bu satırın sonuna virgül ekle ve altına şunları yaz (dosyanın son `}` satırı yerinde kalır):

```json
  "special_day_christmas": "Christmas",
  "special_day_new_years_eve": "New Year's Eve",
  "special_day_new_year": "New Year's Day",
  "special_day_valentines_day": "Valentine's Day",
  "special_day_womens_day": "International Women's Day",
  "special_day_eid_al_fitr": "Eid al-Fitr",
  "special_day_easter": "Easter",
  "special_day_children_day": "National Sovereignty and Children's Day",
  "special_day_labour_day": "Labour and Solidarity Day",
  "special_day_mothers_day": "Mother's Day",
  "special_day_eid_al_adha": "Eid al-Adha",
  "special_day_youth_sports_day": "Commemoration of Atatürk, Youth and Sports Day",
  "special_day_memorial_day": "Memorial Day",
  "special_day_fathers_day": "Father's Day",
  "special_day_independence_day": "Independence Day",
  "special_day_victory_day": "Victory Day",
  "special_day_republic_day": "Republic Day",
  "special_day_halloween": "Halloween",
  "special_day_teachers_day": "Teachers' Day",
  "special_day_thanksgiving": "Thanksgiving",
  "special_day_black_friday": "Black Friday",
  "special_day_cyber_monday": "Cyber Monday"
```

- [ ] **Step 6: `tr` çevirilerini ekle**

`.../locales/tr/translation.json` son anahtarı:
`"ai_provider_error_api_key_required_for_models": "Canlı model listesini çekmek için API anahtarınızı girin."`
Aynı şekilde virgül ekle ve altına:

```json
  "special_day_christmas": "Noel",
  "special_day_new_years_eve": "Yılbaşı Gecesi",
  "special_day_new_year": "Yılbaşı",
  "special_day_valentines_day": "Sevgililer Günü",
  "special_day_womens_day": "Dünya Kadınlar Günü",
  "special_day_eid_al_fitr": "Ramazan Bayramı",
  "special_day_easter": "Paskalya",
  "special_day_children_day": "23 Nisan Ulusal Egemenlik ve Çocuk Bayramı",
  "special_day_labour_day": "1 Mayıs Emek ve Dayanışma Günü",
  "special_day_mothers_day": "Anneler Günü",
  "special_day_eid_al_adha": "Kurban Bayramı",
  "special_day_youth_sports_day": "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı",
  "special_day_memorial_day": "ABD Anma Günü",
  "special_day_fathers_day": "Babalar Günü",
  "special_day_independence_day": "ABD Bağımsızlık Günü",
  "special_day_victory_day": "30 Ağustos Zafer Bayramı",
  "special_day_republic_day": "29 Ekim Cumhuriyet Bayramı",
  "special_day_halloween": "Cadılar Bayramı",
  "special_day_teachers_day": "Öğretmenler Günü",
  "special_day_thanksgiving": "Şükran Günü",
  "special_day_black_friday": "Kara Cuma",
  "special_day_cyber_monday": "Siber Pazartesi"
```

- [ ] **Step 7: Tüm testlerin geçtiğini doğrula**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: tüm testler PASS (`Tests  15 passed`).

- [ ] **Step 8: Commit (yalnız kullanıcı isterse)**

```bash
git add libraries/nestjs-libraries/src/special-days libraries/react-shared-libraries/src/translation/locales/en/translation.json libraries/react-shared-libraries/src/translation/locales/tr/translation.json
git commit -m "feat(special-days): add TR/US special day data with tests and en/tr names"
```

---

### Task 2: Backend: şema, DTO, katmanlar ve endpoint

**Files:**
- Modify: `libraries/nestjs-libraries/src/database/prisma/schema.prisma:23`
- Create: `libraries/nestjs-libraries/src/dtos/settings/special-days.dto.ts`
- Modify: `libraries/nestjs-libraries/src/database/prisma/organizations/organization.repository.ts` (`updateShortlinkPreference`'ın hemen altı)
- Modify: `libraries/nestjs-libraries/src/database/prisma/organizations/organization.service.ts` (`updateShortlinkPreference`'ın hemen altı)
- Modify: `apps/backend/src/api/routes/settings.controller.ts` (import + `updateShortlinkPreference` metodunun altı)

**Interfaces:**
- Consumes: `SPECIAL_DAY_COUNTRIES`, `SPECIAL_DAY_COUNTRY_NONE` (Task 1).
- Produces: `GET /settings/special-days` ve `POST /settings/special-days`, ikisi de `{ specialDayCountries: string[] }` döner. `POST` gövdesi `{ specialDayCountries: string[] }`.

- [ ] **Step 1: Şemaya alanı ekle**

`schema.prisma` içinde `shortlink           ShortLinkPreference  @default(ASK)` satırının altına:

```prisma
  specialDayCountries String[]             @default([])
```

- [ ] **Step 2: Prisma client'ı üret**

Run: `pnpm run prisma-generate`
Expected: `Generated Prisma Client` çıktısı, hata yok. (Yerel DB varsa şema `pnpm run prisma-db-push` ile uygulanır. Canlıda uygulama başlangıcı zaten `db push` çalıştırıyor; varsayılanlı ekleme olduğu için mevcut satırlar bozulmaz.)

- [ ] **Step 3: DTO'yu yaz**

`libraries/nestjs-libraries/src/dtos/settings/special-days.dto.ts`:

```ts
import { ArrayUnique, IsArray, IsIn } from 'class-validator';
import {
  SPECIAL_DAY_COUNTRIES,
  SPECIAL_DAY_COUNTRY_NONE,
} from '@gitroom/nestjs-libraries/special-days/special.days';

export class SpecialDaysDto {
  @IsArray()
  @ArrayUnique()
  @IsIn([...SPECIAL_DAY_COUNTRIES, SPECIAL_DAY_COUNTRY_NONE], { each: true })
  specialDayCountries: string[];
}
```

- [ ] **Step 4: Repository metotlarını ekle**

`organization.repository.ts` içinde `createOrgForUser(userId: string, name: string) {` satırının hemen önüne:

```ts
  getSpecialDayCountries(orgId: string) {
    return this._organization.model.organization.findUnique({
      where: {
        id: orgId,
      },
      select: {
        specialDayCountries: true,
      },
    });
  }

  updateSpecialDayCountries(orgId: string, specialDayCountries: string[]) {
    return this._organization.model.organization.update({
      where: {
        id: orgId,
      },
      data: {
        specialDayCountries,
      },
      select: {
        specialDayCountries: true,
      },
    });
  }

```

- [ ] **Step 5: Service metotlarını ekle**

`organization.service.ts` içinde `createOrgForUser(userId: string, body: CreateOrganizationDto) {` satırının hemen önüne:

```ts
  getSpecialDayCountries(orgId: string) {
    return this._organizationRepository.getSpecialDayCountries(orgId);
  }

  updateSpecialDayCountries(orgId: string, specialDayCountries: string[]) {
    return this._organizationRepository.updateSpecialDayCountries(
      orgId,
      specialDayCountries
    );
  }

```

- [ ] **Step 6: Controller endpoint'lerini ekle**

`settings.controller.ts` içinde `ShortlinkPreferenceDto` import satırının altına:

```ts
import { SpecialDaysDto } from '@gitroom/nestjs-libraries/dtos/settings/special-days.dto';
```

`updateShortlinkPreference` metodunun kapanış `}`'inden sonra, `@Get('/ai-provider')` satırından önce:

```ts
  @Get('/special-days')
  async getSpecialDayCountries(@GetOrgFromRequest() org: Organization) {
    return this._organizationService.getSpecialDayCountries(org.id);
  }

  @Post('/special-days')
  @CheckPolicies([AuthorizationActions.Create, Sections.ADMIN])
  async updateSpecialDayCountries(
    @GetOrgFromRequest() org: Organization,
    @Body() body: SpecialDaysDto
  ) {
    return this._organizationService.updateSpecialDayCountries(
      org.id,
      body.specialDayCountries
    );
  }

```

- [ ] **Step 7: Tip kontrolü**

Run: `pnpm exec tsc --noEmit -p apps/backend/tsconfig.json 2>&1 | grep -E "special-days|settings.controller|organization\.(service|repository)"`
Expected: çıktı yok (bu dosyalarda hata yok). Repo genelinde önceden var olan hatalar çıkarsa yok sayılır, sadece bu dosyalarla ilgili satırlara bakılır.

- [ ] **Step 8: Commit (yalnız kullanıcı isterse)**

```bash
git add libraries/nestjs-libraries/src/database/prisma libraries/nestjs-libraries/src/dtos/settings/special-days.dto.ts apps/backend/src/api/routes/settings.controller.ts
git commit -m "feat(settings): add per-organization special day country setting"
```

---

### Task 3: Frontend: ülke ayarı bileşeni

**Files:**
- Create: `apps/frontend/src/components/settings/special-days-country.component.tsx`
- Modify: `apps/frontend/src/components/settings/global.settings.tsx`
- Modify: `libraries/react-shared-libraries/src/translation/locales/en/translation.json` (dosya sonu)
- Modify: `libraries/react-shared-libraries/src/translation/locales/tr/translation.json` (dosya sonu)

**Interfaces:**
- Consumes: `SPECIAL_DAY_COUNTRY_NONE`, `resolveSpecialDayCountries` (Task 1); `GET/POST /settings/special-days` (Task 2).
- Produces: `useSpecialDayCountries(): SWRResponse<{ specialDayCountries: string[] }>` (SWR anahtarı `'special-day-countries'`), Task 4 bunu kullanır.

- [ ] **Step 1: Bileşeni yaz**

`apps/frontend/src/components/settings/special-days-country.component.tsx`:

```tsx
'use client';

import React, { useCallback } from 'react';
import useSWR from 'swr';
import i18next from 'i18next';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { Select } from '@gitroom/react/form/select';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  resolveSpecialDayCountries,
  SPECIAL_DAY_COUNTRY_NONE,
} from '@gitroom/nestjs-libraries/special-days/special.days';

interface SpecialDayCountriesResponse {
  specialDayCountries: string[];
}

export const useSpecialDayCountries = () => {
  const fetch = useFetch();

  const load = useCallback(async () => {
    return (await fetch('/settings/special-days')).json();
  }, []);

  return useSWR<SpecialDayCountriesResponse>('special-day-countries', load, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    revalidateOnMount: true,
    refreshWhenHidden: false,
    refreshWhenOffline: false,
  });
};

const SpecialDaysCountryComponent = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const { data, isLoading, mutate } = useSpecialDayCountries();

  const value =
    resolveSpecialDayCountries(
      data?.specialDayCountries,
      i18next.resolvedLanguage
    )[0] || SPECIAL_DAY_COUNTRY_NONE;

  const handleChange = useCallback(
    async (event: React.ChangeEvent<HTMLSelectElement>) => {
      const specialDayCountries = [event.target.value];

      await fetch('/settings/special-days', {
        method: 'POST',
        body: JSON.stringify({ specialDayCountries }),
      });

      mutate({ specialDayCountries });
      toaster.show(t('settings_updated', 'Settings updated'), 'success');
    },
    [fetch, mutate, toaster, t]
  );

  if (isLoading) {
    return (
      <div className="my-[16px] mt-[16px] bg-sixth border-fifth border rounded-[4px] p-[24px]">
        <div className="animate-pulse">{t('loading', 'Loading...')}</div>
      </div>
    );
  }

  return (
    <div className="my-[16px] mt-[16px] bg-sixth border-fifth border rounded-[4px] p-[24px] flex flex-col gap-[24px]">
      <div className="mt-[4px]">{t('special_days_settings', 'Special Days')}</div>
      <div className="flex items-center justify-between gap-[24px]">
        <div className="flex flex-col flex-1">
          <div className="text-[14px]">
            {t('special_days_country', 'Country')}
          </div>
          <div className="text-[12px] text-textItemBlur">
            {t(
              'special_days_country_description',
              'Special days of this country are marked on the calendar, and you get a reminder when one is close.'
            )}
          </div>
        </div>
        <div className="w-[200px]">
          <Select
            name="specialDayCountry"
            label=""
            disableForm={true}
            hideErrors={true}
            value={value}
            onChange={handleChange}
          >
            <option value="TR">{t('special_day_country_tr', 'Türkiye')}</option>
            <option value="US">
              {t('special_day_country_us', 'United States')}
            </option>
            <option value={SPECIAL_DAY_COUNTRY_NONE}>
              {t('special_day_country_none', 'Off')}
            </option>
          </Select>
        </div>
      </div>
    </div>
  );
};

export default SpecialDaysCountryComponent;
```

- [ ] **Step 2: Ayarlar sayfasına ekle**

`apps/frontend/src/components/settings/global.settings.tsx`: `ShortlinkPreferenceComponent` import satırının altına

```tsx
import SpecialDaysCountryComponent from '@gitroom/frontend/components/settings/special-days-country.component';
```

ve JSX'te `<ShortlinkPreferenceComponent />` satırının altına

```tsx
      <SpecialDaysCountryComponent />
```

- [ ] **Step 3: `en` arayüz çevirilerini ekle**

`en/translation.json` içinde son anahtar artık `"special_day_cyber_monday": "Cyber Monday"`. Sonuna virgül ekle, altına:

```json
  "special_days_settings": "Special Days",
  "special_days_country": "Country",
  "special_days_country_description": "Special days of this country are marked on the calendar, and you get a reminder when one is close.",
  "special_day_country_tr": "Türkiye",
  "special_day_country_us": "United States",
  "special_day_country_none": "Off"
```

- [ ] **Step 4: `tr` arayüz çevirilerini ekle**

`tr/translation.json` içinde son anahtar `"special_day_cyber_monday": "Siber Pazartesi"`. Sonuna virgül ekle, altına:

```json
  "special_days_settings": "Özel Günler",
  "special_days_country": "Ülke",
  "special_days_country_description": "Bu ülkenin özel günleri takvimde işaretlenir, bir gün yaklaşınca hatırlatma görürsünüz.",
  "special_day_country_tr": "Türkiye",
  "special_day_country_us": "ABD",
  "special_day_country_none": "Kapalı"
```

- [ ] **Step 5: Tip ve lint kontrolü**

Run: `pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json 2>&1 | grep -E "special-days-country|global.settings"`
Expected: çıktı yok.

Run: `pnpm exec eslint apps/frontend/src/components/settings/special-days-country.component.tsx apps/frontend/src/components/settings/global.settings.tsx`
Expected: hata yok.

- [ ] **Step 6: Elle doğrula (yerel yığın çalışıyorsa)**

1. Ayarlar → Global Settings'te "Özel Günler" kartı görünür, Ülke seçimi dil `tr` iken `Türkiye` gelir.
2. `ABD`'yi seç, "Ayarlar Güncellendi" toast'u çıkar, sayfayı yenile, seçim `ABD` kalır.
3. `Kapalı`'yı seç, yenile, `Kapalı` kalır.

- [ ] **Step 7: Commit (yalnız kullanıcı isterse)**

```bash
git add apps/frontend/src/components/settings libraries/react-shared-libraries/src/translation/locales/en/translation.json libraries/react-shared-libraries/src/translation/locales/tr/translation.json
git commit -m "feat(settings): add special day country setting UI"
```

---

### Task 4: Takvim rozetleri (Ay, Hafta, Gün)

**Files:**
- Create: `apps/frontend/src/components/launches/helpers/use.special.days.ts`
- Modify: `apps/frontend/src/components/launches/calendar.tsx` (`DayView` 460, `WeekView` 559, `MonthView` 632, `CalendarColumn` 810)

**Interfaces:**
- Consumes: `useSpecialDayCountries` (Task 3), `getSpecialDaysForCountries`, `resolveSpecialDayCountries`, `SpecialDay` (Task 1).
- Produces:
  - `useSpecialDays(): { days: SpecialDay[]; byDate: Map<string, SpecialDay> }` (`byDate` anahtarı `YYYY-MM-DD`; ülke seçimi yüklenene kadar boş)
  - `useSpecialDayName(): (day: SpecialDay) => string`

- [ ] **Step 1: Hook dosyasını yaz**

`apps/frontend/src/components/launches/helpers/use.special.days.ts`:

```ts
'use client';

import { useCallback, useMemo } from 'react';
import i18next from 'i18next';
import { useSpecialDayCountries } from '@gitroom/frontend/components/settings/special-days-country.component';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  getSpecialDaysForCountries,
  resolveSpecialDayCountries,
  SpecialDay,
} from '@gitroom/nestjs-libraries/special-days/special.days';

// nothing is shown until the organization's setting is loaded, so the calendar
// never flashes a country that was only a guess from the language
export const useSpecialDays = () => {
  const { data } = useSpecialDayCountries();
  const language = i18next.resolvedLanguage;

  const days = useMemo(
    () =>
      data
        ? getSpecialDaysForCountries(
            resolveSpecialDayCountries(data.specialDayCountries, language)
          )
        : [],
    [data, language]
  );

  const byDate = useMemo(
    () => new Map(days.map((day) => [day.date, day])),
    [days]
  );

  return { days, byDate };
};

export const useSpecialDayName = () => {
  const t = useT();
  return useCallback(
    (day: SpecialDay) => t(`special_day_${day.key}`, day.key),
    [t]
  );
};
```

- [ ] **Step 2: `calendar.tsx` import'larını ekle**

`import { openEarlyAccessModal } from '@gitroom/frontend/components/early-access/early-access.modal';` satırının altına:

```tsx
import {
  useSpecialDayName,
  useSpecialDays,
} from '@gitroom/frontend/components/launches/helpers/use.special.days';
import { SpecialDay } from '@gitroom/nestjs-libraries/special-days/special.days';
```

- [ ] **Step 3: `MonthView`'dan günü `CalendarColumn`'a geçir**

`MonthView` içinde `const t = useT();` satırının altına:

```tsx
  const { byDate } = useSpecialDays();
```

ve `<CalendarColumn getDate={newDayjs(date.day).endOf('day')} randomHour={true} />` çağrısını şu hale getir:

```tsx
              <CalendarColumn
                getDate={newDayjs(date.day).endOf('day')}
                randomHour={true}
                specialDay={byDate.get(date.day.format('YYYY-MM-DD'))}
              />
```

- [ ] **Step 4: `CalendarColumn` prop'unu ve ay rozetini ekle**

`CalendarColumn` tanımında:

```tsx
export const CalendarColumn: FC<{
  getDate: dayjs.Dayjs;
  randomHour?: boolean;
  specialDay?: SpecialDay;
}> = memo((props) => {
  const t = useT();

  const { getDate, randomHour, specialDay } = props;
  const specialDayName = useSpecialDayName();
```

(Mevcut `const { getDate, randomHour } = props;` satırı `specialDay` ile genişler; `specialDayName` hemen altına eklenir.)

`CalendarColumn`'un dönüş JSX'inde, gün numarasını çizen `{display === 'month' && ( <div className={clsx('pt-[3px] text-[14px] ...` bloğunun kapanış `)}`'inden sonra ve `<div className={clsx('relative flex flex-col flex-1 text-white ...` satırından önce:

```tsx
      {display === 'month' && specialDay && (
        <>
          <div
            className="px-[4px] pb-[2px] text-[11px] leading-[14px] text-newTableTextFocused truncate text-center mobile:hidden"
            data-tooltip-id="tooltip"
            data-tooltip-content={specialDayName(specialDay)}
          >
            {specialDayName(specialDay)}
          </div>
          <div
            className="hidden mobile:block w-[6px] h-[6px] mx-auto rounded-full bg-newTableTextFocused"
            data-tooltip-id="tooltip"
            data-tooltip-content={specialDayName(specialDay)}
          />
        </>
      )}
```

- [ ] **Step 5: Hafta görünümü başlığına satırı ekle**

`WeekView` içinde `const t = useT();` altına:

```tsx
  const { byDate } = useSpecialDays();
  const specialDayName = useSpecialDayName();
```

Başlık `localizedDays.map((day, index) => (` bloğunda, `const specialDay = ...` için map callback'ini bloklu gövdeye çevir ve içeriği şöyle yaz:

```tsx
          {localizedDays.map((day, index) => {
            const specialDay = byDate.get(day.date.format('YYYY-MM-DD'));
            return (
              <div
                key={day.name}
                className={clsx(
                  'p-2 text-center bg-newTableHeader flex justify-center items-center flex-col h-[62px] rounded-[8px] sticky top-0 z-[20]',
                  specialDay && 'leading-[16px]'
                )}
              >
                <div className="text-[14px] font-[500] text-newTableText">
                  {day.name}
                </div>
                <div
                  className={clsx(
                    'text-[14px] font-[600] flex items-center justify-center gap-[6px]',
                    day.day === newDayjs().format('L') &&
                      'text-newTableTextFocused'
                  )}
                >
                  {day.day === newDayjs().format('L') && (
                    <div className="w-[6px] h-[6px] bg-newTableTextFocused rounded-full" />
                  )}
                  {day.day}
                </div>
                {specialDay && (
                  <div
                    className="w-full truncate text-[11px] leading-[13px] text-newTableTextFocused"
                    data-tooltip-id="tooltip"
                    data-tooltip-content={specialDayName(specialDay)}
                  >
                    {specialDayName(specialDay)}
                  </div>
                )}
              </div>
            );
          })}
```

(Başlık yüksekliği 62px sabit kalır; özel gün olan başlıkta iki satırın satır yüksekliği 16px'e iner, böylece üç satır 46px içine sığar ve `WeekNowLine` konumlandırması etkilenmez.)

- [ ] **Step 6: Gün görünümüne satırı ekle**

`DayView` içinde `const { integrations, posts, postDates, startDate } = calendar;` altına:

```tsx
  const { byDate } = useSpecialDays();
  const specialDayName = useSpecialDayName();
  const specialDay = byDate.get(newDayjs(startDate).format('YYYY-MM-DD'));
```

`<div className="absolute start-0 top-0 w-full h-full flex flex-col overflow-auto scrollbar scrollbar-thumb-fifth scrollbar-track-newBgColor">` satırının hemen altına, `{options.map(` öncesine:

```tsx
        {specialDay && (
          <div className="text-center text-[13px] text-newTableTextFocused pb-[10px] shrink-0">
            {specialDayName(specialDay)}
          </div>
        )}
```

- [ ] **Step 7: Tip ve lint kontrolü**

Run: `pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json 2>&1 | grep -E "calendar.tsx|use.special.days"`
Expected: çıktı yok.

Run: `pnpm exec eslint apps/frontend/src/components/launches/calendar.tsx apps/frontend/src/components/launches/helpers/use.special.days.ts`
Expected: yeni hata yok.

- [ ] **Step 8: Elle doğrula (yerel yığın çalışıyorsa, dil `tr`, ülke Türkiye)**

1. Takvim → Ay görünümünde 2027 Mart'a git: 8 Mart'ta "Dünya Kadınlar Günü", 9 Mart'ta "Ramazan Bayramı" etiketi görünür. Etiket uzunsa kesilir, üstüne gelince tooltip tam adı gösterir.
2. Pencereyi telefon genişliğine daralt: etiketler yerine 6px nokta görünür, tooltip adı gösterir.
3. Hafta görünümünde 8 Mart haftasını aç: gün başlığında üçüncü satır olarak ad görünür, başlık yüksekliği değişmez, "şimdi" çizgisi kaymaz.
4. Gün görünümünde 9 Mart'ı aç: slotların üstünde "Ramazan Bayramı" satırı görünür.
5. Ayarlardan ülkeyi `Kapalı` yap, takvimi yenile: hiçbir rozet görünmez. `ABD`'ye al: Mayıs 2027'de "Mother's Day" tarafı `Anneler Günü` olarak (tr dili) görünür, 8 Mart görünmez.

- [ ] **Step 9: Commit (yalnız kullanıcı isterse)**

```bash
git add apps/frontend/src/components/launches
git commit -m "feat(calendar): mark special days in month, week and day views"
```

---

### Task 5: Geri sayım banner'ı ve `useAddPostModal` çıkarımı

**Files:**
- Modify: `apps/frontend/src/components/launches/calendar.tsx` (`CalendarColumn` içindeki `addModal` → dışa aktarılan hook)
- Create: `apps/frontend/src/components/launches/special.day.banner.tsx`
- Modify: `apps/frontend/src/components/launches/launches.component.tsx` (`<Filters />` satırı)
- Modify: `libraries/react-shared-libraries/src/translation/locales/en/translation.json`, `.../tr/translation.json` (dosya sonu)

**Interfaces:**
- Consumes: `useSpecialDays`, `useSpecialDayName` (Task 4); `getUpcomingSpecialDay`, `UpcomingSpecialDay`, `SpecialDay` (Task 1); `useNow`, `useCalendar` (`calendar.context.tsx`).
- Produces: `useAddPostModal(getDate: dayjs.Dayjs, randomHour?: boolean): () => Promise<void>` (`calendar.tsx`'ten export), hücre tıklamasındaki ile aynı "yeni post" modalını açar.

- [ ] **Step 1: `addModal` gövdesini `useAddPostModal` hook'una taşı**

`calendar.tsx` içinde `CalendarColumn` tanımından hemen önce (`export const CalendarColumn` satırının üstüne) şu hook'u ekle. Gövde, `CalendarColumn` içindeki `const addModal = useCallback(async () => { ... }, [integrations, getDate, sets, signature, maxScheduleDays]);` bloğunun birebir kopyasıdır:

```tsx
export const useAddPostModal = (
  getDate: dayjs.Dayjs,
  randomHour?: boolean
) => {
  const t = useT();
  const user = useUser();
  const modal = useModals();
  const { integrations, sets, signature, reloadCalendarView } = useCalendar();
  const maxScheduleDays = user?.tier?.max_schedule_days;

  return useCallback(async () => {
    if (
      maxScheduleDays &&
      getDate
        .startOf('day')
        .isAfter(newDayjs().add(maxScheduleDays, 'day').startOf('day'))
    ) {
      openEarlyAccessModal({ trigger_source: 'post_limit' });
      return;
    }

    const set: any = !sets.length
      ? undefined
      : await new Promise((resolve) => {
          modal.openModal({
            title: t('select_set', 'Select a Set'),
            closeOnClickOutside: true,
            askClose: false,
            closeOnEscape: true,
            withCloseButton: true,
            onClose: () => resolve('exit'),
            children: (
              <SetSelectionModal
                sets={sets}
                onSelect={(selectedSet) => {
                  resolve(selectedSet);
                  modal.closeAll();
                }}
                onContinueWithoutSet={() => {
                  resolve(undefined);
                  modal.closeAll();
                }}
              />
            ),
          });
        });

    if (set === 'exit') return;

    modal.openModal({
      id: 'add-edit-modal',
      closeOnClickOutside: false,
      removeLayout: true,
      closeOnEscape: false,
      withCloseButton: false,
      askClose: true,
      fullScreen: true,
      classNames: {
        modal: 'w-[100%] max-w-[1400px] text-textColor',
      },
      children: (
        <AddEditModal
          allIntegrations={integrations.map((p) => ({
            ...p,
          }))}
          integrations={integrations.slice(0).map((p) => ({
            ...p,
          }))}
          mutate={reloadCalendarView}
          {...(signature?.id && !set
            ? {
                onlyValues: [
                  {
                    content: '\n' + signature.content,
                  },
                ],
              }
            : {})}
          date={
            randomHour
              ? getDate.hour(Math.floor(Math.random() * 24))
              : getDate.format('YYYY-MM-DDTHH:mm:ss') ===
                newDayjs().startOf('hour').format('YYYY-MM-DDTHH:mm:ss')
              ? newDayjs().add(10, 'minute')
              : getDate
          }
          {...(set?.content ? { set: JSON.parse(set.content) } : {})}
          reopenModal={() => ({})}
        />
      ),
      size: '80%',
    });
  }, [integrations, getDate, sets, signature, maxScheduleDays, randomHour]);
};
```

`CalendarColumn` içinde eski `const addModal = useCallback(async () => { ... }, [integrations, getDate, sets, signature, maxScheduleDays]);` bloğunun tamamını sil ve yerine şunu yaz:

```tsx
  const addModal = useAddPostModal(getDate, randomHour);
```

`CalendarColumn`'daki `useCalendar()` yapısöküm listesinden artık kullanılmayan `sets` ve `signature`'ı çıkar. (`integrations`, `reloadCalendarView`, `posts`, `postDates`, `changeDate`, `display`, `loading`, `currentHour` hâlâ kullanılıyor.)

- [ ] **Step 2: Çıkarımın davranışı bozmadığını doğrula**

Run: `pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json 2>&1 | grep -E "calendar.tsx"`
Expected: çıktı yok.

Run: `pnpm exec eslint apps/frontend/src/components/launches/calendar.tsx`
Expected: `sets`/`signature` ile ilgili `no-unused-vars` uyarısı yok.

Elle: takvimde boş bir hücreye tıkla, "yeni post" modalı eskisi gibi açılır (set varsa önce set seçimi çıkar). Bu adım banner'dan önce yapılır ki regresyon varsa banner'a bağlanmasın.

- [ ] **Step 3: Banner bileşenini yaz**

`apps/frontend/src/components/launches/special.day.banner.tsx`:

```tsx
'use client';

import { FC, useCallback, useMemo } from 'react';
import useCookie from 'react-use-cookie';
import { Button } from '@gitroom/react/form/button';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  useCalendar,
  useNow,
} from '@gitroom/frontend/components/launches/calendar.context';
import { useAddPostModal } from '@gitroom/frontend/components/launches/calendar';
import {
  useSpecialDayName,
  useSpecialDays,
} from '@gitroom/frontend/components/launches/helpers/use.special.days';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import { CalendarIcon, CloseIcon } from '@gitroom/frontend/components/ui/icons';
import {
  getUpcomingSpecialDay,
  SpecialDay,
  UpcomingSpecialDay,
} from '@gitroom/nestjs-libraries/special-days/special.days';

const dismissId = (day: SpecialDay) => `${day.key}:${day.date}`;

const SpecialDayBannerContent: FC<{
  upcoming: UpcomingSpecialDay;
  onDismiss: () => void;
}> = ({ upcoming, onDismiss }) => {
  const t = useT();
  const { integrations } = useCalendar();
  const specialDayName = useSpecialDayName();
  // same call the month view makes for a day cell, so the modal opens the same way
  const addModal = useAddPostModal(
    newDayjs(upcoming.day.date).endOf('day'),
    true
  );

  const name = specialDayName(upcoming.day);
  const params = { name, interpolation: { escapeValue: false } };
  const message =
    upcoming.daysLeft === 0
      ? t('special_day_today', '{{name}}: today', params)
      : upcoming.daysLeft === 1
      ? t('special_day_tomorrow', '{{name}}: tomorrow', params)
      : t('special_day_days_left', '{{name}}: {{days}} days left', {
          ...params,
          days: upcoming.daysLeft,
        });

  return (
    <div className="mb-[12px] flex items-center gap-[12px] rounded-[12px] border border-newBorder bg-newBgColorInner px-[16px] py-[10px] text-[14px] text-newTextColor mobile:flex-wrap">
      <CalendarIcon className="shrink-0 text-newTableTextFocused" />
      <div className="flex-1 min-w-0">{message}</div>
      {integrations.length > 0 && (
        <Button type="button" onClick={addModal}>
          {t('special_day_prepare_post', 'Prepare a post')}
        </Button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t('special_day_dismiss', 'Dismiss')}
        className="shrink-0 text-textItemBlur hover:text-newTextColor"
      >
        <CloseIcon size={16} />
      </button>
    </div>
  );
};

export const SpecialDayBanner: FC = () => {
  const { days } = useSpecialDays();
  const [dismissed, setDismissed] = useCookie('specialDaysDismissed', '');
  // hourly clock, so the banner also moves on when the day changes while open
  const today = useNow('hour').format('YYYY-MM-DD');

  const dismissedIds = useMemo(
    () => dismissed.split(',').filter(Boolean),
    [dismissed]
  );

  const upcoming = useMemo(
    () =>
      getUpcomingSpecialDay(
        days.filter((day) => !dismissedIds.includes(dismissId(day))),
        today
      ),
    [days, dismissedIds, today]
  );

  const onDismiss = useCallback(() => {
    if (!upcoming) {
      return;
    }
    setDismissed([...dismissedIds, dismissId(upcoming.day)].join(','), {
      days: 400,
    });
  }, [upcoming, dismissedIds, setDismissed]);

  if (!upcoming) {
    return null;
  }

  return <SpecialDayBannerContent upcoming={upcoming} onDismiss={onDismiss} />;
};
```

- [ ] **Step 4: Banner'ı takvim sayfasına koy**

`launches.component.tsx` import bloğuna (`import { Filters } from ...` satırının altına):

```tsx
import { SpecialDayBanner } from '@gitroom/frontend/components/launches/special.day.banner';
```

ve `<Filters />` satırının hemen üstüne:

```tsx
          <SpecialDayBanner />
```

- [ ] **Step 5: `en` banner çevirilerini ekle**

`en/translation.json` son anahtarı `"special_day_country_none": "Off"`. Virgül ekle, altına:

```json
  "special_day_today": "{{name}}: today",
  "special_day_tomorrow": "{{name}}: tomorrow",
  "special_day_days_left": "{{name}}: {{days}} days left",
  "special_day_prepare_post": "Prepare a post",
  "special_day_dismiss": "Dismiss"
```

- [ ] **Step 6: `tr` banner çevirilerini ekle**

`tr/translation.json` son anahtarı `"special_day_country_none": "Kapalı"`. Virgül ekle, altına:

```json
  "special_day_today": "{{name}}: bugün",
  "special_day_tomorrow": "{{name}}: yarın",
  "special_day_days_left": "{{name}}: {{days}} gün kaldı",
  "special_day_prepare_post": "Post hazırla",
  "special_day_dismiss": "Kapat"
```

(Mesaj biçimi bilerek `Ad: N gün kaldı`: Türkçede "Anneler Günü'ne" / "Kurban Bayramı'na" gibi ünlü uyumlu ek her ad için doğru üretilemez.)

- [ ] **Step 7: Tip ve lint kontrolü**

Run: `pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json 2>&1 | grep -E "special.day.banner|launches.component|calendar.tsx"`
Expected: çıktı yok. (`useCookie`'nin ikinci argümanı `{ days }` tip hatası verirse, `react-use-cookie` tip tanımına bakıp seçenek adını ona göre düzelt; mevcut kullanım `launches.component.tsx:577` yalnız okuma/yazma yapıyor.)

Run: `pnpm exec eslint apps/frontend/src/components/launches/special.day.banner.tsx apps/frontend/src/components/launches/launches.component.tsx`
Expected: yeni hata yok.

- [ ] **Step 8: Elle doğrula (yerel yığın çalışıyorsa, dil `tr`, ülke Türkiye)**

Gerçek verideki en yakın gün 2026-12-31, yani bugün (2026-12-11) banner görünmez, bu doğru davranış. Banner'ı görmek için `special.days.ts`'in listesine geçici bir kayıt ekle: `{ key: 'new_year', date: '<bugünden 2 gün sonrası, YYYY-MM-DD>', countries: ['TR'] }`. Doğrulama bitince bu kaydı sil.

1. Takvim sayfasında filtre çubuğunun üstünde "Yılbaşı: 2 gün kaldı" bandı görünür.
2. `Post hazırla`'ya tıkla: yeni post modalı özel günün tarihiyle (saat rastgele) açılır. Kanal yoksa buton görünmez.
3. `✕`'e tıkla: banner kaybolur, sayfayı yenile, geri gelmez (`specialDaysDismissed` çerezi).
4. Geçici kaydı bugüne (`daysLeft` 0) ve yarına çek: metin "Yılbaşı: bugün" / "Yılbaşı: yarın" olur.
5. Ayarlarda ülkeyi `Kapalı` yap: banner çıkmaz.
6. Geçici kaydı geri al.

- [ ] **Step 9: Commit (yalnız kullanıcı isterse)**

```bash
git add apps/frontend/src/components/launches libraries/react-shared-libraries/src/translation/locales/en/translation.json libraries/react-shared-libraries/src/translation/locales/tr/translation.json
git commit -m "feat(calendar): add special day countdown banner"
```

---

### Task 6: Bütünsel doğrulama ve tutarlılık incelemesi

**Files:** yeni dosya yok.

- [ ] **Step 1: Tüm testleri çalıştır**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: `Tests  15 passed`.

- [ ] **Step 2: Tip ve lint kontrolünü bütün değişen dosyalarda çalıştır (kökten)**

Run: `pnpm exec eslint libraries/nestjs-libraries/src/special-days libraries/nestjs-libraries/src/dtos/settings/special-days.dto.ts apps/backend/src/api/routes/settings.controller.ts apps/frontend/src/components/settings apps/frontend/src/components/launches`
Expected: yeni hata yok (önceden var olanlar `git stash` ile karşılaştırılarak ayrılır).

- [ ] **Step 3: Mevcut kullanıcıları etkileyen değişiklikleri kontrol et**

Run: `git diff --stat` ve `git diff libraries/nestjs-libraries/src/database/prisma/schema.prisma`
Expected: şemada yalnız `specialDayCountries String[] @default([])` eklenmiş, başka alan değişmemiş. `/user/self` ve ortak `select`'lerde değişiklik yok.

- [ ] **Step 4: Tutarlılık incelemesi (CLAUDE.md zorunluluğu)**

Bir `code-reviewer` ajanı çalıştır. Görev metni: "Şu yeni/değişen dosyaları projedeki emsal dosyalarla karşılaştır ve garip kalıpları listele: `special-days-country.component.tsx` ↔ `shortlink-preference.component.tsx`; `special.day.banner.tsx`, `use.special.days.ts`, `useAddPostModal` ↔ `launches/helpers/*` ve `calendar.tsx`; backend `/settings/special-days` ↔ `/settings/shortlink`. Özellikle kontrol et: SWR hook'ları ayrı hook'ta mı, `Organization` yazması `select` kullanıyor mu, tailwind sınıfları mevcut bileşenlerle uyumlu mu, jenerik kod kuralı (sağlayıcıya özel mantık yok) ihlal ediliyor mu."

Bulguları düzelt.

- [ ] **Step 5: Tarayıcıda genel kontrol**

Yerel yığın ayakta ise `preview_start` ile frontend'i aç, ardından Task 3, 4 ve 5'teki elle doğrulama listelerini sırayla uygula. Konsolda ve ağ sekmesinde `/settings/special-days` isteği tek kez (SWR tekilleştirir) ve 200 dönmeli, konsol hatası olmamalı.

- [ ] **Step 6: PR açılacaksa**

PR açıklaması `.github/PULL_REQUEST_TEMPLATE.md` şablonunu izler: `# What kind of change does this PR introduce?` bölümü bölge (backend `settings` endpoint, frontend takvim ve ayarlar), ana dosyalar (`special.days.ts`, `settings.controller.ts`, `special.day.banner.tsx`) ve sabit kalanları (`/user/self`, workflow'lar) açıkça yazar. `# QA` bölümü Task 3, 4 ve 5'teki numaralı elle doğrulama adımlarını `1. [ ]` biçiminde taşır.

---

## Self-Review

**Spec kapsamı:**
- Veri (statik dosya, 2026 kalan + 2027, i18n anahtarları, doğrulama testi): Task 1.
- Ülke ayarı backend (şema, DTO `@IsIn`, controller, service, repository `select`, `/user/self` dokunulmaz): Task 2.
- Ülke ayarı frontend (tek seçim, TR/ABD/Kapalı, dilden tahmin, SWR hook): Task 3. `NONE` ve dil tahmini `resolveSpecialDayCountries` ile Task 1'de test edilir.
- Rozet Ay / Hafta / Gün, telefonda nokta, liste görünümü değişmez: Task 4.
- Banner 0–3 gün, en yakın tek banner, `✕` hatırlama, `Post hazırla` mevcut mekanizma, ülke yoksa gizli: Task 5. En yakın tek banner `getUpcomingSpecialDay` ile, kapatılanlar önce süzülür.
- Hata durumları (SWR hatası/yok → gizli): `useSpecialDays` veri yokken boş döner, banner `null` döner. Desteklenmeyen kod DTO'da reddedilir. Veride olmayan yıl boş döner.
- Test: veri dosyası ve gün farkı Task 1'de. Spec'teki "farklı zaman dilimleri" gün farkını saf fonksiyona string olarak geçirerek çözülür: `today` değeri çağıran tarafta `newDayjs()` (kullanıcının zaman dilimi) ile üretilir (`special.day.banner.tsx`), fonksiyonun kendisi saat dilimi bilmez.

**Spec'ten bilinçli sapmalar (spec'te güncellendi):** test aracı jest yerine vitest (`pnpm test` çalışmıyor), çeviriler 16 dil yerine `en` + `tr` (diğerleri İngilizceye düşer), "tekrar eden `key` yok" yerine "aynı tarihte tekrar eden `key` yok" (anahtar her yıl tekrar eder).

**Placeholder taraması:** yok. Tüm kod adımlarında tam kod var.

**Tip tutarlılığı:** `SpecialDay`, `UpcomingSpecialDay`, `getUpcomingSpecialDay`, `resolveSpecialDayCountries`, `useSpecialDayCountries`, `useSpecialDays` (`days`, `byDate`), `useSpecialDayName`, `useAddPostModal(getDate, randomHour)` isimleri ve imzaları task'lar arasında aynı.
