import { HttpException, Injectable } from '@nestjs/common';
import { CustomSpecialDayRepository } from '@gitroom/nestjs-libraries/database/prisma/custom-special-days/custom.special.day.repository';
import { CustomSpecialDayDto } from '@gitroom/nestjs-libraries/dtos/special-days/custom.special.day.dto';
import { EmailService } from '@gitroom/nestjs-libraries/services/email.service';
import { ioRedis } from '@gitroom/nestjs-libraries/redis/redis.service';
import {
  buildSpecialDayEmail,
  getSpecialDayNamesOn,
} from '@gitroom/nestjs-libraries/special-days/special.days';

const CUSTOM_SPECIAL_DAY_LIMIT = 100;

@Injectable()
export class CustomSpecialDayService {
  constructor(
    private _customSpecialDayRepository: CustomSpecialDayRepository,
    private _emailService: EmailService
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
}
