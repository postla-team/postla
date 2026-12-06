import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';

@Injectable()
export class WaitlistRepository {
  constructor(
    private readonly _waitlist: PrismaRepository<'earlyAccessWaitlist'>
  ) {}

  findByEmail(email: string) {
    return this._waitlist.model.earlyAccessWaitlist.findUnique({
      where: { email },
    });
  }

  create(data: {
    email: string;
    userId?: string | null;
    selectedPlan: string;
    triggerSource: string;
  }) {
    return this._waitlist.model.earlyAccessWaitlist.create({
      data: {
        email: data.email,
        userId: data.userId ?? null,
        selectedPlan: data.selectedPlan,
        triggerSource: data.triggerSource,
      },
    });
  }

  async list(params: {
    page: number;
    limit: number;
    search?: string;
    plan?: string;
  }) {
    const where: Prisma.EarlyAccessWaitlistWhereInput = {};
    if (params.plan) {
      where.selectedPlan = params.plan;
    }
    if (params.search) {
      where.OR = [
        { email: { contains: params.search, mode: 'insensitive' } },
        { triggerSource: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    const [items, total, grouped] = await Promise.all([
      this._waitlist.model.earlyAccessWaitlist.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: params.page * params.limit,
        take: params.limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      this._waitlist.model.earlyAccessWaitlist.count({ where }),
      this._waitlist.model.earlyAccessWaitlist.groupBy({
        by: ['selectedPlan'],
        _count: { _all: true },
      }),
    ]);

    return {
      items,
      total,
      page: params.page,
      limit: params.limit,
      planCounts: grouped.map((g) => ({
        plan: g.selectedPlan,
        count: g._count._all,
      })),
    };
  }

  deleteById(id: string) {
    return this._waitlist.model.earlyAccessWaitlist.deleteMany({
      where: { id },
    });
  }
}
