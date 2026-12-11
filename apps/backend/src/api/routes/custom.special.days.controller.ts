import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { GetOrgFromRequest } from '@gitroom/nestjs-libraries/user/org.from.request';
import { Organization } from '@prisma/client';
import { ApiTags } from '@nestjs/swagger';
import { CustomSpecialDayService } from '@gitroom/nestjs-libraries/database/prisma/custom-special-days/custom.special.day.service';
import { CustomSpecialDayDto } from '@gitroom/nestjs-libraries/dtos/special-days/custom.special.day.dto';

@ApiTags('Custom Special Days')
@Controller('/custom-special-days')
export class CustomSpecialDaysController {
  constructor(private _customSpecialDayService: CustomSpecialDayService) {}

  @Get('/')
  getCustomSpecialDays(@GetOrgFromRequest() org: Organization) {
    return this._customSpecialDayService.getCustomSpecialDaysByOrgId(org.id);
  }

  @Post('/')
  createCustomSpecialDay(
    @GetOrgFromRequest() org: Organization,
    @Body() body: CustomSpecialDayDto
  ) {
    return this._customSpecialDayService.createCustomSpecialDay(org.id, body);
  }

  @Delete('/:id')
  deleteCustomSpecialDay(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string
  ) {
    return this._customSpecialDayService.deleteCustomSpecialDay(org.id, id);
  }
}
