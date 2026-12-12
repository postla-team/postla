import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { Injectable } from '@nestjs/common';
import { CustomSpecialDayDto } from '@gitroom/nestjs-libraries/dtos/special-days/custom.special.day.dto';
import { SPECIAL_DAY_COUNTRY_NONE } from '@gitroom/nestjs-libraries/special-days/special.days';

const customSpecialDaySelect = {
  id: true,
  name: true,
  date: true,
  repeatYearly: true,
} as const;

@Injectable()
export class CustomSpecialDayRepository {
  constructor(
    private _customSpecialDay: PrismaRepository<'customSpecialDay'>,
    private _organization: PrismaRepository<'organization'>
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
}
