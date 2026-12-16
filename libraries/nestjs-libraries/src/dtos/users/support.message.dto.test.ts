import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { SupportMessageDto } from './support.message.dto';

const message = { subject: 'Cannot connect a channel', message: 'Details' };

const errorsFor = (body: Record<string, unknown>) =>
  validate(plainToInstance(SupportMessageDto, body));

describe('SupportMessageDto', () => {
  it('accepts a subject and a message', async () => {
    expect(await errorsFor(message)).toHaveLength(0);
  });

  it('requires both fields', async () => {
    expect(await errorsFor({ ...message, subject: '' })).toHaveLength(1);
    expect(await errorsFor({ ...message, message: '' })).toHaveLength(1);
  });

  it('limits the length of both fields', async () => {
    expect(
      await errorsFor({ ...message, subject: 'a'.repeat(151) })
    ).toHaveLength(1);
    expect(
      await errorsFor({ ...message, message: 'a'.repeat(5001) })
    ).toHaveLength(1);
  });
});
