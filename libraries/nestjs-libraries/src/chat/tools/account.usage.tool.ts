import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { MediaService } from '@gitroom/nestjs-libraries/database/prisma/media/media.service';
import { IntegrationService } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service';
import { ByokAiService } from '@gitroom/nestjs-libraries/ai/byok-ai.service';
import { getTierPricing } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import {
  formatStorageSize,
  MAX_SINGLE_REQUEST_VIDEO_BYTES,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class AccountUsageTool implements AgentToolInterface {
  constructor(
    private _mediaService: MediaService,
    private _integrationService: IntegrationService,
    private _byokAiService: ByokAiService
  ) {}

  name = 'accountUsageTool';
  optionalOnSelfHosted = true;

  run() {
    return createTool({
      id: 'accountUsageTool',
      mcp: {
        annotations: {
          title: 'Account Plan & Usage',
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      description: `
Get the user's current Postla workspace plan tier, connected channel limits, R2 media storage usage & limits, per-file image/video upload size caps, and monthly AI message quota / active provider details.
Call this when the user asks about remaining storage, channel slots, upload size limits, or remaining AI messages.
`,
      inputSchema: z.object({}),
      outputSchema: z.object({
        output: z
          .object({
            plan: z.object({
              tier: z.string(),
              maxChannels: z.number(),
              connectedChannels: z.number(),
              remainingChannels: z.number(),
              maxPostsPerMonth: z.number(),
              maxScheduleDays: z.number().nullable(),
              maxAutomationRunsPerMonth: z.number(),
            }),
            storage: z.object({
              usedBytes: z.number(),
              maxBytes: z.number(),
              remainingBytes: z.number(),
              usedFormatted: z.string(),
              maxFormatted: z.string(),
              remainingFormatted: z.string(),
              maxVideoUploadMb: z.number(),
              maxImageUploadMb: z.number(),
              publishedVideoRetentionDays: z.number(),
            }),
            ai: z.object({
              source: z.string(),
              provider: z.string().nullable(),
              model: z.string().nullable(),
              quota: z
                .object({
                  used: z.number(),
                  limit: z.number(),
                  remaining: z.number(),
                  month: z.string(),
                  unlimited: z.boolean(),
                })
                .nullable(),
            }),
          })
          .or(z.object({ errors: z.string() })),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const organizationId = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        ).id;

        try {
          const [storage, integrations] = await Promise.all([
            this._mediaService.getStorageStats(organizationId),
            this._integrationService.getIntegrationsList(organizationId),
          ]);

          const tierPricing = getTierPricing(storage.tier);
          const aiConfig = await this._byokAiService.getPublicConfig(
            organizationId,
            storage.tier
          );

          const activeChannels = integrations.filter((i) => !i.disabled).length;
          const maxChannels = tierPricing.channel ?? 0;
          const remainingBytes = Math.max(0, storage.maxBytes - storage.usedBytes);

          return {
            output: {
              plan: {
                tier: storage.tier,
                maxChannels,
                connectedChannels: activeChannels,
                remainingChannels: Math.max(0, maxChannels - activeChannels),
                maxPostsPerMonth: tierPricing.posts_per_month,
                maxScheduleDays: tierPricing.max_schedule_days ?? null,
                maxAutomationRunsPerMonth: tierPricing.automation_runs,
              },
              storage: {
                usedBytes: storage.usedBytes,
                maxBytes: storage.maxBytes,
                remainingBytes,
                usedFormatted: formatStorageSize(storage.usedBytes),
                maxFormatted: formatStorageSize(storage.maxBytes),
                remainingFormatted: formatStorageSize(remainingBytes),
                maxVideoUploadMb: Math.min(
                  tierPricing.max_upload_size_mb,
                  MAX_SINGLE_REQUEST_VIDEO_BYTES / 1024 / 1024
                ),
                maxImageUploadMb: tierPricing.max_image_size_mb,
                publishedVideoRetentionDays: storage.retentionDays,
              },
              ai: {
                source: aiConfig.source,
                provider: aiConfig.provider,
                model: aiConfig.model,
                quota: aiConfig.quota ?? null,
              },
            },
          };
        } catch (err: any) {
          return {
            output: {
              errors: err?.message || 'Failed to read account usage',
            },
          };
        }
      },
    });
  }
}
