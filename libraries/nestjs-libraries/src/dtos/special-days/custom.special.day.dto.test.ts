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
