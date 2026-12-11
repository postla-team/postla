# Special Day Emails Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the day itself, e-mail the members of an organization about its own special days and its country's special days, once a day.

**Architecture:** A new Temporal workflow `specialDayEmailWorkflow` sleeps until 08:00 UTC, then calls a new activity `EmailActivity.sendSpecialDayEmails({ cursor })` page by page. The activity calls `CustomSpecialDayService.sendDailyEmails`, which reads one page of candidate organizations through `CustomSpecialDayRepository`, decides the day's names and the mail text with pure helpers in `special.days.ts`, guards with a per-organization Redis key and sends through `EmailService.sendEmail(..., 'bottom')`. Members opt out through a new `User.sendSpecialDayEmails` flag in Settings > Email Notifications.

**Tech Stack:** NestJS, Prisma (`db push`, no migrations folder), Temporal (`@temporalio/workflow`, `nestjs-temporal-core`), vitest, React + SWR (Vite/Next frontend), pnpm.

Spec: `docs/superpowers/specs/2026-12-12-special-day-emails-design.md`

## Global Constraints

- pnpm only. Never raw SQL, always Prisma. No `eslint-disable` comments.
- Layers: Activity → Service → Repository. Repository `select`s only what the caller needs.
- Schema change is additive: `sendSpecialDayEmails Boolean @default(true)` on `User`, nothing else.
- Workflow files already in `origin/main` are never edited. The new workflow is a new file; `workflows/index.ts` only gains one `export *` line. Existing activity methods keep their signatures; only a new method is added to `EmailActivity`.
- Do not add a field to the shared `getTeam` select. The new repository query has its own `select`.
- `EmailNotificationsDto.sendSpecialDayEmails` is `@IsOptional()`: mobile and older clients send three fields and must not get a 400.
- Mail is English, sent with `EmailService.sendEmail(to, subject, html, 'bottom')`. A custom day name is user text: escape `& < > " '` in the HTML body, replace control characters (`\p{Cc}`) with a space in the subject.
- Send time: 08:00 UTC; "today" is the UTC `YYYY-MM-DD`. Redis key `special_day_email:<today>:<organizationId>`, `SET NX EX 86400`, a Redis error does not block sending (same as `AutomationService.resubscribePage`).
- Labels in the settings card use `t('key', 'English default')` and are NOT added to the locale files (the sibling success/failure/streak labels are not there either).
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. One commit per task.
- Tests: `pnpm exec vitest run libraries/nestjs-libraries` (jest is broken). Frontend types: `pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json`. Backend `tsc` already has 8 pre-existing unrelated errors; touched files must add none.

---

### Task 1: Pure helpers for the day's names and the mail text

**Files:**
- Modify: `libraries/nestjs-libraries/src/special-days/special.days.ts` (append after `expandCustomSpecialDays`)
- Test: `libraries/nestjs-libraries/src/special-days/special.days.test.ts`

**Interfaces:**
- Produces (used by Task 3):
  - `specialDayEmailNames: Record<string, string>`
  - `getSpecialDayNamesOn(date: string, savedCountries: string[], custom: CustomSpecialDayEntry[]): string[]`
  - `buildSpecialDayEmail(names: string[], calendarUrl: string): { subject: string; html: string }`

- [ ] **Step 1: Write the failing tests**

In `special.days.test.ts`, extend the import from `./special.days` so it reads:

```ts
import {
  CustomSpecialDayEntry,
  SPECIAL_DAY_COUNTRIES,
  SpecialDay,
  buildSpecialDayEmail,
  daysUntil,
  expandCustomSpecialDays,
  getSpecialDayNamesOn,
  getSpecialDaysForCountries,
  getUpcomingSpecialDay,
  resolveSpecialDayCountries,
  specialDayEmailNames,
  specialDays,
} from './special.days';
```

Append at the end of the file:

```ts
describe('specialDayEmailNames', () => {
  it('equals the English interface name of every key', () => {
    const en = readLocale('en');
    for (const key of new Set(specialDays.map((day) => day.key))) {
      expect(specialDayEmailNames[key], key).toBe(en[`special_day_${key}`]);
    }
  });
});

describe('getSpecialDayNamesOn', () => {
  const custom: CustomSpecialDayEntry[] = [
    { id: 'a', name: 'Launch week', date: '2026-12-25', repeatYearly: false },
    { id: 'b', name: 'Our birthday', date: '2020-05-09', repeatYearly: true },
  ];

  it('lists the organization days and then the country days on the date', () => {
    expect(getSpecialDayNamesOn('2026-12-25', ['US'], custom)).toEqual([
      'Launch week',
      'Christmas',
    ]);
  });

  it('matches a repeating day in a later year', () => {
    expect(getSpecialDayNamesOn('2027-05-09', [], custom)).toEqual([
      'Our birthday',
    ]);
  });

  it('gives no built-in day without a saved country or when turned off', () => {
    expect(getSpecialDayNamesOn('2026-12-25', [], [])).toEqual([]);
    expect(getSpecialDayNamesOn('2026-12-25', ['NONE'], [])).toEqual([]);
  });

  it('writes a name once when both lists have it', () => {
    const same: CustomSpecialDayEntry[] = [
      { id: 'c', name: 'Christmas', date: '2026-12-25', repeatYearly: false },
    ];
    expect(getSpecialDayNamesOn('2026-12-25', ['US'], same)).toEqual([
      'Christmas',
    ]);
  });

  it('gives nothing on a date without a day', () => {
    expect(getSpecialDayNamesOn('2026-12-26', ['US', 'TR'], custom)).toEqual(
      []
    );
  });
});

describe('buildSpecialDayEmail', () => {
  const url = 'https://app.example.test/launches';

  it('names a single day in the subject and the body', () => {
    const mail = buildSpecialDayEmail(["Mother's Day"], url);
    expect(mail.subject).toBe("Today: Mother's Day");
    expect(mail.html).toContain('<b>Mother&#39;s Day</b>');
    expect(mail.html).toContain(`<a href="${url}">`);
  });

  it('lists several days in one mail', () => {
    const mail = buildSpecialDayEmail(['Launch week', 'Christmas'], url);
    expect(mail.subject).toBe('Today: Launch week, Christmas');
    expect(mail.html).toContain(
      '<li><b>Launch week</b></li><li><b>Christmas</b></li>'
    );
  });

  it('escapes HTML in a name', () => {
    const mail = buildSpecialDayEmail(['<img src=x onerror=alert(1)> & co'], url);
    expect(mail.html).not.toContain('<img');
    expect(mail.html).toContain('&lt;img src=x onerror=alert(1)&gt; &amp; co');
  });

  it('keeps line breaks out of the subject', () => {
    const mail = buildSpecialDayEmail(['A\r\nBcc: x@example.test'], url);
    expect(mail.subject).toBe('Today: A Bcc: x@example.test');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: FAIL, the new imports are not exported yet (`specialDayEmailNames` etc. undefined / not a function).

- [ ] **Step 3: Implement the helpers**

Append to `special.days.ts`:

```ts
// English names for the daily e-mail, the interface names live in the locale
// files and the data test checks that the two stay equal
export const specialDayEmailNames: Record<string, string> = {
  christmas: 'Christmas',
  new_years_eve: "New Year's Eve",
  new_year: "New Year's Day",
  valentines_day: "Valentine's Day",
  womens_day: "International Women's Day",
  eid_al_fitr: 'Eid al-Fitr',
  easter: 'Easter',
  children_day: "National Sovereignty and Children's Day",
  labour_day: 'Labour and Solidarity Day',
  mothers_day: "Mother's Day",
  eid_al_adha: 'Eid al-Adha',
  youth_sports_day: 'Commemoration of Atatürk, Youth and Sports Day',
  memorial_day: 'Memorial Day',
  fathers_day: "Father's Day",
  independence_day: 'Independence Day',
  victory_day: 'Victory Day',
  republic_day: 'Republic Day',
  halloween: 'Halloween',
  teachers_day: "Teachers' Day",
  thanksgiving: 'Thanksgiving',
  black_friday: 'Black Friday',
  cyber_monday: 'Cyber Monday',
};

// the names of the days that fall on date (YYYY-MM-DD): the organization's
// own days first, then the days of its saved country. No saved country, or
// "off", gives no built-in day: the server does not know the interface language
export const getSpecialDayNamesOn = (
  date: string,
  savedCountries: string[],
  custom: CustomSpecialDayEntry[]
): string[] => {
  const year = Number(date.slice(0, 4));
  const days = [
    ...expandCustomSpecialDays(custom, year, year),
    ...getSpecialDaysForCountries(
      resolveSpecialDayCountries(savedCountries, undefined)
    ),
  ].filter((day) => day.date === date);

  return [...new Set(days.map((day) => day.name ?? specialDayEmailNames[day.key]))];
};

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);

// an organization's own day names are typed by its members and go into the
// mail of the other members: escaped in the body, no line breaks in the subject
export const buildSpecialDayEmail = (names: string[], calendarUrl: string) => {
  const body =
    names.length === 1
      ? `<p>Today is <b>${escapeHtml(names[0])}</b>. A good day to schedule a post.</p>`
      : `<p>Today is:</p><ul>${names
          .map((name) => `<li><b>${escapeHtml(name)}</b></li>`)
          .join('')}</ul><p>A good day to schedule a post.</p>`;

  return {
    subject: `Today: ${names
      .map((name) => name.replace(/\p{Cc}+/gu, ' '))
      .join(', ')}`,
    html: `${body}<p><a href="${escapeHtml(calendarUrl)}">Open your calendar</a></p>`,
  };
};
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/special-days`
Expected: PASS, all tests green (the previous 24 plus 10 new).

- [ ] **Step 5: Commit**

```bash
git add libraries/nestjs-libraries/src/special-days/special.days.ts libraries/nestjs-libraries/src/special-days/special.days.test.ts
git commit -m "feat(special-days): add helpers for the special day e-mail"
```
(Use a message ending with the trailer from Global Constraints.)

---

### Task 2: The opt-out setting (schema, DTO, repository, settings toggle)

**Files:**
- Modify: `libraries/nestjs-libraries/src/database/prisma/schema.prisma` (the `User` model, next to `sendStreakEmails`)
- Modify: `libraries/nestjs-libraries/src/dtos/users/email-notifications.dto.ts`
- Modify: `libraries/nestjs-libraries/src/database/prisma/users/users.repository.ts` (`getEmailNotifications`, `updateEmailNotifications`)
- Modify: `apps/frontend/src/components/settings/email-notifications.component.tsx`
- Test: `libraries/nestjs-libraries/src/dtos/users/email-notifications.dto.test.ts` (create)

**Interfaces:**
- Produces: Prisma field `User.sendSpecialDayEmails` (used by Task 3's repository select); `GET/POST /user/email-notifications` carry `sendSpecialDayEmails`.

- [ ] **Step 1: Check the consumers before changing the shared shape**

Run: `grep -rn "email-notifications\|EmailNotificationsDto\|getEmailNotifications\|sendStreakEmails" apps libraries mobile --include=*.ts --include=*.tsx -l | grep -v node_modules`
Expected consumers: the DTO, `users.controller.ts`, `users.service.ts`, `users.repository.ts`, `email-notifications.component.tsx`, and the places that only list the three flags (`organization.repository.ts` `getTeam`, `getAllUsersOrgs`, streak and digest workflows) which stay untouched. If `mobile/src` or another consumer posts the three flags, confirm it still works because the new field is optional and the GET only adds a key. Record what you found in the commit body.

- [ ] **Step 2: Write the failing DTO test**

Create `libraries/nestjs-libraries/src/dtos/users/email-notifications.dto.test.ts`:

```ts
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { EmailNotificationsDto } from './email-notifications.dto';

const old = {
  sendSuccessEmails: true,
  sendFailureEmails: true,
  sendStreakEmails: true,
};

const errorsFor = (body: Record<string, unknown>) =>
  validate(plainToInstance(EmailNotificationsDto, body));

describe('EmailNotificationsDto', () => {
  it('accepts the three flags older clients send', async () => {
    expect(await errorsFor(old)).toHaveLength(0);
  });

  it('accepts the special day flag', async () => {
    expect(await errorsFor({ ...old, sendSpecialDayEmails: false })).toHaveLength(
      0
    );
  });

  it('rejects a special day flag that is not a boolean', async () => {
    expect(
      (await errorsFor({ ...old, sendSpecialDayEmails: 'no' })).length
    ).toBeGreaterThan(0);
  });

  it('still requires the three original flags', async () => {
    expect(
      (await errorsFor({ sendSpecialDayEmails: true })).length
    ).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `pnpm exec vitest run libraries/nestjs-libraries/src/dtos/users`
Expected: FAIL on "rejects a special day flag that is not a boolean" (the field is not validated yet, so `'no'` passes).

- [ ] **Step 4: Implement the DTO, schema and repository changes**

`email-notifications.dto.ts` becomes:

```ts
import { IsBoolean, IsOptional } from 'class-validator';

export class EmailNotificationsDto {
  @IsBoolean()
  sendSuccessEmails: boolean;

  @IsBoolean()
  sendFailureEmails: boolean;

  @IsBoolean()
  sendStreakEmails: boolean;

  // optional: clients that predate it only send the three flags above
  @IsOptional()
  @IsBoolean()
  sendSpecialDayEmails?: boolean;
}
```

`schema.prisma`, in `model User`, right after the `sendStreakEmails` line:

```prisma
  sendSpecialDayEmails  Boolean              @default(true)
```

`users.repository.ts`: add `sendSpecialDayEmails: true,` to the `select` of `getEmailNotifications` (after `sendStreakEmails: true,`) and `sendSpecialDayEmails: body.sendSpecialDayEmails,` to the `data` of `updateEmailNotifications` (after `sendStreakEmails: body.sendStreakEmails,`). `undefined` is ignored by Prisma, so an old client leaves the value as it was.

- [ ] **Step 5: Add the toggle to the settings card**

In `email-notifications.component.tsx`:

1. Add `sendSpecialDayEmails: boolean;` to `interface EmailNotifications`.
2. Add `sendSpecialDayEmails: true,` to the initial `useState` object.
3. Add, after `handleStreakEmailsChange`:

```tsx
  const handleSpecialDayEmailsChange = useCallback(
    (value: 'on' | 'off') => {
      updateSetting('sendSpecialDayEmails', value === 'on');
    },
    [updateSetting]
  );
```

4. Add a fourth row after the streak row, same markup:

```tsx
      <div className="flex items-center justify-between">
        <div className="flex flex-col">
          <div className="text-[14px]">
            {t('special_day_emails', 'Special Day Emails')}
          </div>
          <div className="text-[12px] text-customColor18">
            {t(
              'special_day_emails_description',
              'Receive an email on the day of your special days and the special days of your country'
            )}
          </div>
        </div>
        <Slider
          value={localSettings.sendSpecialDayEmails ? 'on' : 'off'}
          onChange={handleSpecialDayEmailsChange}
          fill={true}
        />
      </div>
```

- [ ] **Step 6: Regenerate the client and verify**

Run:
```
pnpm prisma-generate
pnpm exec vitest run libraries/nestjs-libraries
pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json
```
Expected: generate succeeds, all vitest tests pass (now including the 4 new DTO tests), frontend tsc has no errors. For the local database run `pnpm prisma-db-push` with the local `DATABASE_URL` (see the Local stack note in the session ledger) so Task 3 and Task 5 can read the column.

- [ ] **Step 7: Commit**

```bash
git add libraries/nestjs-libraries/src/database/prisma/schema.prisma libraries/nestjs-libraries/src/dtos/users libraries/nestjs-libraries/src/database/prisma/users/users.repository.ts apps/frontend/src/components/settings/email-notifications.component.tsx
git commit -m "feat(settings): add a special day e-mail opt-out"
```
(Trailer as in Global Constraints.)

---

### Task 3: The daily send path (repository, service, activity)

**Files:**
- Modify: `libraries/nestjs-libraries/src/database/prisma/custom-special-days/custom.special.day.repository.ts`
- Modify: `libraries/nestjs-libraries/src/database/prisma/custom-special-days/custom.special.day.service.ts`
- Modify: `apps/orchestrator/src/activities/email.activity.ts`

**Interfaces:**
- Consumes (Task 1): `getSpecialDayNamesOn`, `buildSpecialDayEmail`. (Task 2): `User.sendSpecialDayEmails`.
- Produces (used by Task 4): `EmailActivity.sendSpecialDayEmails({ cursor }: { cursor?: string }): Promise<string | null>`.

- [ ] **Step 1: Repository query**

In `custom.special.day.repository.ts` import the constant and inject the organization repository:

```ts
import { SPECIAL_DAY_COUNTRY_NONE } from '@gitroom/nestjs-libraries/special-days/special.days';
```

```ts
  constructor(
    private _customSpecialDay: PrismaRepository<'customSpecialDay'>,
    private _organization: PrismaRepository<'organization'>
  ) {}
```

Add the method (after `deleteCustomSpecialDay`):

```ts
  // the organizations that can have a special day today (a saved country that
  // is not turned off, or an own day), a page at a time for the daily e-mail
  getSpecialDayEmailPage(cursor?: string) {
    return this._organization.model.organization.findMany({
      where: {
        deletedAt: null,
        ...(cursor ? { id: { gt: cursor } } : {}),
        OR: [
          {
            AND: [
              { specialDayCountries: { isEmpty: false } },
              {
                NOT: {
                  specialDayCountries: { has: SPECIAL_DAY_COUNTRY_NONE },
                },
              },
            ],
          },
          { customSpecialDays: { some: { deletedAt: null } } },
        ],
      },
      select: {
        id: true,
        specialDayCountries: true,
        customSpecialDays: {
          where: { deletedAt: null },
          select: customSpecialDaySelect,
        },
        users: {
          select: {
            user: { select: { email: true, sendSpecialDayEmails: true } },
          },
        },
      },
      orderBy: { id: 'asc' },
      take: 100,
    });
  }
```

- [ ] **Step 2: Service method**

In `custom.special.day.service.ts` add imports:

```ts
import { EmailService } from '@gitroom/nestjs-libraries/services/email.service';
import { ioRedis } from '@gitroom/nestjs-libraries/redis/redis.service';
import {
  buildSpecialDayEmail,
  getSpecialDayNamesOn,
} from '@gitroom/nestjs-libraries/special-days/special.days';
```

Constructor becomes:

```ts
  constructor(
    private _customSpecialDayRepository: CustomSpecialDayRepository,
    private _emailService: EmailService
  ) {}
```

Add the method (after `deleteCustomSpecialDay`):

```ts
  // one page of the daily special day e-mail, 08:00 UTC; returns the last
  // organization id so the caller asks for the next page, null when over
  async sendDailyEmails(cursor?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const page =
      await this._customSpecialDayRepository.getSpecialDayEmailPage(cursor);

    for (const organization of page) {
      const names = getSpecialDayNamesOn(
        today,
        organization.specialDayCountries,
        organization.customSpecialDays
      );
      const recipients = organization.users.filter(
        ({ user }) => user.sendSpecialDayEmails
      );
      if (!names.length || !recipients.length) {
        continue;
      }

      // once a day for each organization, a retried page or a restart never
      // sends twice
      if (
        !(await ioRedis
          .set(
            `special_day_email:${today}:${organization.id}`,
            '1',
            'EX',
            86400,
            'NX'
          )
          .catch(() => 'OK'))
      ) {
        continue;
      }

      const { subject, html } = buildSpecialDayEmail(
        names,
        `${process.env.FRONTEND_URL}/launches`
      );
      for (const { user } of recipients) {
        await this._emailService
          .sendEmail(user.email, subject, html, 'bottom')
          .catch(() => {});
      }
    }

    return page.length ? page[page.length - 1].id : null;
  }
```

- [ ] **Step 3: Activity method**

In `email.activity.ts` import `CustomSpecialDayService` from `@gitroom/nestjs-libraries/database/prisma/custom-special-days/custom.special.day.service`, add `private _customSpecialDayService: CustomSpecialDayService` to the constructor, and add:

```ts
  @ActivityMethod()
  async sendSpecialDayEmails({ cursor }: { cursor?: string }) {
    return this._customSpecialDayService.sendDailyEmails(cursor);
  }
```

- [ ] **Step 4: Type-check**

Run:
```
pnpm exec tsc --noEmit -p apps/backend/tsconfig.json
pnpm exec tsc --noEmit -p apps/orchestrator/tsconfig.json
```
Expected: no error in the three touched files (`custom.special.day.repository.ts`, `custom.special.day.service.ts`, `email.activity.ts`). Backend still shows its 8 pre-existing unrelated errors; list any orchestrator error and check whether it exists on `origin/main` too before treating it as yours.

- [ ] **Step 5: Commit**

```bash
git add libraries/nestjs-libraries/src/database/prisma/custom-special-days apps/orchestrator/src/activities/email.activity.ts
git commit -m "feat(special-days): send the daily special day e-mail"
```
(Trailer as in Global Constraints.)

---

### Task 4: The daily workflow and its registration

**Files:**
- Create: `apps/orchestrator/src/workflows/special.day.email.workflow.ts`
- Modify: `apps/orchestrator/src/workflows/index.ts` (one line at the end)
- Modify: `libraries/nestjs-libraries/src/temporal/infinite.workflow.register.ts`

**Interfaces:**
- Consumes (Task 3): `EmailActivity.sendSpecialDayEmails`.

- [ ] **Step 1: The workflow**

Create `apps/orchestrator/src/workflows/special.day.email.workflow.ts`:

```ts
import {
  continueAsNew,
  proxyActivities,
  sleep,
  workflowInfo,
} from '@temporalio/workflow';
import type { EmailActivity } from '@gitroom/orchestrator/activities/email.activity';

const { sendSpecialDayEmails } = proxyActivities<EmailActivity>({
  startToCloseTimeout: '30 minute',
  retry: {
    maximumAttempts: 3,
    backoffCoefficient: 1,
    initialInterval: '2 minutes',
  },
});

const DAY = 86400000;
// 08:00 UTC is the same calendar day from UTC-8 to UTC+14
const SEND_HOUR_UTC = 8;

// Daily at 08:00 UTC: the members of every organization whose own or country
// special day is today get one e-mail. It sleeps first, so a deploy or a
// restart never sends outside the hour
export async function specialDayEmailWorkflow() {
  let loops = 0;
  while (true) {
    const now = Date.now();
    const today = new Date(now);
    today.setUTCHours(SEND_HOUR_UTC, 0, 0, 0);
    await sleep(
      today.getTime() > now ? today.getTime() - now : today.getTime() + DAY - now
    );

    // one page of organizations an activity, a failed day is tried again the
    // next day and the workflow keeps going
    try {
      let cursor: string | null = null;
      do {
        cursor = await sendSpecialDayEmails({ cursor: cursor || undefined });
      } while (cursor);
    } catch (err) {
      /** the next day **/
    }

    // keep the history small
    if (++loops >= 30 || workflowInfo().continueAsNewSuggested) {
      return await continueAsNew<typeof specialDayEmailWorkflow>();
    }
  }
}
```

- [ ] **Step 2: Export it**

Append to `apps/orchestrator/src/workflows/index.ts`:

```ts
export * from './special.day.email.workflow';
```

- [ ] **Step 3: Start it with the other infinite workflows**

In `infinite.workflow.register.ts`, inside `if (!!process.env.RUN_CRON) {`, after the `mediaCleanupWorkflow` block, add the same block shape:

```ts
      try {
        await this._temporalService.client
          ?.getRawClient()
          ?.workflow?.start('specialDayEmailWorkflow', {
            workflowId: 'special-day-email-workflow',
            taskQueue: 'main',
          });
      } catch (err) {}
```

- [ ] **Step 4: Type-check**

Run: `pnpm exec tsc --noEmit -p apps/orchestrator/tsconfig.json`
Expected: no error in the three touched files.

- [ ] **Step 5: Commit**

```bash
git add apps/orchestrator/src/workflows/special.day.email.workflow.ts apps/orchestrator/src/workflows/index.ts libraries/nestjs-libraries/src/temporal/infinite.workflow.register.ts
git commit -m "feat(orchestrator): add the daily special day e-mail workflow"
```
(Trailer as in Global Constraints.)

---

### Task 5: Verify locally and draft the PR body

**Files:** none committed. Scratch only under `.superpowers/scratch/` (git-ignored) and the session scratchpad.

- [ ] **Step 1: Whole test run and types**

Run:
```
pnpm exec vitest run libraries/nestjs-libraries
pnpm exec tsc --noEmit -p apps/frontend/tsconfig.json
```
Expected: all vitest tests pass; frontend tsc clean.

- [ ] **Step 2: Run the service against the local database**

Local stack: Postgres/Redis/Temporal in Docker (`DATABASE_URL`, `REDIS_URL`, `TEMPORAL_ADDRESS` forced to the local services as in the earlier runs), column added with `pnpm prisma-db-push`. Write a throwaway script in `.superpowers/scratch/` (resolve the `@gitroom/*` aliases with `ts-node` + `tsconfig-paths`, or run it through `pnpm exec ts-node -r tsconfig-paths/register -P tsconfig.json`) that:
1. builds `new PrismaService()`, `new CustomSpecialDayRepository(new PrismaRepository(prisma), new PrismaRepository(prisma))` and `new CustomSpecialDayService(repository, fakeEmail)` where `fakeEmail.sendEmail` prints its arguments;
2. finds the local QA organization (`QA Special Days Test`), creates a custom day dated today (UTC) with a name containing `<b>&</b>`;
3. calls `service.sendDailyEmails()` and expects the fake to print one mail per member with the flag on, name escaped in the HTML, subject plain;
4. calls it again and expects no second mail (the Redis key);
5. sets one member's `sendSpecialDayEmails` to `false`, deletes the Redis key, calls again and expects that member skipped;
6. cleans up: soft-delete the custom day, restore the flag, delete the Redis key.
Expected: the six outcomes above. Note anything that differs.

- [ ] **Step 3: Check the workflow in Temporal**

Start the orchestrator against the local services with `RUN_CRON=true`, then confirm in the Temporal UI (or `temporal workflow describe`) that `special-day-email-workflow` is Running with a timer until the next 08:00 UTC and that no other worker error appears in the orchestrator log. If the orchestrator cannot be started locally, say so in the PR body instead of claiming it.

- [ ] **Step 4: Check the settings card in the browser**

With backend and frontend dev servers running, open Settings, toggle the new "Special Day Emails" slider off and on, reload, and confirm it keeps the value and the other three sliders are unchanged. `GET /user/email-notifications` returns `sendSpecialDayEmails`; `POST` with only the three old flags returns 201 and leaves the value alone.

- [ ] **Step 5: Draft the PR body**

Write `C:\Users\aerda\AppData\Local\Temp\claude\s\114140851420\scratchpad\pr-body-special-day-emails.md` following `.github/PULL_REQUEST_TEMPLATE.md`: a detailed "What kind of change" (feature; orchestrator, backend, settings screen; the workflow, activity method, repository query, `User.sendSpecialDayEmails`; what stayed the same), why, a numbered `1. [ ]` `# QA` section a reviewer can run, honest "not verified" list (real mail delivery, 08:00 UTC firing, mobile client), the deploy note (`prisma db push` runs when the container starts, additive column, existing users default to receiving the mail), and the trailer `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. Do not push or open the PR; the user decides.
