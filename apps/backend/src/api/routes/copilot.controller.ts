import {
  Logger,
  Controller,
  Get,
  Post,
  Req,
  Res,
  Query,
  Param,
} from '@nestjs/common';
import {
  CopilotRuntime,
  OpenAIAdapter,
  copilotRuntimeNodeHttpEndpoint,
} from '@copilotkit/runtime';
import { GetOrgFromRequest } from '@gitroom/nestjs-libraries/user/org.from.request';
import { Organization } from '@prisma/client';
import { SubscriptionService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { MastraAgent } from '@ag-ui/mastra';
import { MastraService } from '@gitroom/nestjs-libraries/chat/mastra.service';
import { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { RequestContext } from '@mastra/core/di';
import {
  ByokAiService,
  createFallbackOpenAIClient,
  orderActiveCandidates,
} from '@gitroom/nestjs-libraries/ai/byok-ai.service';
import { isPlanLimitsEnforced } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';
import { isTimeZone } from 'class-validator';

export type ChannelsContext = {
  integrations: string;
  organization: string;
  ui: string;
  aiConfig?: string;
  timezone?: string;
};

// the IANA timezone the client sent, empty when missing or invalid
const safeTimezone = (timezone: unknown) =>
  typeof timezone === 'string' && isTimeZone(timezone) ? timezone : '';

// the copilot runtime writes its own CORS headers on the response, keep them aligned with main.ts
const copilotCors = () => ({
  origin: [
    process.env.FRONTEND_URL,
    'http://localhost:6274',
    ...(process.env.MAIN_URL ? [process.env.MAIN_URL] : []),
  ],
  credentials: !process.env.NOT_SECURED,
});

@Controller('/copilot')
export class CopilotController {
  constructor(
    private _subscriptionService: SubscriptionService,
    private _mastraService: MastraService,
    private _byokAiService: ByokAiService
  ) {}

  private isAiGenerationRequest(body: any): boolean {
    if (!body || typeof body !== 'object') {
      return false;
    }
    return (
      body.method === 'agent/run' ||
      body.method === 'agent/suggest' ||
      body.operationName === 'generateCopilotResponse'
    );
  }

  private async resolveOrgTier(organizationId: string): Promise<string> {
    const sub = await this._subscriptionService.getSubscriptionByOrganizationId(
      organizationId
    );
    return (
      sub?.subscriptionTier || (!isPlanLimitsEnforced() ? 'ULTIMATE' : 'FREE')
    );
  }

  private prepareStreamingResponse(res: Response) {
    res.setHeader('X-Accel-Buffering', 'no');
    const origSetHeader = res.setHeader.bind(res);
    res.setHeader = ((
      name: string,
      value: number | string | readonly string[]
    ) => {
      if (name.toLowerCase() === 'cache-control') {
        const str = Array.isArray(value) ? value.join(', ') : String(value);
        if (!/no-transform/i.test(str)) {
          return origSetHeader(name, `${str}, no-transform`);
        }
      }
      return origSetHeader(name, value);
    }) as typeof res.setHeader;
  }

  @Post('/chat')
  async chatAgent(
    @Req() req: Request,
    @Res() res: Response,
    @GetOrgFromRequest() organization: Organization
  ) {
    const plan = await this._byokAiService.getResolvedChain(organization.id);
    if (!plan) {
      res.status(400).json({
        error: 'AI_NOT_CONFIGURED',
        message: 'Configure an AI provider in Settings → AI Provider.',
      });
      return;
    }

    if (plan.source === 'server' && this.isAiGenerationRequest(req.body)) {
      try {
        const tier = await this.resolveOrgTier(organization.id);
        await this._byokAiService.consumeServerAiMessage(organization.id, tier);
      } catch (err: any) {
        res
          .status(err?.getStatus?.() || 429)
          .json(err?.getResponse?.() || { error: 'AI_QUOTA_EXCEEDED', message: err?.message });
        return;
      }
    }

    const activePrimary = orderActiveCandidates(plan.chain)[0] || plan.primary;
    const copilotRuntimeHandler = copilotRuntimeNodeHttpEndpoint({
      endpoint: '/copilot/chat',
      cors: copilotCors(),
      runtime: new CopilotRuntime(),
      serviceAdapter: new OpenAIAdapter({
        openai: createFallbackOpenAIClient(plan.chain),
        model: activePrimary.model,
        keepSystemRole: true,
      }),
    });

    this.prepareStreamingResponse(res);
    return copilotRuntimeHandler(req, res);
  }

  @Post('/agent')
  async agent(
    @Req() req: Request,
    @Res() res: Response,
    @GetOrgFromRequest() organization: Organization
  ) {
    const plan = await this._byokAiService.getResolvedChain(organization.id);
    if (!plan) {
      res.status(400).json({
        error: 'AI_NOT_CONFIGURED',
        message: 'Configure an AI provider in Settings → AI Provider.',
      });
      return;
    }

    if (plan.source === 'server' && this.isAiGenerationRequest(req.body)) {
      try {
        const tier = await this.resolveOrgTier(organization.id);
        await this._byokAiService.consumeServerAiMessage(organization.id, tier);
      } catch (err: any) {
        res
          .status(err?.getStatus?.() || 429)
          .json(err?.getResponse?.() || { error: 'AI_QUOTA_EXCEEDED', message: err?.message });
        return;
      }
    }

    const mastra = await this._mastraService.mastra();
    const requestContext = new RequestContext<ChannelsContext>();
    requestContext.set(
      'integrations',
      req?.body?.body?.forwardedProps?.integrations || []
    );

    requestContext.set('organization', JSON.stringify(organization));
    requestContext.set('ui', 'true');
    requestContext.set('aiConfig', JSON.stringify(plan.chain));
    requestContext.set(
      'timezone',
      safeTimezone(req?.body?.body?.forwardedProps?.timezone)
    );

    const agents = MastraAgent.getLocalAgents({
      resourceId: organization.id,
      mastra,
      requestContext: requestContext as any,
    });

    const runtime = new CopilotRuntime({
      agents,
    });

    const activePrimary = orderActiveCandidates(plan.chain)[0] || plan.primary;
    const copilotRuntimeHandler = copilotRuntimeNodeHttpEndpoint({
      endpoint: '/copilot/agent',
      cors: copilotCors(),
      runtime,
      serviceAdapter: new OpenAIAdapter({
        openai: createFallbackOpenAIClient(plan.chain),
        model: activePrimary.model,
        keepSystemRole: true,
      }),
    });

    this.prepareStreamingResponse(res);
    res.on('close', () => {
      if (!res.writableEnded) {
        Object.values(agents || {}).forEach((a: any) => {
          try {
            a?.abortRun?.();
          } catch {
            // ignore abort cleanup error
          }
        });
      }
    });
    return copilotRuntimeHandler(req, res);
  }

  @Post('/mobile-chat')
  async mobileChat(
    @Req() req: Request,
    @Res() res: Response,
    @GetOrgFromRequest() organization: Organization
  ) {
    const { message, threadId, integrations, timezone } = req.body || {};

    if (typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({
        error: 'EMPTY_MESSAGE',
        message: 'Message is required.',
      });
      return;
    }

    const plan = await this._byokAiService.getResolvedChain(organization.id);
    if (!plan) {
      res.status(400).json({
        error: 'AI_NOT_CONFIGURED',
        message: 'Configure an AI provider in Settings → AI Provider.',
      });
      return;
    }

    if (plan.source === 'server') {
      try {
        const tier = await this.resolveOrgTier(organization.id);
        await this._byokAiService.consumeServerAiMessage(organization.id, tier);
      } catch (err: any) {
        res
          .status(err?.getStatus?.() || 429)
          .json(
            err?.getResponse?.() || {
              error: 'AI_QUOTA_EXCEEDED',
              message: err?.message,
            }
          );
        return;
      }
    }

    try {
      const safeIntegrations = Array.isArray(integrations) ? integrations : [];
      const requestContext = new RequestContext<ChannelsContext>();
      requestContext.set('integrations', JSON.stringify(safeIntegrations));
      requestContext.set('organization', JSON.stringify(organization));
      requestContext.set('ui', '');
      requestContext.set('aiConfig', JSON.stringify(plan.chain));
      requestContext.set('timezone', safeTimezone(timezone));

      const activeThreadId =
        typeof threadId === 'string' && threadId.trim()
          ? threadId.trim()
          : randomUUID();

      const prompt =
        safeIntegrations.length > 0
          ? `${message.trim()}\n[--integrations--]${JSON.stringify(safeIntegrations)}[--integrations--]`
          : message.trim();

      const mastra = await this._mastraService.mastra();
      const agent = mastra.getAgent('postiz');
      const result = await agent.generate(prompt, {
        memory: {
          thread: activeThreadId,
          resource: organization.id,
        },
        requestContext: requestContext as any,
        maxSteps: 10,
      });

      const toolSet = new Set<string>();
      const steps = Array.isArray((result as any)?.steps)
        ? (result as any).steps
        : [];
      for (const step of steps) {
        const toolCalls = Array.isArray(step?.toolCalls) ? step.toolCalls : [];
        for (const tc of toolCalls) {
          if (typeof tc?.toolName === 'string' && tc.toolName) {
            toolSet.add(tc.toolName);
          }
        }
      }

      res.status(200).json({
        threadId: activeThreadId,
        reply: result?.text || '',
        toolsUsed: Array.from(toolSet),
      });
    } catch (err: any) {
      Logger.error(`Mobile agent chat failed for org ${organization.id}:`, err);
      res.status(500).json({
        error: 'AGENT_ERROR',
        message: err?.message || 'AI agent failed to respond.',
      });
    }
  }

  @Post('/mobile-chat/stream')
  async mobileChatStream(
    @Req() req: Request,
    @Res() res: Response,
    @GetOrgFromRequest() organization: Organization
  ) {
    const { message, threadId, integrations, timezone } = req.body || {};

    if (typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({
        error: 'EMPTY_MESSAGE',
        message: 'Message is required.',
      });
      return;
    }

    const plan = await this._byokAiService.getResolvedChain(organization.id);
    if (!plan) {
      res.status(400).json({
        error: 'AI_NOT_CONFIGURED',
        message: 'Configure an AI provider in Settings → AI Provider.',
      });
      return;
    }

    if (plan.source === 'server') {
      try {
        const tier = await this.resolveOrgTier(organization.id);
        await this._byokAiService.consumeServerAiMessage(organization.id, tier);
      } catch (err: any) {
        res
          .status(err?.getStatus?.() || 429)
          .json(
            err?.getResponse?.() || {
              error: 'AI_QUOTA_EXCEEDED',
              message: err?.message,
            }
          );
        return;
      }
    }

    const safeIntegrations = Array.isArray(integrations) ? integrations : [];
    const requestContext = new RequestContext<ChannelsContext>();
    requestContext.set('integrations', JSON.stringify(safeIntegrations));
    requestContext.set('organization', JSON.stringify(organization));
    requestContext.set('ui', '');
    requestContext.set('aiConfig', JSON.stringify(plan.chain));
    requestContext.set('timezone', safeTimezone(timezone));

    const activeThreadId =
      typeof threadId === 'string' && threadId.trim()
        ? threadId.trim()
        : randomUUID();

    const prompt =
      safeIntegrations.length > 0
        ? `${message.trim()}\n[--integrations--]${JSON.stringify(safeIntegrations)}[--integrations--]`
        : message.trim();

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const abortController = new AbortController();
    const handleClientDisconnect = () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    };
    res.on('close', handleClientDisconnect);

    const sendEvent = (event: string, data: Record<string, unknown>) => {
      if (res.writableEnded || res.destroyed) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      (res as any).flush?.();
    };

    try {
      sendEvent('meta', { threadId: activeThreadId });

      const mastra = await this._mastraService.mastra();
      const agent = mastra.getAgent('postiz');
      const stream = await agent.stream(prompt, {
        memory: {
          thread: activeThreadId,
          resource: organization.id,
        },
        requestContext: requestContext as any,
        maxSteps: 10,
        abortSignal: abortController.signal,
      });

      const toolSet = new Set<string>();
      let fullText = '';

      for await (const chunk of stream.fullStream as AsyncIterable<any>) {
        if (abortController.signal.aborted) break;
        if (chunk?.type === 'text-delta') {
          const delta = chunk?.payload?.text ?? chunk?.textDelta ?? '';
          if (typeof delta === 'string' && delta.length > 0) {
            fullText += delta;
            sendEvent('delta', { text: delta });
          }
        } else if (chunk?.type === 'tool-call') {
          const toolName = chunk?.payload?.toolName ?? chunk?.toolName;
          if (typeof toolName === 'string' && toolName) {
            toolSet.add(toolName);
            sendEvent('tool', { name: toolName });
          }
        } else if (chunk?.type === 'error') {
          const errPayload = chunk?.payload?.error ?? chunk?.payload;
          if (
            abortController.signal.aborted ||
            errPayload?.name === 'AbortError' ||
            errPayload?.name === 'APIUserAbortError'
          ) {
            break;
          }
          throw new Error(
            errPayload?.message || 'AI agent failed during streaming.'
          );
        }
      }

      if (!abortController.signal.aborted) {
        if (!fullText) {
          const fallbackText = await Promise.resolve((stream as any).text).catch(
            () => ''
          );
          if (typeof fallbackText === 'string' && fallbackText.length > 0) {
            sendEvent('delta', { text: fallbackText });
          }
        }
        sendEvent('done', {
          threadId: activeThreadId,
          toolsUsed: Array.from(toolSet),
        });
      }
    } catch (err: any) {
      if (
        abortController.signal.aborted ||
        err?.name === 'AbortError' ||
        err?.name === 'APIUserAbortError' ||
        err?.code === 'ABORT_ERR'
      ) {
        return;
      }
      Logger.error(
        `Mobile agent stream failed for org ${organization.id}:`,
        err
      );
      if (res.headersSent) {
        sendEvent('error', {
          message: err?.message || 'AI agent failed to respond.',
        });
      } else {
        res.status(500).json({
          error: 'AGENT_ERROR',
          message: err?.message || 'AI agent failed to respond.',
        });
      }
    } finally {
      res.off('close', handleClientDisconnect);
      if (!res.writableEnded) {
        res.end();
      }
    }
  }

  @Get('/credits')
  calculateCredits(
    @GetOrgFromRequest() organization: Organization,
    @Query('type')
    type: 'ai_images' | 'ai_videos' | 'clipping_minutes'
  ) {
    return this._subscriptionService.checkCredits(
      organization,
      type || 'ai_images'
    );
  }

  @Get('/:thread/list')
  async getMessagesList(
    @GetOrgFromRequest() organization: Organization,
    @Param('thread') threadId: string
  ): Promise<any> {
    const mastra = await this._mastraService.mastra();
    const memory = await mastra.getAgent('postiz').getMemory();
    try {
      return await memory.recall({
        resourceId: organization.id,
        threadId,
        // without it only the newest few messages come back
        perPage: false,
      });
    } catch (err) {
      Logger.warn(`Could not recall messages for thread ${threadId}: ${err}`);
      return { messages: [] };
    }
  }

  @Get('/list')
  async getList(@GetOrgFromRequest() organization: Organization) {
    try {
      const mastra = await this._mastraService.mastra();
      const memory = await mastra.getAgent('postiz').getMemory();
      const list = await memory.listThreads({
        filter: { resourceId: organization.id },
        perPage: 100000,
        page: 0,
        orderBy: { field: 'createdAt', direction: 'DESC' },
      });

      return {
        threads: list.threads.map((p) => ({
          id: p.id,
          title: p.title,
        })),
      };
    } catch (err) {
      Logger.warn(`Could not list threads for org ${organization.id}: ${err}`);
      return { threads: [] };
    }
  }
}
