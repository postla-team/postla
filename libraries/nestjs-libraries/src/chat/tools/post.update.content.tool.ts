import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class PostUpdateContentTool implements AgentToolInterface {
  constructor(private _postsService: PostsService) {}

  name = 'postUpdateContentTool';
  optionalOnSelfHosted = true;

  run() {
    return createTool({
      id: 'postUpdateContentTool',
      mcp: {
        annotations: {
          title: 'Update Post Content',
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      description: `
Update the text content / caption of an existing post (QUEUE or DRAFT) that has NOT been published yet.
Only the text content of the main post changes — media attachments, platform settings, comments, and the publish date stay as they are.
Find the post first (using postsListTool) and pass its main post "id" along with the full new "content".
Cannot be used on already PUBLISHED posts or comment ids.
If validation fails (e.g. character limit exceeded), the result contains output.errors describing why.
`,
      inputSchema: z.object({
        id: z.string().describe('The "id" of the main post to update'),
        content: z
          .string()
          .min(1)
          .describe('The full new text/HTML content of the post'),
      }),
      outputSchema: z.object({
        output: z
          .object({
            postId: z.string(),
            publishDate: z.string(),
          })
          .or(z.object({ errors: z.string() })),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const organizationId = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        ).id;

        try {
          const output = await this._postsService.updatePostContent(
            organizationId,
            inputData.id,
            inputData.content,
            'MCP'
          );

          return { output };
        } catch (err: any) {
          return {
            output: {
              errors: err?.message || 'Failed to update the post content',
            },
          };
        }
      },
    });
  }
}
