import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { AuthService } from '@gitroom/helpers/auth/auth.service';
import { UsersService } from '@gitroom/nestjs-libraries/database/prisma/users/users.service';
import { WaitlistService } from '@gitroom/nestjs-libraries/database/prisma/waitlist/waitlist.service';
import { JoinWaitlistDto } from '@gitroom/nestjs-libraries/dtos/waitlist/join.waitlist.dto';
import { ThrottlerRealIpGuard } from '@gitroom/nestjs-libraries/throttler/throttler.provider';

@ApiTags('Waitlist')
@Controller(['/waitlist', '/api/waitlist'])
export class WaitlistController {
  constructor(
    private readonly _waitlistService: WaitlistService,
    private readonly _usersService: UsersService
  ) {}

  @Post('/')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerRealIpGuard)
  @Throttle({ default: { limit: 10, ttl: 3600000 } })
  async join(@Body() body: JoinWaitlistDto, @Req() req: Request) {
    // Honeypot anti-spam trap: silently succeed without saving
    if (body.website && body.website.trim().length > 0) {
      return { success: true, alreadyJoined: false };
    }

    let userId: string | null = null;
    try {
      const auth = (req.headers.auth as string) || req.cookies?.auth;
      if (auth) {
        const payload = AuthService.verifyJWT(auth) as { id?: string } | null;
        if (payload?.id && typeof payload.id === 'string') {
          const user = await this._usersService.getUserById(payload.id);
          if (user?.id) {
            userId = user.id;
          }
        }
      }
    } catch {
      userId = null;
    }

    return this._waitlistService.joinWaitlist({
      email: body.email,
      userId,
      selectedPlan: body.selected_plan,
      triggerSource: body.trigger_source,
    });
  }
}
