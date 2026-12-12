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
