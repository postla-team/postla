import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class FindNextSlotTool implements AgentToolInterface {
  constructor(private _postsService: PostsService) {}

  name = 'findNextSlotTool';
  optionalOnSelfHosted = true;

  run() {
    return createTool({
      id: 'findNextSlotTool',
      mcp: {
        annotations: {
          title: 'Find Next Free Slot',
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      description: `
Find the next open/free scheduled posting date and time (ISO 8601 UTC) in the user's calendar.
Optionally pass "integrationId" (from integrationList) to use that channel's configured posting schedule slots.
Useful before calling integrationSchedulePostTool or postRescheduleTool when the user asks to schedule into the next available slot.
`,
      inputSchema: z.object({
        integrationId: z
          .string()
          .optional()
          .describe(
            "Optional channel id from integrationList to use that channel's posting times"
          ),
      }),
      outputSchema: z.object({
        output: z
          .object({
            date: z.string(),
            integrationId: z.string().optional(),
          })
          .or(z.object({ errors: z.string() })),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const organizationId = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        ).id;

        try {
          const date = await this._postsService.findFreeDateTime(
            organizationId,
            inputData.integrationId
          );

          return {
            output: {
              date,
              ...(inputData.integrationId
                ? { integrationId: inputData.integrationId }
                : {}),
            },
          };
        } catch (err: any) {
          return {
            output: {
              errors: err?.message || 'Failed to find next available slot',
            },
          };
        }
      },
    });
  }
}
