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
