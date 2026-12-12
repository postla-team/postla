import { IsBoolean, IsOptional } from 'class-validator';

export class EmailNotificationsDto {
  @IsBoolean()
  sendSuccessEmails: boolean;

  @IsBoolean()
  sendFailureEmails: boolean;

  @IsBoolean()
  sendStreakEmails: boolean;

  // optional: clients that predate it only send the three flags above
  @IsOptional()
  @IsBoolean()
  sendSpecialDayEmails?: boolean;
}
