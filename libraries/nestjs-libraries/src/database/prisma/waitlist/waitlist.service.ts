import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { WaitlistRepository } from '@gitroom/nestjs-libraries/database/prisma/waitlist/waitlist.repository';

@Injectable()
export class WaitlistService {
  constructor(private readonly _waitlistRepository: WaitlistRepository) {}

  async joinWaitlist(params: {
    email: string;
    userId?: string | null;
    selectedPlan?: string;
    triggerSource?: string;
  }): Promise<{ success: boolean; alreadyJoined: boolean; id?: string }> {
    const normalizedEmail = params.email.trim().toLowerCase();
    const selectedPlan =
      (params.selectedPlan || '').trim().slice(0, 64) || 'pro_monthly';
    const triggerSource =
      (params.triggerSource || '').trim().slice(0, 100) || 'pricing_page';

    const existing = await this._waitlistRepository.findByEmail(normalizedEmail);
    if (existing) {
      return {
        success: true,
        alreadyJoined: true,
      };
    }

    try {
      const created = await this._waitlistRepository.create({
        email: normalizedEmail,
        userId: params.userId ?? null,
        selectedPlan,
        triggerSource,
      });

      return {
        success: true,
        alreadyJoined: false,
        id: created.id,
      };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        return {
          success: true,
          alreadyJoined: true,
        };
      }
      throw err;
    }
  }

  listWaitlist(params: {
    page: number;
    limit: number;
    search?: string;
    plan?: string;
  }) {
    return this._waitlistRepository.list(params);
  }

  async deleteWaitlistEntry(id: string): Promise<{ deleted: boolean }> {
    const result = await this._waitlistRepository.deleteById(id);
    return { deleted: result.count > 0 };
  }
}
