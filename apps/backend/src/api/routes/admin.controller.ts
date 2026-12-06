import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { GetUserFromRequest } from '@gitroom/nestjs-libraries/user/user.from.request';
import { Prisma, SubscriptionTier, User } from '@prisma/client';
import { ApiTags } from '@nestjs/swagger';
import { ErrorsService } from '@gitroom/nestjs-libraries/database/prisma/errors/errors.service';
import { AdminStatsService } from '@gitroom/nestjs-libraries/database/prisma/admin-stats/admin-stats.service';
import { WaitlistService } from '@gitroom/nestjs-libraries/database/prisma/waitlist/waitlist.service';
import { PrismaService } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { pricing } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import {
  ByokAiService,
  ListByokModelsPayload,
  ServerAiConfig,
  ServerAiSlotConfig,
} from '@gitroom/nestjs-libraries/ai/byok-ai.service';
import dayjs from 'dayjs';

const ALLOWED_ADMIN_TIERS = ['FREE', 'STANDARD', 'TEAM', 'PRO', 'ULTIMATE'] as const;

@ApiTags('Admin')
@Controller('/admin')
export class AdminController {
  constructor(
    private _errorsService: ErrorsService,
    private _adminStatsService: AdminStatsService,
    private _waitlistService: WaitlistService,
    private _prisma: PrismaService,
    private _byokAiService: ByokAiService
  ) {}

  private assertSuperAdmin(user: User) {
    if (!user?.isSuperAdmin) {
      throw new HttpException('Unauthorized', 400);
    }
  }

  @Get('/errors')
  async listErrors(
    @GetUserFromRequest() user: User,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('platform') platform?: string,
    @Query('email') email?: string,
    @Query('unknownFirst') unknownFirst?: string
  ) {
    this.assertSuperAdmin(user);
    return this._errorsService.listErrors({
      page: page ? parseInt(page, 10) : 0,
      limit: limit ? parseInt(limit, 10) : 20,
      platform: platform || undefined,
      email: email || undefined,
      unknownFirst: unknownFirst === 'true' || unknownFirst === '1',
    });
  }

  @Get('/errors/platforms')
  async listPlatforms(@GetUserFromRequest() user: User) {
    this.assertSuperAdmin(user);
    return this._errorsService.listPlatforms();
  }

  @Get('/stats')
  async getStats(
    @GetUserFromRequest() user: User,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('unknownOnly') unknownOnly?: string
  ) {
    this.assertSuperAdmin(user);

    const fromDate = from ? dayjs(from) : dayjs().subtract(30, 'day');
    const toDate = to ? dayjs(to) : dayjs();

    return this._adminStatsService.getStats({
      from: fromDate.startOf('day').toDate(),
      to: toDate.endOf('day').toDate(),
      unknownOnly: unknownOnly === 'true' || unknownOnly === '1',
    });
  }

  @Get('/waitlist')
  async listWaitlist(
    @GetUserFromRequest() user: User,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('plan') plan?: string
  ) {
    this.assertSuperAdmin(user);
    const parsedPage = Math.max(0, Number.parseInt(page || '0', 10) || 0);
    const parsedLimit = Math.min(
      100,
      Math.max(1, Number.parseInt(limit || '25', 10) || 25)
    );
    return this._waitlistService.listWaitlist({
      page: parsedPage,
      limit: parsedLimit,
      search: search?.trim() || undefined,
      plan: plan?.trim() || undefined,
    });
  }

  @Delete('/waitlist/:id')
  async deleteWaitlist(
    @GetUserFromRequest() user: User,
    @Param('id') id: string
  ) {
    this.assertSuperAdmin(user);
    return this._waitlistService.deleteWaitlistEntry(id);
  }

  @Get('/users')
  async listUsers(
    @GetUserFromRequest() user: User,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('tier') tier?: string
  ) {
    this.assertSuperAdmin(user);
    const parsedPage = Math.max(0, Number.parseInt(page || '0', 10) || 0);
    const parsedLimit = Math.min(
      100,
      Math.max(1, Number.parseInt(limit || '25', 10) || 25)
    );
    const normalizedSearch = search?.trim();
    const normalizedTier = tier?.trim().toUpperCase();

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
    };

    if (normalizedSearch) {
      where.OR = [
        { email: { contains: normalizedSearch, mode: 'insensitive' } },
        { name: { contains: normalizedSearch, mode: 'insensitive' } },
      ];
    }

    if (normalizedTier === 'FREE') {
      where.organizations = {
        some: {
          disabled: false,
          organization: {
            OR: [
              { subscription: null },
              { subscription: { deletedAt: { not: null } } },
            ],
          },
        },
      };
    } else if (
      normalizedTier === 'STANDARD' ||
      normalizedTier === 'TEAM' ||
      normalizedTier === 'PRO' ||
      normalizedTier === 'ULTIMATE'
    ) {
      where.organizations = {
        some: {
          disabled: false,
          organization: {
            subscription: {
              is: {
                subscriptionTier: normalizedTier as SubscriptionTier,
                deletedAt: null,
              },
            },
          },
        },
      };
    }

    const [users, total, totalUsers, paidOrgs, totalChannels, waitlistCount] =
      await Promise.all([
        this._prisma.user.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: parsedPage * parsedLimit,
          take: parsedLimit,
          select: {
            id: true,
            email: true,
            name: true,
            providerName: true,
            activated: true,
            isSuperAdmin: true,
            createdAt: true,
            lastOnline: true,
            organizations: {
              where: { disabled: false },
              select: {
                id: true,
                role: true,
                organization: {
                  select: {
                    id: true,
                    name: true,
                    subscription: {
                      select: {
                        subscriptionTier: true,
                        period: true,
                        deletedAt: true,
                      },
                    },
                    _count: {
                      select: {
                        Integration: { where: { deletedAt: null } },
                        post: { where: { deletedAt: null } },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
        this._prisma.user.count({ where }),
        this._prisma.user.count({ where: { deletedAt: null } }),
        this._prisma.subscription.count({ where: { deletedAt: null } }),
        this._prisma.integration.count({ where: { deletedAt: null } }),
        this._prisma.earlyAccessWaitlist.count(),
      ]);

    const items = users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      providerName: u.providerName,
      activated: u.activated,
      isSuperAdmin: u.isSuperAdmin,
      createdAt: u.createdAt,
      lastOnline: u.lastOnline,
      organizations: u.organizations.map((uo) => {
        const sub = uo.organization.subscription;
        const activeSub = sub && !sub.deletedAt ? sub : null;
        return {
          userOrgId: uo.id,
          orgId: uo.organization.id,
          orgName: uo.organization.name,
          role: uo.role,
          tier: activeSub ? activeSub.subscriptionTier : 'FREE',
          period: activeSub ? activeSub.period : null,
          channelsCount: uo.organization._count.Integration,
          postsCount: uo.organization._count.post,
        };
      }),
    }));

    return {
      items,
      total,
      page: parsedPage,
      limit: parsedLimit,
      summary: {
        totalUsers,
        paidOrgs,
        totalChannels,
        waitlistCount,
      },
    };
  }

  @Post('/users/tier')
  async updateUserTier(
    @GetUserFromRequest() user: User,
    @Body() body: { orgId: string; tier: string; period?: string }
  ) {
    this.assertSuperAdmin(user);
    const orgId = body?.orgId?.trim();
    const tier = body?.tier?.trim().toUpperCase();
    if (
      !orgId ||
      !ALLOWED_ADMIN_TIERS.includes(
        tier as (typeof ALLOWED_ADMIN_TIERS)[number]
      )
    ) {
      throw new HttpException('Invalid tier or orgId', 400);
    }

    if (tier === 'FREE') {
      await this._prisma.subscription.deleteMany({
        where: { organizationId: orgId },
      });
      await this._prisma.organization.updateMany({
        where: {
          id: orgId,
          AND: [
            { paymentId: { not: null } },
            { NOT: { paymentId: { startsWith: 'cus_' } } },
          ],
        },
        data: { paymentId: null },
      });
      return { success: true, orgId, tier: 'FREE' };
    }

    const period = body?.period === 'YEARLY' ? 'YEARLY' : 'MONTHLY';
    const totalChannels = pricing[tier]?.channel || 5;

    await this._prisma.subscription.upsert({
      where: { organizationId: orgId },
      create: {
        organizationId: orgId,
        subscriptionTier: tier as SubscriptionTier,
        period,
        totalChannels,
        provider: 'admin',
        isLifetime: false,
      },
      update: {
        subscriptionTier: tier as SubscriptionTier,
        period,
        totalChannels,
        provider: 'admin',
        deletedAt: null,
        cancelAt: null,
      },
    });

    return { success: true, orgId, tier, period };
  }

  @Get('/ai-config')
  async getServerAiConfig(@GetUserFromRequest() user: User) {
    this.assertSuperAdmin(user);
    return this._byokAiService.getAdminServerAiConfig();
  }

  @Post('/ai-config')
  async saveServerAiConfig(
    @GetUserFromRequest() user: User,
    @Body() body: ServerAiConfig
  ) {
    this.assertSuperAdmin(user);
    return this._byokAiService.saveAdminServerAiConfig(body);
  }

  @Post('/ai-config/test')
  async testServerAiSlot(
    @GetUserFromRequest() user: User,
    @Body() body: Partial<ServerAiSlotConfig>
  ) {
    this.assertSuperAdmin(user);
    return this._byokAiService.testServerSlot(body);
  }

  @Post('/ai-config/models')
  async listServerAiModels(
    @GetUserFromRequest() user: User,
    @Body() body: ListByokModelsPayload
  ) {
    this.assertSuperAdmin(user);
    return this._byokAiService.listServerProviderModels(body);
  }
}
