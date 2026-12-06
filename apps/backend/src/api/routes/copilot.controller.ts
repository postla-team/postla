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
import { RequestContext } from '@mastra/core/di';
import {
  ByokAiService,
  createByokOpenAIClient,
} from '@gitroom/nestjs-libraries/ai/byok-ai.service';

export type ChannelsContext = {
  integrations: string;
  organization: string;
  ui: string;
  aiConfig?: string;
};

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
  @Post('/chat')
  async chatAgent(
    @Req() req: Request,
    @Res() res: Response,
    @GetOrgFromRequest() organization: Organization
  ) {
    const creds = await this._byokAiService.getResolvedCredentials(
      organization.id
    );
    if (!creds) {
      res.status(400).json({
        error: 'AI_NOT_CONFIGURED',
        message: 'Configure an AI provider in Settings → AI Provider.',
      });
      return;
    }

    const copilotRuntimeHandler = copilotRuntimeNodeHttpEndpoint({
      endpoint: '/copilot/chat',
      cors: copilotCors(),
      runtime: new CopilotRuntime(),
      serviceAdapter: new OpenAIAdapter({
        openai: createByokOpenAIClient(creds),
        model: creds.model,
        keepSystemRole: true,
      }),
    });

    return copilotRuntimeHandler(req, res);
  }

  @Post('/agent')
  async agent(
    @Req() req: Request,
    @Res() res: Response,
    @GetOrgFromRequest() organization: Organization
  ) {
    const creds = await this._byokAiService.getResolvedCredentials(
      organization.id
    );
    if (!creds) {
      res.status(400).json({
        error: 'AI_NOT_CONFIGURED',
        message: 'Configure an AI provider in Settings → AI Provider.',
      });
      return;
    }
    const mastra = await this._mastraService.mastra();
    const requestContext = new RequestContext<ChannelsContext>();
    requestContext.set(
      'integrations',
      req?.body?.body?.forwardedProps?.integrations || []
    );

    requestContext.set('organization', JSON.stringify(organization));
    requestContext.set('ui', 'true');
    requestContext.set('aiConfig', JSON.stringify(creds));

    const agents = MastraAgent.getLocalAgents({
      resourceId: organization.id,
      mastra,
      requestContext: requestContext as any,
    });

    const runtime = new CopilotRuntime({
      agents,
    });

    const copilotRuntimeHandler = copilotRuntimeNodeHttpEndpoint({
      endpoint: '/copilot/agent',
      cors: copilotCors(),
      runtime,
      serviceAdapter: new OpenAIAdapter({
        openai: createByokOpenAIClient(creds),
        model: creds.model,
        keepSystemRole: true,
      }),
    });

    return copilotRuntimeHandler(req, res);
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
