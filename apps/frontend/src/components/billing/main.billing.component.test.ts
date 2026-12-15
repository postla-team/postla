import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

const readLocale = (language: string): Record<string, string> =>
  JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../../../libraries/react-shared-libraries/src/translation/locales',
        language,
        'translation.json'
      ),
      'utf8'
    )
  );

const componentSource = readFileSync(
  join(__dirname, 'main.billing.component.tsx'),
  'utf8'
);

describe('billing_card_declined_note', () => {
  const en = readLocale('en');
  const tr = readLocale('tr');

  it('has a text in en and tr', () => {
    expect(en.billing_card_declined_note).toBeTruthy();
    expect(tr.billing_card_declined_note).toBeTruthy();
  });

  it('matches the fallback text used in the component', () => {
    expect(componentSource).toContain(`'${en.billing_card_declined_note}'`);
  });

  it('suggests another or virtual card without naming a brand', () => {
    expect(en.billing_card_declined_note).toContain('virtual card');
    expect(tr.billing_card_declined_note).toContain('sanal kart');
    for (const text of [
      en.billing_card_declined_note,
      tr.billing_card_declined_note,
      componentSource,
    ]) {
      expect(text.toLowerCase()).not.toContain('papara');
    }
  });

  it('is shown only while there is no subscription', () => {
    expect(componentSource).toMatch(
      /\{!subscription\?\.\id && \([\s\S]{0,200}'billing_card_declined_note'/
    );
  });
});

describe('billing_meta_limit_notice', () => {
  const en = readLocale('en');
  const tr = readLocale('tr');
  const pricingSource = readFileSync(
    join(__dirname, '../pricing/pricing.page.tsx'),
    'utf8'
  );

  it('has a title and a body in en and tr', () => {
    for (const locale of [en, tr]) {
      expect(locale.billing_meta_limit_notice_title).toBeTruthy();
      expect(locale.billing_meta_limit_notice_body).toBeTruthy();
    }
  });

  it('matches the fallback texts used on the billing page and the pricing page', () => {
    expect(componentSource).toContain(`'${en.billing_meta_limit_notice_title}'`);
    expect(componentSource).toContain(`'${en.billing_meta_limit_notice_body}'`);
    expect(pricingSource).toContain(`'${tr.billing_meta_limit_notice_title}'`);
    expect(pricingSource).toContain(`'${tr.billing_meta_limit_notice_body}'`);
  });

  it('is shown above the plan cards on both pages', () => {
    expect(componentSource).toMatch(
      /'billing_meta_limit_notice_body'[\s\S]*plans\.map/
    );
    expect(pricingSource).toMatch(
      /'billing_meta_limit_notice_body'[\s\S]*EARLY_ACCESS_PLANS\.map/
    );
  });

  it('does not promise a date', () => {
    expect(en.billing_meta_limit_notice_body).toContain('depends on the outcome');
    expect(tr.billing_meta_limit_notice_body).toContain('sonuçlanmasına bağlıdır');
  });
});
