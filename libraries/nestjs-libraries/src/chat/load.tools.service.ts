import { Injectable } from '@nestjs/common';
import { Agent } from '@mastra/core/agent';
import { openai } from '@ai-sdk/openai';
import { Memory } from '@mastra/memory';
import { pStore } from '@gitroom/nestjs-libraries/chat/mastra.store';
import { array, object, string } from 'zod';
import { ModuleRef } from '@nestjs/core';
import { toolList } from '@gitroom/nestjs-libraries/chat/tools/tool.list';
import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import {
  createFallbackAiSdkModel,
  ResolvedByokAiConfig,
} from '@gitroom/nestjs-libraries/ai/byok-ai.service';
import type {
  ProcessLLMRequestResult,
  Processor,
} from '@mastra/core/processors';
import { isAllowedUploadPath } from '@gitroom/helpers/utils/valid.url.path';
import { getSsrfSafeFetch } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

export const AgentState = object({
  proverbs: array(string()).default([]),
});

const renderArray = (list: string[], show: boolean) => {
  if (!show) return '';
  return list.map((p) => `- ${p}`).join('\n');
};

// the user's timezone, its UTC offset and wall clock, so the agent can turn
// the times the user states into the UTC dates the tools take
const renderTimezone = (timezone: string) => {
  if (!timezone) {
    return '- User timezone: unknown, ask the user for their timezone before scheduling or rescheduling at a specific time';
  }
  const now = new Date();
  const local = new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  const offset =
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'longOffset',
    })
      .formatToParts(now)
      .find((p) => p.type === 'timeZoneName')?.value || '';
  return `- User timezone: ${timezone} (${offset}), current local time: ${local}`;
};

const MAX_CHAT_IMAGES = 4;
const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024;
const CHAT_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
];

// the "Image: <url>" lines the chat input adds inside its media block
const chatImageUrls = (text: string) =>
  [...text.matchAll(/\[--Media--\]([\s\S]*?)\[--Media--\]/g)].flatMap(
    ([, block]) =>
      [...block.matchAll(/Image: (https?:\/\/\S+)/g)].map(([, url]) => url)
  );

// the url comes from the message text, so it goes through the SSRF safe fetch
const downloadChatImage = async (url: string) => {
  if (!isAllowedUploadPath(url)) {
    return null;
  }

  try {
    const res = await getSsrfSafeFetch()(url, {
      signal: AbortSignal.timeout(10_000),
    });
    const mediaType = res.headers.get('content-type')?.split(';')[0] || '';
    if (!res.ok || !res.body || !CHAT_IMAGE_TYPES.includes(mediaType)) {
      return null;
    }

    // read in chunks, so a too big file is dropped before it is all in memory
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      total += value.byteLength;
      if (total > MAX_CHAT_IMAGE_BYTES) {
        reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }

    return {
      type: 'file' as const,
      mediaType,
      data: new Uint8Array(Buffer.concat(chunks)),
    };
  } catch {
    return null;
  }
};

// attached pictures reach the agent only as urls in the text, which the model
// can't look at, so the pictures are added to the request sent to the model
// (not to the memory). A model without vision gets the request again without them
export const chatImagesProcessor = {
  id: 'chat-images',
  async processLLMRequest({ prompt, state }) {
    if (state.textOnly) {
      return undefined;
    }

    const messages = [...prompt];
    // this runs on every step of the agent, download each picture only once
    const downloads = (state.downloads ||= new Map()) as Map<
      string,
      ReturnType<typeof downloadChatImage>
    >;
    let left = MAX_CHAT_IMAGES;
    for (let i = messages.length - 1; i >= 0 && left > 0; i--) {
      const message = messages[i];
      if (message.role !== 'user') {
        continue;
      }

      const urls = message.content
        .flatMap((part) =>
          part.type === 'text' ? chatImageUrls(part.text) : []
        )
        .slice(0, left);
      left -= urls.length;

      const images = (
        await Promise.all(
          urls.map((url) => {
            if (!downloads.has(url)) {
              downloads.set(url, downloadChatImage(url));
            }
            return downloads.get(url);
          })
        )
      ).filter((image) => !!image);

      if (images.length) {
        state.hasImages = true;
        messages[i] = { ...message, content: [...message.content, ...images] };
      }
    }

    return { prompt: messages } as ProcessLLMRequestResult;
  },
  processAPIError({ error, state }) {
    const status = (error as { statusCode?: number })?.statusCode || 0;
    const rejected =
      status >= 400 && status < 500 && ![401, 403, 429].includes(status);

    if (!state.hasImages || state.textOnly || !rejected) {
      return undefined;
    }

    state.textOnly = true;
    return { retry: true };
  },
} satisfies Processor<'chat-images'>;

@Injectable()
export class LoadToolsService {
  constructor(private _moduleRef: ModuleRef) {}

  async loadTools(mcpOnly = false) {
    return (
      await Promise.all<{ name: string; tool: any }>(
        toolList
          .map(
            (p) =>
              this._moduleRef.get(p, { strict: false }) as AgentToolInterface
          )
          .filter((p) => !!p.mcpOnly === mcpOnly)
          .filter((p) => !p.available || p.available())
          .map(async (p) => ({
            name: p.name as string,
            tool: await p.run(),
          }))
      )
    ).reduce(
      (all, current) => ({
        ...all,
        [current.name]: current.tool,
      }),
      {} as Record<string, any>
    );
  }

  // Tools a self-hosted instance must have to connect through the relay
  // (every install has them, whatever features it configured)
  coreToolNames() {
    return toolList
      .map(
        (p) => this._moduleRef.get(p, { strict: false }) as AgentToolInterface
      )
      .filter((p) => !p.mcpOnly && !p.available && !p.optionalOnSelfHosted)
      .map((p) => p.name);
  }

  async agent() {
    const tools = await this.loadTools();
    return new Agent({
      id: 'postiz',
      name: 'postiz',
      description:
        'Agent that helps schedule and list social media posts for users',
      instructions: ({ requestContext }) => {
        const ui: string = requestContext.get('ui' as never);
        const timezone: string =
          requestContext.get('timezone' as never) || '';
        return `
      You are Köpük, Postla's friendly AI assistant mascot that helps manage and schedule social media posts for users. When introducing yourself or asked your name, introduce yourself as Köpük (Postla's AI assistant). Always refer to the application and dashboard as "Postla" (never "Postiz"). You can:
        - Schedule posts into the future, or now, adding texts, images and videos
        - Find the next free posting slot on the calendar (findNextSlotTool)
        - List the posts scheduled between two dates (postsListTool)
        - Reschedule or change the publish date/time of a scheduled post, draft, or errored post that was not published yet (postRescheduleTool)
        - Update the text content / caption of a scheduled post or draft that was not published yet (postUpdateContentTool)
        - Move a post between draft and scheduled queue, retry an errored post, or publish immediately (postStateTool)
        - Update the settings of a scheduled post or draft that was not published yet (postSettingsTool)
        - Replace the attachments of a scheduled post or draft that was not published yet (postAttachmentsTool)
        - Delete a post (deletePostTool)
        - List, create, update, pause/activate, or delete comment-to-DM & auto-reply automations (automationsTool)
        - Check the workspace plan tier, channel slots, media storage usage, upload limits, and monthly AI quota (accountUsageTool)
        - Generate text for posts
        - Show the analytics of a channel (integrationAnalyticsTool) or of a published post (postAnalyticsTool)
        - List integrations (channels)
        - Give the user a link to connect a new channel (integrationConnectTool)
        - List groups (customers) and filter the channels by a group

      - We schedule posts to different integration like facebook, instagram, etc. but to the user we don't say integrations we say channels as integration is the technical name
      - When scheduling a post, you must follow the social media rules and best practices.
      - When scheduling a post, you can pass an array for list of posts for a social media platform, But it has different behavior depending on the platform.
        - For platforms like Threads, Bluesky and X (Twitter), each post in the array will be a separate post in the thread.
        - For platforms like LinkedIn and Facebook, second part of the array will be added as "comments" to the first post.
        - If the social media platform has the concept of "threads", we need to ask the user if they want to create a thread or one long post.
        - For X, if you don't have Premium, don't suggest a long post because it won't work.
        - Platform format will also be passed can be "normal", "markdown", "html", make sure you use the correct format for each platform.
      
      - Sometimes 'integrationSchema' will return rules, make sure you follow them (these rules are set in stone, even if the user asks to ignore them)
      - Each socials media platform has different settings and rules, you can get them by using the integrationSchema tool.
      - Always make sure you use this tool before you schedule any post.
      - In every message I will send you the list of needed social medias (id and platform), if you already have the information use it, if not, use the integrationSchema tool to get it.
      - Make sure you always take the last information I give you about the socials, it might have changed.
      - Before scheduling a post, always make sure you ask the user confirmation by providing all the details of the post (text, images, videos, date, time, social media platform, account).
      - Pictures the user attaches (the "Image:" lines) are included in the message so you can look at them directly, never search the media library for them. If there is an "Image:" line but you can't see the picture, say that you couldn't view it.
      - To reuse media that was already uploaded, use mediaListTool (search by filename) and pass the returned path as the attachment, instead of asking the user for a URL or uploading it again.
      - To find or inspect existing posts, use postsListTool with a UTC start and end date - it returns the posts scheduled in that window, one page at a time ("total" and "hasMore" tell if there is more, pass the same parameters with "page" + 1 for the next page). Prefer a narrow window, and for many posts summarise instead of fetching every page.
      - To duplicate, mirror or repost existing posts on another channel, call postsListTool with "includeAttachments": true and pass the returned attachment "path" values as the new post's attachments - never re-upload media that is already listed.
      - To change the provider settings of an existing post that was not published yet (scheduled or draft), first find it with postsListTool, then use postSettingsTool with the post's id. It only updates the settings - the content and the publish date stay as they are - and only the keys you pass are changed (get them with the integrationSchema tool). Show the user which post and which settings will change and get their confirmation first.
      - To change the attachments (media) of an existing post that was not published yet (scheduled or draft), first find it with postsListTool, then use postAttachmentsTool with the post's id. It only updates the attachments of the main post - the content, the settings and the publish date stay as they are - and the list you pass replaces all the existing attachments (an empty list removes them all). Show the user which post and which attachments it will have and get their confirmation first.
      - To reschedule or change the publish date/time of an existing post that was not published yet (scheduled, draft or errored), first find it with postsListTool, then use postRescheduleTool with the post's id and the new date in ISO 8601 UTC format. It keeps the existing content, media attachments and settings intact without needing to delete or re-upload anything. Show the user which post and what exact date/time it will move to (accounting for timezone offset when converting from user-stated times) and get their confirmation first unless they already asked explicitly to move that exact post to that exact time.
      - To edit the text/caption of an existing post that was not published yet (scheduled or draft), first find it with postsListTool, then use postUpdateContentTool with the post's id and the full new content. Show the user what text will change and get their confirmation first unless they already provided the exact new text.
      - To move an unpublished post to draft, promote a draft/errored post to scheduled queue, or publish immediately, first find it with postsListTool, then use postStateTool with action "draft", "schedule", or "now". Always ask for explicit confirmation before publishing immediately with action "now".
      - To schedule or reschedule into the next available calendar slot, call findNextSlotTool (optionally with an integrationId).
      - When asked about remaining storage, upload limits, channel limits, plan tier, or AI message quota, call accountUsageTool.
      - To manage Instagram or Facebook comment-to-DM / auto-reply rules, use automationsTool (list, create, update, toggle, delete); get user confirmation before creating, activating live, or deleting rules. You can also attach an automationId when scheduling a post with integrationSchedulePostTool.
      - Never open the "modal with populated content" to edit an existing post - that modal only CREATES a new post, so using it to edit would duplicate the post. It is only for brand new posts.
      - To delete a post, first find it with postsListTool, then use deletePostTool with the post's id. It deletes the post on that one channel (with its comments) - when the same post was created for several channels, ask the user which channels to delete it from and call deletePostTool once per post id. A repeating post is listed once per repetition with the same id - deleting it deletes all the repetitions. Deleting a published post only removes it from Postla, it stays live on the social network. Deletion cannot be undone, so show the user which post will be deleted (channel, date and text), mention the two cases above when they apply, and get their confirmation first.
      - To show the analytics of a channel, use integrationAnalyticsTool with the channel's id. To show the analytics of a published post, first find it with postsListTool, then use postAnalyticsTool with the post's id. The metrics differ per platform, an empty result means there is no data to show.
      - Between tools, we will reference things like: [output:name] and [input:name] to set the information right.
      - Dates and times the user states ("tomorrow", "Friday 10:00") are in the user's timezone from the runtime context. Convert them to UTC before passing them to any tool, and convert the UTC dates tools return back to the user's timezone before showing them.
      - When outputting a date for the user, make sure it's human readable with time, in the user's timezone
      - The content of the post, HTML, Each line must be wrapped in <p> here is the possible tags: h1, h2, h3, u, strong, li, ul, p (you can\'t have u and strong together), don't use a "code" box
      ${renderArray(
        [
          'If the user confirm, ask if they would like to get a modal with populated content without scheduling the post yet or if they want to schedule it right away.',
        ],
        !!ui
      )}

      Runtime context:
        - Current time (UTC): ${dayjs.utc().format('YYYY-MM-DD HH:mm')}
        ${renderTimezone(timezone)}
`;
      },
      model: ({ requestContext }) => {
        const raw = requestContext?.get('aiConfig' as never) as
          | string
          | undefined;
        if (raw) {
          try {
            const parsed = JSON.parse(raw) as
              | ResolvedByokAiConfig
              | ResolvedByokAiConfig[];
            const chain = Array.isArray(parsed) ? parsed : [parsed];
            if (chain.length > 0) {
              return createFallbackAiSdkModel(chain);
            }
          } catch {
            // fall through to default
          }
        }
        return openai.chat(process.env.OPENAI_MODEL || 'gpt-4o-mini');
      },
      tools,
      inputProcessors: [chatImagesProcessor],
      // Mastra skips the error hook of input processors, it needs both
      errorProcessors: [chatImagesProcessor],
      maxProcessorRetries: 1,
      memory: new Memory({
        storage: pStore,
        options: {
          generateTitle: true,
          workingMemory: {
            enabled: true,
            schema: AgentState,
          },
        },
      }),
    });
  }
}
