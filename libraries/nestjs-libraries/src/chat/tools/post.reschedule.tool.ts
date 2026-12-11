import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { SubscriptionService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { getTierPricing } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import { isPlanLimitsEnforced } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

dayjs.extend(utc);

@Injectable()
export class PostRescheduleTool implements AgentToolInterface {
  constructor(
    private _postsService: PostsService,
    private _subscriptionService: SubscriptionService
  ) {}

  name = 'postRescheduleTool';
  optionalOnSelfHosted = true;

  run() {
    return createTool({
      id: 'postRescheduleTool',
      mcp: {
        annotations: {
          title: 'Reschedule Post',
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      description: `
Change the scheduled publish date and time of an existing post (QUEUE, DRAFT, or ERROR) that has NOT been published yet.
Only the publish date/time (and workflow schedule) changes — the post content, media attachments, and platform settings stay untouched.
Find the post first (using postsListTool) and pass its main post "id" along with the new "date" in ISO 8601 UTC format.
Cannot be used on already PUBLISHED posts or comment ids.
If the reschedule fails, the result contains output.errors describing why.
`,
      inputSchema: z.object({
        id: z.string().describe('The "id" of the main post to reschedule'),
        date: z
          .string()
          .describe(
            "The new publish date and time in ISO 8601 UTC format (e.g. 2026-12-06T18:00:00.000Z). Times the user states are in the user's own timezone, convert them to UTC (ask the user for their timezone if you don't know it)"
          ),
      }),
      outputSchema: z.object({
        output: z
          .object({
            postId: z.string(),
            publishDate: z.string(),
            state: z.string(),
          })
          .or(z.object({ errors: z.string() })),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const organizationId = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        ).id;

        const parsed = dayjs.utc(inputData.date);
        if (!parsed.isValid()) {
          return {
            output: {
              errors:
                'Invalid date format. Pass a valid ISO 8601 UTC date-time string.',
            },
          };
        }

        const [post] = await this._postsService.getPostsRecursively(
          inputData.id,
          false,
          organizationId,
          true
        );

        if (!post) {
          return { output: { errors: 'Post not found' } };
        }

        if (post.parentPostId) {
          return {
            output: {
              errors:
                'This id belongs to a comment, pass the id of the main post',
            },
          };
        }

        if (post.state === 'PUBLISHED') {
          return {
            output: {
              errors: 'Cannot reschedule a post that has already been published',
            },
          };
        }

        if (isPlanLimitsEnforced() && post.state !== 'DRAFT') {
          const sub =
            await this._subscriptionService.getSubscriptionByOrganizationId(
              organizationId
            );
          const tierPricing = getTierPricing(sub?.subscriptionTier || 'FREE');
          if (tierPricing.max_schedule_days) {
            const maxDate = dayjs
              .utc()
              .add(tierPricing.max_schedule_days, 'day')
              .endOf('day');
            if (parsed.isAfter(maxDate)) {
              return {
                output: {
                  errors: `Your current plan only allows scheduling up to ${tierPricing.max_schedule_days} days ahead.`,
                },
              };
            }
          }
        }

        try {
          const updated = await this._postsService.changeDate(
            organizationId,
            post.id,
            parsed.toISOString(),
            'schedule'
          );

          return {
            output: {
              postId: updated.id,
              publishDate: updated.publishDate.toISOString(),
              state: updated.state,
            },
          };
        } catch (err: any) {
          return {
            output: {
              errors: err?.message || 'Failed to reschedule the post',
            },
          };
        }
      },
    });
  }
}
