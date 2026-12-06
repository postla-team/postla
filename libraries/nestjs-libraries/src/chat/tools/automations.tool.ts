import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { AutomationService } from '@gitroom/nestjs-libraries/database/prisma/automations/automation.service';
import { AutomationDto } from '@gitroom/nestjs-libraries/dtos/automations/automation.dto';
import { automationsEnabled } from '@gitroom/helpers/utils/automations.enabled';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class AutomationsTool implements AgentToolInterface {
  constructor(private _automationService: AutomationService) {}

  name = 'automationsTool';
  optionalOnSelfHosted = true;

  available() {
    return automationsEnabled();
  }

  run() {
    return createTool({
      id: 'automationsTool',
      mcp: {
        annotations: {
          title: 'Manage Comment Automations (Reply & Auto-DM)',
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      description: `
Manage comment-to-DM and auto-reply automations (Instagram, Facebook):
- "list": list all automations, 30-day sent/failed/skipped stats, supported platforms, and remaining monthly runs quota.
- "create": create a new comment automation rule (requires name, platform, reply and/or dm variations, and keywords unless match="any"). Pass "channels" to run on every post of those channels, or omit/pass [] to attach per post via integrationSchedulePostTool ("automationId").
- "update": update an existing automation by "id" (omitted fields keep their existing values).
- "toggle": pause or activate an automation ("id" + "activated": true/false).
- "delete": permanently delete an automation by "id".
Ask for user confirmation before creating, activating live, or deleting an automation.
`,
      inputSchema: z.object({
        action: z
          .enum(['list', 'create', 'update', 'toggle', 'delete'])
          .describe('Operation to perform'),
        id: z
          .string()
          .optional()
          .describe('Automation id (required for update, toggle, delete)'),
        name: z
          .string()
          .max(100)
          .optional()
          .describe('Rule name (required for create)'),
        platform: z
          .string()
          .optional()
          .describe(
            'Platform identifier, e.g. "instagram", "instagram-standalone", or "facebook" (required for create)'
          ),
        match: z
          .enum(['any', 'contains', 'word', 'exact'])
          .optional()
          .describe(
            'Keyword matching mode: "word" (whole word, default), "contains", "exact", or "any" (every comment)'
          ),
        keywords: z
          .array(z.string())
          .optional()
          .describe('Trigger keywords (required unless match is "any")'),
        exclude: z
          .array(z.string())
          .optional()
          .describe('Words to ignore in comments'),
        reply: z
          .array(z.string())
          .optional()
          .describe('Public comment reply variations (one picked at random)'),
        dm: z
          .array(z.string())
          .optional()
          .describe('Private DM message variations (one picked at random)'),
        channels: z
          .array(z.string())
          .optional()
          .describe(
            'Integration IDs to run on every post of those channels; omit or pass [] to attach per post'
          ),
        activated: z
          .boolean()
          .optional()
          .describe('Whether rule is live (required for toggle, default true on create)'),
      }),
      outputSchema: z.object({
        output: z
          .object({
            action: z.string().optional(),
            id: z.string().optional(),
            name: z.string().optional(),
            platform: z.string().optional(),
            activated: z.boolean().optional(),
            trigger: z
              .object({
                match: z.string(),
                keywords: z.array(z.string()),
                exclude: z.array(z.string()),
              })
              .optional(),
            reply: z.array(z.string()).optional(),
            dm: z.array(z.string()).optional(),
            channels: z.array(z.string()).optional(),
            supportedPlatforms: z.array(z.any()).optional(),
            remainingRunsThisMonth: z.number().nullable().optional(),
            automations: z.array(z.any()).optional(),
          })
          .or(z.object({ errors: z.string() })),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const organizationId = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        ).id;

        try {
          if (inputData.action === 'list') {
            const [automations, types, quota] = await Promise.all([
              this._automationService.getAutomations(organizationId),
              Promise.resolve(this._automationService.getAutomationTypes()),
              this._automationService.runsQuota(organizationId),
            ]);

            return {
              output: {
                action: 'list',
                supportedPlatforms: types.map((t) => ({
                  identifier: t.identifier,
                  name: t.name.split('\n')[0],
                  actions: t.actions.map((a) => ({
                    type: a.type,
                    maxLength: a.maxLength,
                    linksClickable: a.linksClickable,
                  })),
                })),
                remainingRunsThisMonth: Number.isFinite(quota) ? quota : null,
                automations,
              },
            };
          }

          if (inputData.action === 'create') {
            if (!inputData.name?.trim()) {
              return { output: { errors: 'name is required for create' } };
            }
            if (!inputData.platform?.trim()) {
              return { output: { errors: 'platform is required for create' } };
            }

            const dto: AutomationDto = {
              name: inputData.name.trim(),
              platform: inputData.platform.trim(),
              trigger: {
                match: inputData.match || 'word',
                keywords: inputData.keywords || [],
                exclude: inputData.exclude || [],
              },
              reply: inputData.reply || [],
              dm: inputData.dm || [],
              channels: inputData.channels || [],
              activated: inputData.activated ?? true,
            };

            const saved = await this._automationService.createOrUpdateAutomation(
              organizationId,
              dto
            );

            return {
              output: {
                action: 'created',
                id: saved.id,
                name: dto.name,
                platform: dto.platform,
                activated: dto.activated !== false,
                trigger: {
                  match: dto.trigger.match,
                  keywords: dto.trigger.keywords,
                  exclude: dto.trigger.exclude || [],
                },
                reply: dto.reply || [],
                dm: dto.dm || [],
                channels: dto.channels || [],
              },
            };
          }

          if (!inputData.id?.trim()) {
            return {
              output: { errors: `id is required for ${inputData.action}` },
            };
          }
          const id = inputData.id.trim();

          if (inputData.action === 'update') {
            const existing = await this._automationService.getAutomation(
              organizationId,
              id
            );

            const dto: AutomationDto = {
              name: inputData.name?.trim() || existing.name,
              platform: existing.platform,
              trigger: {
                match: inputData.match || existing.trigger.match,
                keywords: inputData.keywords ?? existing.trigger.keywords,
                exclude: inputData.exclude ?? existing.trigger.exclude,
              },
              reply: inputData.reply ?? existing.reply,
              dm: inputData.dm ?? existing.dm,
              channels: inputData.channels ?? existing.channels,
              activated: inputData.activated ?? existing.activated,
            };

            const saved = await this._automationService.createOrUpdateAutomation(
              organizationId,
              dto,
              id
            );

            return {
              output: {
                action: 'updated',
                id: saved.id,
                name: dto.name,
                platform: dto.platform,
                activated: dto.activated !== false,
                trigger: {
                  match: dto.trigger.match,
                  keywords: dto.trigger.keywords,
                  exclude: dto.trigger.exclude || [],
                },
                reply: dto.reply || [],
                dm: dto.dm || [],
                channels: dto.channels || [],
              },
            };
          }

          if (inputData.action === 'toggle') {
            if (typeof inputData.activated !== 'boolean') {
              return {
                output: { errors: 'activated (boolean) is required for toggle' },
              };
            }
            const res = await this._automationService.changeActivation(
              organizationId,
              id,
              inputData.activated
            );
            return {
              output: {
                action: 'toggled',
                id: res.id,
                activated: inputData.activated,
              },
            };
          }

          const res = await this._automationService.deleteAutomation(
            organizationId,
            id
          );
          return {
            output: {
              action: 'deleted',
              id: res.id,
            },
          };
        } catch (err: any) {
          return {
            output: {
              errors: err?.message || 'Automation operation failed',
            },
          };
        }
      },
    });
  }
}
