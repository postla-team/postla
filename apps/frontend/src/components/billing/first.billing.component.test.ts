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

const billingSource = readFileSync(
  join(__dirname, 'first.billing.component.tsx'),
  'utf8'
);

const mediaSource = readFileSync(
  join(__dirname, '../media/media.component.tsx'),
  'utf8'
);

const earlyAccessModalSource = readFileSync(
  join(__dirname, '../early-access/early-access.modal.tsx'),
  'utf8'
);

const featureKeys = [
  ...new Set(billingSource.match(/(?<=')billing_[a-z_]+(?=')/g)),
];

describe('plan card features', () => {
  it.each(['en', 'tr'])('never list the same text twice in %s', (language) => {
    const locale = readLocale(language);
    const texts = featureKeys
      .filter((key) => locale[key])
      .map((key) => locale[key].toLocaleLowerCase(language));

    expect(texts).toEqual([...new Set(texts)]);
  });

  it('tell how long published videos are kept', () => {
    expect(billingSource).toContain("key: 'billing_media_retention'");
    expect(billingSource).toContain('prefix: currentPricing.media_retention_days');
    expect(readLocale('en').billing_media_retention).toBeTruthy();
    expect(readLocale('tr').billing_media_retention).toBeTruthy();
  });
});

describe('media library retention note', () => {
  it('says that other files are not deleted', () => {
    expect(mediaSource).toContain("'media_retention_other_files'");
    expect(readLocale('en').media_retention_other_files).toBeTruthy();
    expect(readLocale('tr').media_retention_other_files).toBeTruthy();
  });

  it('reflects the 25 GB – 300 GB paid storage range in modal and locales', () => {
    expect(earlyAccessModalSource).toContain('25 GB – 300 GB');
    expect(earlyAccessModalSource).not.toContain('500 GB');
    expect(readLocale('en').early_access_trigger_storage_quota).toContain(
      '25 GB – 300 GB'
    );
    expect(readLocale('tr').early_access_trigger_storage_quota).toContain(
      '25 GB – 300 GB'
    );
  });
});
