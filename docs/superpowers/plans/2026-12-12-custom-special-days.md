# Kendi Özel Günlerim Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Her organizasyon kendi özel günlerini (tek tarih, isteğe bağlı "her yıl tekrarla") Ayarlar > Özel Günler kartından ekleyip silebilsin. Bu günler takvimde ve geri sayım banner'ında hazır günlerle aynı şekilde görünsün.

**Architecture:** Yeni `CustomSpecialDay` Prisma modeli, `Signatures` ile aynı katman kalıbıyla sunulur (DTO → Controller → Service → Repository, route `/custom-special-days`). Tekrarlı günleri yıllara açan saf fonksiyon mevcut `special.days.ts` içine girer. Frontend'de kendi SWR hook'u olan ayar bileşeni mevcut kartın içine yerleşir, `useSpecialDays` hook'u özel günleri hazır günlerin önüne ekler. Rozet ve banner kodu değişmez.

**Tech Stack:** NestJS + Prisma 6.5 (`prisma db push`), class-validator, Next/React + SWR + react-hook-form + yup + Tailwind 3, vitest 4.

**Spec:** [docs/superpowers/specs/2026-12-12-custom-special-days-design.md](../specs/2026-12-12-custom-special-days-design.md)

## Global Constraints

- Sadece `pnpm` kullanılır. Yeni npm bağımlılığı eklenmez.
- Backend katmanları atlanmaz: DTO → Controller → Service → Repository. Ham SQL yok, sadece Prisma.
- Repository'nin her sorgusu `select` ile yalnız `id`, `name`, `date`, `repeatYearly` döner. Ham satır dönmez.
- Silme soft delete: `deletedAt` set edilir. Her sorgu `organizationId` ile sınırlıdır.
- Şema değişikliği yalnız ekleme (yeni tablo ve `Organization` üstünde ilişki alanı). Mevcut sütun ve satırlara dokunulmaz. Migration klasörü yok, `prisma db push` kullanılır.
- Workflow ve activity dosyaları değişmez. `/user/self`, public API, MCP ve webhook'lar etkilenmez.
- Her SWR kendi hook'unda, `rules-of-hooks`'a uygun, `eslint-disable` yok.
- `--color-custom*` sınıfları kullanılmaz (`text-textItemBlur`, `border-newBorder`, `text-newTextColor` gibi güncel sınıflar).
- Çeviri anahtarları `libraries/react-shared-libraries/src/translation/locales/{en,tr}/translation.json` dosyalarının sonuna eklenir. Diğer diller İngilizceye düşer (`fallbackLng: 'en'`). Özel gün adları çeviriye girmez.
- `t()` ile kullanıcı metni (gün adı) geçirirken `interpolation: { escapeValue: false }` verilir, aksi halde i18next `'` işaretini `&#39;` yapar.
- Testler vitest ile çalışır: `pnpm exec vitest run <yol>`. `pnpm test` (jest) bozuk, bu planın konusu değil.
- Yeni dosya yalnız gerekliyse açılır. Mantık mevcut `special.days.ts` içine girer, yeni "algoritma dosyası" yok.
- Kod, commit mesajı ve PR metni İngilizce. Spec ve plan Türkçe.
- Her task sonunda bir commit atılır (kullanıcı onayladı). Commit mesajı sonuna `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` eklenir. **Push yok, PR yok**: kullanıcı ayrıca söylemeden dalın dışına çıkılmaz.
- Dal: `feat/custom-special-days` (`origin/main`'den açıldı). `brag-output/` ve `.superpowers/` asla commit edilmez.

## Dosya Haritası

| Dosya | Durum | Sorumluluk |
|---|---|---|
| `libraries/nestjs-libraries/src/special-days/special.days.ts` | Değişir | `SpecialDay.name?`, `CustomSpecialDayEntry`, `expandCustomSpecialDays` |
| `libraries/nestjs-libraries/src/special-days/special.days.test.ts` | Değişir | Açma fonksiyonu testleri |
| `libraries/nestjs-libraries/src/database/prisma/schema.prisma` | Değişir | `CustomSpecialDay` modeli, `Organization.customSpecialDays` |
| `libraries/nestjs-libraries/src/dtos/special-days/custom.special.day.dto.ts` | Yeni | İstek doğrulama |
| `libraries/nestjs-libraries/src/dtos/special-days/custom.special.day.dto.test.ts` | Yeni | DTO doğrulama testleri |
| `libraries/nestjs-libraries/src/database/prisma/custom-special-days/custom.special.day.repository.ts` | Yeni | Okuma, sayma, ekleme, soft delete |
| `libraries/nestjs-libraries/src/database/prisma/custom-special-days/custom.special.day.service.ts` | Yeni | Delegasyon ve 100 kayıt sınırı |
| `libraries/nestjs-libraries/src/database/prisma/database.module.ts` | Değişir | Repository ve service kaydı |
| `apps/backend/src/api/routes/custom.special.days.controller.ts` | Yeni | `GET/POST/DELETE /custom-special-days` |
| `apps/backend/src/api/api.module.ts` | Değişir | Controller kaydı |
| `apps/frontend/src/components/settings/custom-special-days.component.tsx` | Yeni | `useCustomSpecialDays` SWR hook'u, liste, ekleme modalı |
| `apps/frontend/src/components/settings/special-days-country.component.tsx` | Değişir | Özel gün bölümünü karta yerleştirir |
| `apps/frontend/src/components/launches/helpers/use.special.days.ts` | Değişir | Özel günleri `days` ve `byDate` içine katar, `useSpecialDayName` |
| `libraries/react-shared-libraries/src/translation/locales/{en,tr}/translation.json` | Değişir | Arayüz metinleri |

---

### Task 1: `SpecialDay.name` ve `expandCustomSpecialDays`

**Files:**
- Modify: `libraries/nestjs-libraries/src/special-days/special.days.ts`
- Test: `libraries/nestjs-libraries/src/special-days/special.days.test.ts`

**Interfaces:**
- Produces (sonraki task'lar bunlara dayanır):
  - `SpecialDay` tipine `name?: string` eklenir (özel günde dolu, hazır günde yok).
  - `interface CustomSpecialDayEntry { id: string; name: string; date: string; repeatYearly: boolean }`
  - `expandCustomSpecialDays(custom: CustomSpecialDayEntry[], fromYear: number, toYear: number): SpecialDay[]`. Çıktı günü: `{ key: 'custom:<id>', name, date, countries: [] }`.

- [ ] **Step 1: Başarısız testleri yaz**

`special.days.test.ts` başındaki import bloğunu şununla değiştir:

```ts
import {
  CustomSpecialDayEntry,
  SPECIAL_DAY_COUNTRIES,
  SpecialDay,
  daysUntil,
  expandCustomSpecialDays,
  getSpecialDaysForCountries,
  getUpcomingSpecialDay,
  resolveSpecialDayCountries,
  specialDays,
} from './special.days';
```

Dosyanın sonuna ekle:

```ts
describe('expandCustomSpecialDays', () => {
  const entry = (
    overrides: Partial<CustomSpecialDayEntry> = {}
  ): CustomSpecialDayEntry => ({
    id: 'a1',
    name: 'Launch week',
    date: '2026-03-10',
    repeatYearly: false,
    ...overrides,
  });
  const dates = (days: SpecialDay[]) => days.map((day) => day.date);

  it('keeps a one-off day as is, even outside the year range', () => {
    expect(
      expandCustomSpecialDays([entry({ date: '2020-03-10' })], 2026, 2029)
    ).toEqual([
      {
        key: 'custom:a1',
        name: 'Launch week',
        date: '2020-03-10',
        countries: [],
      },
    ]);
  });

  it('repeats from the entered year up to the last year of the range', () => {
    expect(
      dates(expandCustomSpecialDays([entry({ repeatYearly: true })], 2025, 2029))
    ).toEqual(['2026-03-10', '2027-03-10', '2028-03-10', '2029-03-10']);
  });

  it('starts at the first year of the range when entered earlier', () => {
    expect(
      dates(
        expandCustomSpecialDays(
          [entry({ date: '2020-03-10', repeatYearly: true })],
          2025,
          2027
        )
      )
    ).toEqual(['2025-03-10', '2026-03-10', '2027-03-10']);
  });

  it('returns nothing when the range ends before the first year', () => {
    expect(
      expandCustomSpecialDays(
        [entry({ date: '2030-03-10', repeatYearly: true })],
        2025,
        2029
      )
    ).toEqual([]);
  });

  it('repeats 29 February only in leap years', () => {
    expect(
      dates(
        expandCustomSpecialDays(
          [entry({ date: '2024-02-29', repeatYearly: true })],
          2024,
          2029
        )
      )
    ).toEqual(['2024-02-29', '2028-02-29']);
  });

  it('gives every year of a repeating day its own dismiss id', () => {
    const ids = expandCustomSpecialDays(
      [entry({ repeatYearly: true })],
      2026,
      2029
    ).map((day) => `${day.key}:${day.date}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives each custom day its own key', () => {
    const keys = expandCustomSpecialDays(
      [entry(), entry({ id: 'b2', date: '2026-04-01' })],
      2026,
      2026
    ).map((day) => day.key);
    expect(keys).toEqual(['custom:a1', 'custom:b2']);
  });

  it('returns nothing for an empty list', () => {
    expect(expandCustomSpecialDays([], 2026, 2029)).toEqual([]);
  });

  it('puts the first listed day first when two days share a date', () => {
    const own = expandCustomSpecialDays(
      [entry({ date: '2026-12-25' })],
      2026,
      2026
    );
    const builtIn: SpecialDay[] = [
      { key: 'christmas', date: '2026-12-25', countries: ['US'] },
    ];
    expect(
      getUpcomingSpecialDay([...own, ...builtIn], '2026-12-24')?.day.key
    ).toBe('custom:a1');
  });
});
```

- [ ] **Step 2: Testin başarısız olduğunu doğrula**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: yeni `expandCustomSpecialDays` testleri FAIL (`expandCustomSpecialDays is not a function`), eski 15 test PASS.

- [ ] **Step 3: Uygula**

`special.days.ts` içinde `SpecialDay` arayüzünü şu hale getir:

```ts
export interface SpecialDay {
  key: string;
  date: string;
  countries: string[];
  // only set for an organization's own days, the name is shown as written
  name?: string;
}

export interface CustomSpecialDayEntry {
  id: string;
  name: string;
  date: string;
  repeatYearly: boolean;
}
```

Dosyanın sonuna (`getUpcomingSpecialDay`'in altına) ekle:

```ts
// a repeating day starts in the year it was entered and ends at toYear, so a
// date entered for 2027 never shows up in 2026; the key stays the same and
// the date changes, which keeps the dismiss id (key:date) unique per year
export const expandCustomSpecialDays = (
  custom: CustomSpecialDayEntry[],
  fromYear: number,
  toYear: number
): SpecialDay[] =>
  custom.flatMap((entry) => {
    const toDay = (date: string): SpecialDay => ({
      key: `custom:${entry.id}`,
      name: entry.name,
      date,
      countries: [],
    });

    if (!entry.repeatYearly) {
      return [toDay(entry.date)];
    }

    const [firstYear, month, day] = entry.date.split('-').map(Number);
    const days: SpecialDay[] = [];
    for (let year = Math.max(fromYear, firstYear); year <= toYear; year++) {
      // 29 February does not exist in most years, Date.UTC rolls it into March
      const probe = new Date(Date.UTC(year, month - 1, day));
      if (probe.getUTCMonth() === month - 1) {
        days.push(toDay(`${year}-${entry.date.slice(5)}`));
      }
    }
    return days;
  });
```

- [ ] **Step 4: Testlerin geçtiğini doğrula**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: tüm testler PASS (15 eski + 9 yeni = 24).

- [ ] **Step 5: Commit**

```bash
git add libraries/nestjs-libraries/src/special-days/special.days.ts libraries/nestjs-libraries/src/special-days/special.days.test.ts
git commit -m "feat(calendar): add custom special day expansion"
```
(mesaj sonuna `Co-Authored-By` satırı eklenir)

---

### Task 2: Backend: şema, DTO, katmanlar ve endpoint

**Files:**
- Modify: `libraries/nestjs-libraries/src/database/prisma/schema.prisma`
- Create: `libraries/nestjs-libraries/src/dtos/special-days/custom.special.day.dto.ts`
- Create: `libraries/nestjs-libraries/src/dtos/special-days/custom.special.day.dto.test.ts`
- Create: `libraries/nestjs-libraries/src/database/prisma/custom-special-days/custom.special.day.repository.ts`
- Create: `libraries/nestjs-libraries/src/database/prisma/custom-special-days/custom.special.day.service.ts`
- Modify: `libraries/nestjs-libraries/src/database/prisma/database.module.ts`
- Create: `apps/backend/src/api/routes/custom.special.days.controller.ts`
- Modify: `apps/backend/src/api/api.module.ts`

**Interfaces:**
- Consumes: Task 1'den hiçbir şey (bağımsız). `CustomSpecialDayEntry` ile aynı şekli döner.
- Produces:
  - `POST /custom-special-days` gövde `{ name: string; date: string; repeatYearly: boolean }` → `{ id, name, date, repeatYearly }`.
  - `GET /custom-special-days` → `[{ id, name, date, repeatYearly }]`, `date` artan.
  - `DELETE /custom-special-days/:id` → `{ id }`.
  - Sınır aşımı: `400`.
  - `CustomSpecialDayDto { name: string; date: string; repeatYearly: boolean }`.

- [ ] **Step 1: DTO testini yaz**

`libraries/nestjs-libraries/src/dtos/special-days/custom.special.day.dto.test.ts`:

```ts
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CustomSpecialDayDto } from './custom.special.day.dto';

const valid = { name: 'Launch week', date: '2027-05-09', repeatYearly: false };

const errorsFor = (body: Record<string, unknown>) =>
  validate(plainToInstance(CustomSpecialDayDto, body));

describe('CustomSpecialDayDto', () => {
  it('accepts a valid day', async () => {
    expect(await errorsFor(valid)).toHaveLength(0);
  });

  it('trims the name', () => {
    const dto = plainToInstance(CustomSpecialDayDto, {
      ...valid,
      name: '  Launch  ',
    });
    expect(dto.name).toBe('Launch');
  });

  it('rejects an empty or whitespace-only name', async () => {
    expect((await errorsFor({ ...valid, name: '' })).length).toBeGreaterThan(0);
    expect((await errorsFor({ ...valid, name: '   ' })).length).toBeGreaterThan(
      0
    );
  });

  it('accepts 60 characters and rejects 61', async () => {
    expect(await errorsFor({ ...valid, name: 'a'.repeat(60) })).toHaveLength(0);
    expect(
      (await errorsFor({ ...valid, name: 'a'.repeat(61) })).length
    ).toBeGreaterThan(0);
  });

  it.each([
    '2027-02-30',
    '2027-02-29',
    '2027-13-01',
    '2027-05-09T10:00',
    '2027-5-9',
    '',
    'not a date',
  ])('rejects the date %s', async (date) => {
    expect((await errorsFor({ ...valid, date })).length).toBeGreaterThan(0);
  });

  it('accepts 29 February in a leap year', async () => {
    expect(await errorsFor({ ...valid, date: '2028-02-29' })).toHaveLength(0);
  });

  it('requires repeatYearly to be a boolean', async () => {
    expect(
      (await errorsFor({ ...valid, repeatYearly: 'yes' })).length
    ).toBeGreaterThan(0);
    expect(
      (await errorsFor({ name: valid.name, date: valid.date })).length
    ).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Testin başarısız olduğunu doğrula**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/dtos/special-days`
Expected: FAIL (`Failed to resolve import "./custom.special.day.dto"`).

- [ ] **Step 3: DTO'yu yaz**

`libraries/nestjs-libraries/src/dtos/special-days/custom.special.day.dto.ts`:

```ts
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsISO8601,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CustomSpecialDayDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;

  // the pattern rejects a time part, strict rejects days that do not exist
  // (2027-02-30)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  date: string;

  @IsBoolean()
  repeatYearly: boolean;
}
```

- [ ] **Step 4: DTO testinin geçtiğini doğrula**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/dtos/special-days`
Expected: tüm testler PASS.

Vitest `@` dekoratörlerini derleyemezse (SyntaxError): test dosyasını sil, nedenini raporla ve DTO doğrulamasını Task 5'te curl ile doğrulamaya bırak. DTO'yu test için yeniden yapılandırma.

- [ ] **Step 5: Prisma modelini ekle**

`schema.prisma` içinde `Organization` modelinde `signatures          Signatures[]` satırının altına ekle:

```prisma
  customSpecialDays   CustomSpecialDay[]
```

`model Signatures { ... }` bloğunun hemen altına ekle:

```prisma
model CustomSpecialDay {
  id             String       @id @default(uuid())
  organizationId String
  name           String
  date           String
  repeatYearly   Boolean      @default(false)
  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt
  deletedAt      DateTime?
  organization   Organization @relation(fields: [organizationId], references: [id])

  @@index([organizationId])
  @@index([deletedAt])
}
```

(`date` bilerek `YYYY-MM-DD` metni, `DateTime` değil: gün mantığı bu biçimle çalışıyor, saat dilimi kayması olmasın.)

Run: `pnpm prisma-generate`
Expected: `Generated Prisma Client` ve hata yok.

- [ ] **Step 6: Repository'yi yaz**

`libraries/nestjs-libraries/src/database/prisma/custom-special-days/custom.special.day.repository.ts`:

```ts
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { Injectable } from '@nestjs/common';
import { CustomSpecialDayDto } from '@gitroom/nestjs-libraries/dtos/special-days/custom.special.day.dto';

const customSpecialDaySelect = {
  id: true,
  name: true,
  date: true,
  repeatYearly: true,
} as const;

@Injectable()
export class CustomSpecialDayRepository {
  constructor(
    private _customSpecialDay: PrismaRepository<'customSpecialDay'>
  ) {}

  getCustomSpecialDaysByOrgId(orgId: string) {
    return this._customSpecialDay.model.customSpecialDay.findMany({
      where: { organizationId: orgId, deletedAt: null },
      orderBy: { date: 'asc' },
      select: customSpecialDaySelect,
    });
  }

  countCustomSpecialDays(orgId: string) {
    return this._customSpecialDay.model.customSpecialDay.count({
      where: { organizationId: orgId, deletedAt: null },
    });
  }

  createCustomSpecialDay(orgId: string, body: CustomSpecialDayDto) {
    return this._customSpecialDay.model.customSpecialDay.create({
      data: {
        organizationId: orgId,
        name: body.name,
        date: body.date,
        repeatYearly: body.repeatYearly,
      },
      select: customSpecialDaySelect,
    });
  }

  // updateMany instead of update: an id that is gone or belongs to another
  // organization touches no rows instead of throwing
  async deleteCustomSpecialDay(orgId: string, id: string) {
    await this._customSpecialDay.model.customSpecialDay.updateMany({
      where: { id, organizationId: orgId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return { id };
  }
}
```

- [ ] **Step 7: Service'i yaz**

`libraries/nestjs-libraries/src/database/prisma/custom-special-days/custom.special.day.service.ts`:

```ts
import { HttpException, Injectable } from '@nestjs/common';
import { CustomSpecialDayRepository } from '@gitroom/nestjs-libraries/database/prisma/custom-special-days/custom.special.day.repository';
import { CustomSpecialDayDto } from '@gitroom/nestjs-libraries/dtos/special-days/custom.special.day.dto';

const CUSTOM_SPECIAL_DAY_LIMIT = 100;

@Injectable()
export class CustomSpecialDayService {
  constructor(
    private _customSpecialDayRepository: CustomSpecialDayRepository
  ) {}

  getCustomSpecialDaysByOrgId(orgId: string) {
    return this._customSpecialDayRepository.getCustomSpecialDaysByOrgId(orgId);
  }

  async createCustomSpecialDay(orgId: string, body: CustomSpecialDayDto) {
    const count =
      await this._customSpecialDayRepository.countCustomSpecialDays(orgId);
    if (count >= CUSTOM_SPECIAL_DAY_LIMIT) {
      throw new HttpException('Custom special day limit reached', 400);
    }

    return this._customSpecialDayRepository.createCustomSpecialDay(orgId, body);
  }

  deleteCustomSpecialDay(orgId: string, id: string) {
    return this._customSpecialDayRepository.deleteCustomSpecialDay(orgId, id);
  }
}
```

- [ ] **Step 8: Controller'ı yaz**

`apps/backend/src/api/routes/custom.special.days.controller.ts`:

```ts
import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { GetOrgFromRequest } from '@gitroom/nestjs-libraries/user/org.from.request';
import { Organization } from '@prisma/client';
import { ApiTags } from '@nestjs/swagger';
import { CustomSpecialDayService } from '@gitroom/nestjs-libraries/database/prisma/custom-special-days/custom.special.day.service';
import { CustomSpecialDayDto } from '@gitroom/nestjs-libraries/dtos/special-days/custom.special.day.dto';

@ApiTags('Custom Special Days')
@Controller('/custom-special-days')
export class CustomSpecialDaysController {
  constructor(private _customSpecialDayService: CustomSpecialDayService) {}

  @Get('/')
  getCustomSpecialDays(@GetOrgFromRequest() org: Organization) {
    return this._customSpecialDayService.getCustomSpecialDaysByOrgId(org.id);
  }

  @Post('/')
  createCustomSpecialDay(
    @GetOrgFromRequest() org: Organization,
    @Body() body: CustomSpecialDayDto
  ) {
    return this._customSpecialDayService.createCustomSpecialDay(org.id, body);
  }

  @Delete('/:id')
  deleteCustomSpecialDay(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string
  ) {
    return this._customSpecialDayService.deleteCustomSpecialDay(org.id, id);
  }
}
```

(Yetki politikası bilerek yok: organizasyondaki herkes ekler ve siler. `SignatureController` ile aynı.)

- [ ] **Step 9: Modüllere kaydet**

`database.module.ts`: `SignatureService` import satırının altına ekle:

```ts
import { CustomSpecialDayRepository } from '@gitroom/nestjs-libraries/database/prisma/custom-special-days/custom.special.day.repository';
import { CustomSpecialDayService } from '@gitroom/nestjs-libraries/database/prisma/custom-special-days/custom.special.day.service';
```

Aynı dosyada `providers` listesinde `SignatureService,` satırının altına `CustomSpecialDayRepository,` ve `CustomSpecialDayService,` ekle (`exports` zaten `providers`'ı döner, ayrıca eklenmez).

`api.module.ts`: `SignatureController` import satırının altına ekle:

```ts
import { CustomSpecialDaysController } from '@gitroom/backend/api/routes/custom.special.days.controller';
```

Controller listesinde `SignatureController,` satırının altına `CustomSpecialDaysController,` ekle.

- [ ] **Step 10: Derlemeyi doğrula**

Run: `pnpm exec tsc --noEmit -p apps/backend/tsconfig.json 2>&1 | grep -i "custom.special\|CustomSpecialDay"`
Expected: çıktı yok (backend'de ~8 eski, ilgisiz hata var, bu dosyalardan hata olmamalı).

Run: `pnpm exec vitest run libraries/nestjs-libraries`
Expected: tüm testler PASS.

- [ ] **Step 11: Commit**

```bash
git add libraries/nestjs-libraries/src/database/prisma/schema.prisma libraries/nestjs-libraries/src/dtos/special-days libraries/nestjs-libraries/src/database/prisma/custom-special-days libraries/nestjs-libraries/src/database/prisma/database.module.ts apps/backend/src/api/routes/custom.special.days.controller.ts apps/backend/src/api/api.module.ts
git commit -m "feat(settings): add per-organization custom special days API"
```
(mesaj sonuna `Co-Authored-By` satırı eklenir)

---

### Task 3: Ayarlar arayüzü: liste, ekleme modalı, çeviriler

**Files:**
- Create: `apps/frontend/src/components/settings/custom-special-days.component.tsx`
- Modify: `apps/frontend/src/components/settings/special-days-country.component.tsx`
- Modify: `libraries/react-shared-libraries/src/translation/locales/en/translation.json`
- Modify: `libraries/react-shared-libraries/src/translation/locales/tr/translation.json`

**Interfaces:**
- Consumes: Task 1 `CustomSpecialDayEntry`. Task 2 endpoint'leri (`GET/POST/DELETE /custom-special-days`).
- Produces: `useCustomSpecialDays(): SWRResponse<CustomSpecialDayEntry[]>` (anahtar `'custom-special-days'`), `custom-special-days.component.tsx` içinden export edilir. Task 4 bunu import eder. Varsayılan export: `CustomSpecialDaysComponent`.

- [ ] **Step 1: Bileşeni yaz**

`apps/frontend/src/components/settings/custom-special-days.component.tsx`:

```tsx
'use client';

import React, { FC, useCallback } from 'react';
import useSWR from 'swr';
import i18next from 'i18next';
import { FormProvider, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { boolean, object, string } from 'yup';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { Button } from '@gitroom/react/form/button';
import { Checkbox } from '@gitroom/react/form/checkbox';
import { Input } from '@gitroom/react/form/input';
import { deleteDialog } from '@gitroom/react/helpers/delete.dialog';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import { CustomSpecialDayEntry } from '@gitroom/nestjs-libraries/special-days/special.days';

export const useCustomSpecialDays = () => {
  const fetch = useFetch();

  const load = useCallback(async () => {
    return (await fetch('/custom-special-days')).json();
  }, []);

  return useSWR<CustomSpecialDayEntry[]>('custom-special-days', load, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    revalidateOnMount: true,
    refreshWhenHidden: false,
    refreshWhenOffline: false,
  });
};

// the date is a plain calendar day, so it is formatted in UTC and never
// shifts to the neighbouring day in the user's timezone
const formatDate = (date: string) =>
  new Intl.DateTimeFormat(i18next.resolvedLanguage, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));

const customSpecialDaySchema = object().shape({
  name: string().trim().required().max(60),
  date: string().required(),
  repeatYearly: boolean().required(),
});

const AddCustomSpecialDay: FC<{ reload: () => void }> = ({ reload }) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const modal = useModals();
  const form = useForm({
    resolver: yupResolver(customSpecialDaySchema),
    defaultValues: { name: '', date: '', repeatYearly: false },
  });

  const submit = useCallback(
    async (values: { name: string; date: string; repeatYearly: boolean }) => {
      const response = await fetch('/custom-special-days', {
        method: 'POST',
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        toaster.show(
          t('special_days_custom_add_failed', 'Could not add the special day'),
          'warning'
        );
        return;
      }

      modal.closeCurrent();
      reload();
    },
    [fetch, modal, reload, toaster, t]
  );

  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(submit)}
        className="flex flex-col gap-[8px]"
      >
        <Input
          label="Name"
          translationKey="special_days_custom_name"
          name="name"
          maxLength={60}
        />
        <Input
          label="Date"
          translationKey="special_days_custom_date"
          name="date"
          type="date"
        />
        <Checkbox
          label={t('special_days_custom_repeat', 'Repeat every year')}
          {...form.register('repeatYearly')}
        />
        <Button type="submit">{t('add', 'Add')}</Button>
      </form>
    </FormProvider>
  );
};

const CustomSpecialDaysComponent: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const modal = useModals();
  const { data, mutate } = useCustomSpecialDays();
  // an error response is not a list, show nothing instead of breaking the card
  const days = Array.isArray(data) ? data : [];

  const addDay = useCallback(() => {
    modal.openModal({
      title: t('special_days_custom_add_title', 'Add a special day'),
      withCloseButton: true,
      children: <AddCustomSpecialDay reload={mutate} />,
    });
  }, [modal, mutate, t]);

  const removeDay = useCallback(
    (day: CustomSpecialDayEntry) => async () => {
      const approved = await deleteDialog(
        t(
          'are_you_sure_you_want_to_delete',
          'Are you sure you want to delete {{name}}?',
          { name: day.name, interpolation: { escapeValue: false } }
        )
      );
      if (!approved) {
        return;
      }

      const response = await fetch(`/custom-special-days/${day.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        toaster.show(
          t(
            'special_days_custom_delete_failed',
            'Could not delete the special day'
          ),
          'warning'
        );
        return;
      }

      mutate();
    },
    [fetch, mutate, toaster, t]
  );

  return (
    <div className="flex flex-col gap-[16px] border-t border-newBorder pt-[24px]">
      <div className="flex flex-col">
        <div className="text-[14px]">
          {t('special_days_custom_title', 'Your own days')}
        </div>
        <div className="text-[12px] text-textItemBlur">
          {t(
            'special_days_custom_description',
            'Add days that are only yours, like a campaign start or an anniversary. They are marked on the calendar and trigger the same reminder.'
          )}
        </div>
      </div>
      {days.length === 0 && (
        <div className="text-[12px] text-textItemBlur">
          {t('special_days_custom_empty', 'No days added yet.')}
        </div>
      )}
      {days.map((day) => (
        <div
          key={day.id}
          className="flex items-center justify-between gap-[12px] mobile:flex-wrap"
        >
          <div className="flex flex-col min-w-0 flex-1 mobile:basis-full">
            <div className="text-[14px] break-words">{day.name}</div>
            <div className="text-[12px] text-textItemBlur">
              {formatDate(day.date)}
              {day.repeatYearly &&
                ` · ${t('special_days_custom_every_year', 'Every year')}`}
            </div>
          </div>
          <Button className="mobile:w-full" onClick={removeDay(day)}>
            {t('delete', 'Delete')}
          </Button>
        </div>
      ))}
      <div>
        <Button className="mobile:w-full" onClick={addDay}>
          {t('special_days_custom_add', 'Add a day')}
        </Button>
      </div>
    </div>
  );
};

export default CustomSpecialDaysComponent;
```

`tsc` `useForm` / `handleSubmit(submit)` tip uyumsuzluğu verirse yalnızca `submit` parametre tipini resolver'ın çıkardığı tiple eşleştir; davranışı değiştirme.

- [ ] **Step 2: Kartın içine yerleştir**

`special-days-country.component.tsx`: `Select` import satırının altına ekle:

```tsx
import CustomSpecialDaysComponent from '@gitroom/frontend/components/settings/custom-special-days.component';
```

Dosyanın sonundaki bloğu:

```tsx
          </Select>
        </div>
      </div>
    </div>
  );
};

export default SpecialDaysCountryComponent;
```

şununla değiştir:

```tsx
          </Select>
        </div>
      </div>
      <CustomSpecialDaysComponent />
    </div>
  );
};

export default SpecialDaysCountryComponent;
```

- [ ] **Step 3: Çevirileri ekle**

`en/translation.json` sonunda `"special_day_dismiss": "Dismiss"` satırını şununla değiştir (virgülle):

```json
  "special_day_dismiss": "Dismiss",
  "special_days_custom_title": "Your own days",
  "special_days_custom_description": "Add days that are only yours, like a campaign start or an anniversary. They are marked on the calendar and trigger the same reminder.",
  "special_days_custom_empty": "No days added yet.",
  "special_days_custom_add": "Add a day",
  "special_days_custom_add_title": "Add a special day",
  "special_days_custom_name": "Name",
  "special_days_custom_date": "Date",
  "special_days_custom_repeat": "Repeat every year",
  "special_days_custom_every_year": "Every year",
  "special_days_custom_add_failed": "Could not add the special day",
  "special_days_custom_delete_failed": "Could not delete the special day"
```

`tr/translation.json` sonunda `"special_day_dismiss": "Kapat"` satırını şununla değiştir:

```json
  "special_day_dismiss": "Kapat",
  "special_days_custom_title": "Kendi günleriniz",
  "special_days_custom_description": "Kampanya başlangıcı ya da yıldönümü gibi yalnızca size ait günler ekleyin. Takvimde işaretlenir ve aynı hatırlatmayı verir.",
  "special_days_custom_empty": "Henüz gün eklenmedi.",
  "special_days_custom_add": "Gün ekle",
  "special_days_custom_add_title": "Özel gün ekle",
  "special_days_custom_name": "Ad",
  "special_days_custom_date": "Tarih",
  "special_days_custom_repeat": "Her yıl tekrarla",
  "special_days_custom_every_year": "Her yıl",
  "special_days_custom_add_failed": "Özel gün eklenemedi",
  "special_days_custom_delete_failed": "Özel gün silinemedi"
```

- [ ] **Step 4: Doğrula**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: PASS (testler çeviri dosyalarını JSON olarak okur, bozuk JSON burada patlar).

Run: `pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json 2>&1 | grep -i "custom-special-days\|special-days-country"`
Expected: çıktı yok.

- [ ] **Step 5: Commit**

```bash
git add apps/frontend/src/components/settings/custom-special-days.component.tsx apps/frontend/src/components/settings/special-days-country.component.tsx libraries/react-shared-libraries/src/translation/locales/en/translation.json libraries/react-shared-libraries/src/translation/locales/tr/translation.json
git commit -m "feat(settings): add custom special days list and form"
```
(mesaj sonuna `Co-Authored-By` satırı eklenir)

---

### Task 4: Takvim ve banner entegrasyonu

**Files:**
- Modify: `apps/frontend/src/components/launches/helpers/use.special.days.ts`

**Interfaces:**
- Consumes: Task 1 `expandCustomSpecialDays`, `SpecialDay.name`. Task 3 `useCustomSpecialDays`.
- Produces: `useSpecialDays()` aynı `{ days, byDate }` şeklini döner, özel günler dahil. `useSpecialDayName()` `day.name` doluysa onu döner. `calendar.tsx` ve `special.day.banner.tsx` değişmez: ikisi de bu hook'tan okur, banner kapatma kimliği `key:date` zaten `custom:<id>:<tarih>` olur.

- [ ] **Step 1: Hook'u güncelle**

`use.special.days.ts` dosyasının tamamını şununla değiştir:

```ts
'use client';

import { useCallback, useMemo } from 'react';
import i18next from 'i18next';
import { useSpecialDayCountries } from '@gitroom/frontend/components/settings/special-days-country.component';
import { useCustomSpecialDays } from '@gitroom/frontend/components/settings/custom-special-days.component';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  expandCustomSpecialDays,
  getSpecialDaysForCountries,
  resolveSpecialDayCountries,
  SpecialDay,
} from '@gitroom/nestjs-libraries/special-days/special.days';

// a repeating custom day is opened for the years around today, a calendar
// moved further than that shows only the one-off custom days
const CUSTOM_DAYS_YEARS_BEFORE = 1;
const CUSTOM_DAYS_YEARS_AHEAD = 3;

// the built-in days wait until the organization's setting is loaded, so the
// calendar never flashes a country that was only a guess from the language; an
// error response (useFetch does not throw on non-2xx) has no saved list, so it
// also yields nothing instead of falling back to the language guess. The
// organization's own days do not depend on the country, and a failed own-days
// request hides only them
export const useSpecialDays = () => {
  const { data } = useSpecialDayCountries();
  const { data: custom } = useCustomSpecialDays();
  const language = i18next.resolvedLanguage;
  const year = newDayjs().year();

  const days = useMemo(() => {
    const own = Array.isArray(custom)
      ? expandCustomSpecialDays(
          custom,
          year - CUSTOM_DAYS_YEARS_BEFORE,
          year + CUSTOM_DAYS_YEARS_AHEAD
        )
      : [];
    const builtIn = Array.isArray(data?.specialDayCountries)
      ? getSpecialDaysForCountries(
          resolveSpecialDayCountries(data.specialDayCountries, language)
        )
      : [];
    // own days first: on a shared date they win the cell label and the banner
    return [...own, ...builtIn];
  }, [data, custom, language, year]);

  const byDate = useMemo(() => {
    const map = new Map<string, SpecialDay>();
    for (const day of days) {
      if (!map.has(day.date)) {
        map.set(day.date, day);
      }
    }
    return map;
  }, [days]);

  return { days, byDate };
};

export const useSpecialDayName = () => {
  const t = useT();
  return useCallback(
    // an own day carries the name the user wrote, there is nothing to translate
    (day: SpecialDay) => day.name ?? t(`special_day_${day.key}`, day.key),
    [t]
  );
};
```

- [ ] **Step 2: Doğrula**

Run: `pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json 2>&1 | grep -i "special"`
Expected: çıktı yok.

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/frontend/src/components/launches/helpers/use.special.days.ts
git commit -m "feat(calendar): show custom special days on the calendar and banner"
```
(mesaj sonuna `Co-Authored-By` satırı eklenir)

---

### Task 5: Yerel doğrulama, desen incelemesi ve PR taslağı (ana oturumda yapılır, alt ajana verilmez)

**Files:** Değişiklik yok (doğrulama). PR gövdesi scratchpad'e yazılır, repoya girmez.

- [ ] **Step 1: Tüm testler ve tip kontrolü**

Run: `pnpm exec vitest run libraries/nestjs-libraries`
Expected: tüm testler PASS.

Run: `pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json` ve `pnpm exec tsc --noEmit -p apps/backend/tsconfig.json`
Expected: yeni dosyalardan hata yok (backend'de ~8 eski, ilgisiz hata kalır).

- [ ] **Step 2: Yerel yığını güncelle**

Docker Postgres, Redis ve Temporal çalışıyor olmalı. Çalışan backend dev sürecini durdur, ortam değişkenlerini (`DATABASE_URL`, `REDIS_URL`, `TEMPORAL_ADDRESS`, yerel servislere) verip şemayı it ve backend'i yeniden başlat:

Run: `pnpm prisma-db-push`
Expected: `Your database is now in sync with your Prisma schema`, yalnız `CustomSpecialDay` tablosu eklendi, veri kaybı uyarısı yok.

Backend log'unda yeni bir `Backend is running on` satırı görünmeden test etme (eski süreç 401 verebilir).

- [ ] **Step 3: API'yi curl ile doğrula**

Yerel test hesabıyla giriş yapılmış çerez kavanozu ile:
1. Geçerli gün ekle → `200/201`, gövde yalnız `id`, `name`, `date`, `repeatYearly`. Listede görünür, `date` artan.
2. `2027-02-30`, `2027-13-01`, `2027-05-09T10:00`, boş ad, 61 karakterlik ad, `repeatYearly: "yes"` → hepsi `400`.
3. Var olmayan UUID ile `DELETE` → `200 { id }`, 500 yok.
4. İkinci bir yerel hesapla (başka organizasyon) birinci organizasyonun gün id'sini sil → `200` ama gün silinmez (birinci organizasyon listesinde durur).
5. 100 gün ekle, 101. → `400`. Hepsini sil.
6. Giriş yapılmamış istek → `401`.

İkinci hesap açılamazsa 4. maddeyi "doğrulanmadı" diye PR'a yaz.

- [ ] **Step 4: Arayüzü tarayıcıda doğrula**

Ayarlar > Genel Ayarlar > Özel Günler kartı:
1. Boş liste mesajı görünür. "Gün ekle" modal açar. Ad boş ya da tarih boşken gönderim hata gösterir.
2. Bugünün tarihiyle, "Her yıl tekrarla" işaretsiz bir gün ekle: listede ad, biçimli tarih görünür. Takvimde bugünün hücresinde etiket, sayfanın üstünde "<ad>: today" banner'ı çıkar. "Post hazırla" modalı açar, ✕ banner'ı kapatır ve yenilemede geri gelmez.
3. Ülkeyi "Off" yap: hazır günler kaybolur, özel gün etiketi ve banner kalır.
4. Hazır bir günle aynı tarihe özel gün ekle (örn. ülke ABD, 2026-12-25): hücrede özel günün adı görünür, banner özel günü gösterir, kapatınca hazır gün çıkar.
5. "Her yıl tekrarla" işaretli gün ekle: takvimi bir sonraki yıla taşı, aynı ay-gün hücresinde etiket var. İki yıl önceye taşı, yok.
6. Sil: onay penceresi, silince liste ve takvim güncellenir. Adı `'` içeren gün (örn. `Mum's launch`) onayda ve etikette `&#39;` göstermez.
7. Telefon genişliğinde (`resize_window` mobile) liste satırı alt alta ve düğmeler tam genişlikte. Sonra masaüstüne döndür.
8. Konsolda yeni hata yok.

Test günlerini sil, ülke ayarını ilk değerine döndür.

- [ ] **Step 5: Desen incelemesi**

CLAUDE.md gereği: yeni kodu mevcut sistemle karşılaştıran bir inceleme ajanı çalıştır. Karşılaştırma: backend dosyaları `signature.*` ile, frontend bileşeni `signatures.component.tsx` ve `special-days-country.component.tsx` ile, hook `use.special.days.ts`'in önceki haliyle. Bulgulardan gerçek olanları düzelt, ayrı commit at (`refactor(...)` ya da `fix(...)`).

- [ ] **Step 6: PR taslağı**

`.github/PULL_REQUEST_TEMPLATE.md` şablonuna uyan gövdeyi scratchpad'e yaz: "What kind of change" bölümünde tür, alan, somut değişiklik ve değişmeyenler; `# QA` bölümünde Step 3 ve 4'ten gerçek sonuçlarla numaralı `1. [ ]` adımlar; doğrulanmayanlar açıkça belirtilir. **PR açma ve push, kullanıcının ayrıca onayını bekler.**
