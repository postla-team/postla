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
