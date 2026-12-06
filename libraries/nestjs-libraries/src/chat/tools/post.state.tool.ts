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
export class PostStateTool implements AgentToolInterface {
  constructor(
    private _postsService: PostsService,
    private _subscriptionService: SubscriptionService
  ) {}

  name = 'postStateTool';
  optionalOnSelfHosted = true;

  run() {
    return createTool({
      id: 'postStateTool',
      mcp: {
        annotations: {
          title: 'Change Post Status',
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      description: `
Change the workflow state of an existing post that has NOT been published yet:
- "draft": move a scheduled/queued or errored post back to DRAFT without deleting it.
- "schedule": promote a DRAFT or retry an ERROR post into QUEUE keeping its existing future publish date.
- "now": publish a DRAFT, QUEUE, or ERROR post immediately right now (sets publish date to now and queues immediate execution).
Always ask for explicit user confirmation before using action "now".
Find the post first with postsListTool and pass its main post "id".
`,
      inputSchema: z.object({
        id: z.string().describe('The "id" of the main post'),
        action: z
          .enum(['draft', 'schedule', 'now'])
          .describe('Target state transition: "draft", "schedule", or "now"'),
      }),
      outputSchema: z.object({
        output: z
          .object({
            postId: z.string(),
            state: z.string(),
            publishDate: z.string().optional(),
          })
          .or(z.object({ errors: z.string() })),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const organizationId = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        ).id;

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
              errors: 'Cannot change status of a post that was already published',
            },
          };
        }

        try {
          if (inputData.action === 'now') {
            const res = await this._postsService.publishPostNow(
              organizationId,
              post.id
            );
            return {
              output: {
                postId: res.id,
                state: res.state,
                publishDate: res.publishDate,
              },
            };
          }

          if (inputData.action === 'draft') {
            const res = await this._postsService.changePostStatus(
              organizationId,
              post.id,
              'draft'
            );
            return {
              output: {
                postId: res.id,
                state: res.state,
              },
            };
          }

          if (dayjs.utc(post.publishDate).isBefore(dayjs.utc())) {
            return {
              output: {
                errors:
                  'This post publish time has already passed. Use postRescheduleTool to pick a future time or postStateTool with action "now" to publish immediately.',
              },
            };
          }

          if (isPlanLimitsEnforced()) {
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
              if (dayjs.utc(post.publishDate).isAfter(maxDate)) {
                return {
                  output: {
                    errors: `Your current plan only allows scheduling up to ${tierPricing.max_schedule_days} days ahead.`,
                  },
                };
              }
            }
          }

          const res = await this._postsService.changePostStatus(
            organizationId,
            post.id,
            'schedule'
          );
          return {
            output: {
              postId: res.id,
              state: res.state,
              publishDate: dayjs.utc(post.publishDate).toISOString(),
            },
          };
        } catch (err: any) {
          return {
            output: {
              errors: err?.message || 'Failed to update post status',
            },
          };
        }
      },
    });
  }
}
