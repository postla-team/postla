'use client';

import React, {
  FC,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AssistantMessage as DefaultAssistantMessage,
  AssistantMessageProps,
  CopilotChat,
  CopilotKitCSSProperties,
  InputProps,
  UserMessageProps,
} from '@copilotkit/react-ui';
import { Input } from '@gitroom/frontend/components/agents/agent.input';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import {
  CopilotKit,
  useCopilotAction,
  useCopilotMessagesContext,
} from '@copilotkit/react-core';
import {
  MediaPortal,
  PropertiesContext,
} from '@gitroom/frontend/components/agents/agent';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { useParams } from 'next/navigation';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import {
  Message as CopilotMessage,
  TextMessage,
} from '@copilotkit/runtime-client-gql';
import { AddEditModal } from '@gitroom/frontend/components/new-launch/add.edit.modal';
import dayjs from 'dayjs';
import {
  fromUtc,
  getTimezone,
} from '@gitroom/frontend/components/layout/set.timezone';
import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { ExistingDataContextProvider } from '@gitroom/frontend/components/launches/helpers/use.existing.data';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import Link from 'next/link';
import useSWR from 'swr';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { BYOK_AI_PROVIDERS } from '@gitroom/nestjs-libraries/ai/ai-providers.config';
import { openEarlyAccessModal } from '@gitroom/frontend/components/early-access/early-access.modal';

export const AgentChat: FC = () => {
  const { backendUrl } = useVariables();
  const params = useParams<{ id: string }>();
  const { properties } = useContext(PropertiesContext);
  const t = useT();
  const user = useUser();
  const fetch = useFetch();

  const { data: aiStatus, mutate: mutateAiStatus } = useSWR<{
    configured: boolean;
    source: 'byok' | 'server' | 'none';
    fallbackCount?: number;
    quota?: {
      used: number;
      limit: number;
      remaining: number;
      month: string;
      unlimited: boolean;
    };
  }>(
    user?.hasAiProvider ? '/settings/ai-provider' : null,
    async (url: string) => {
      const res = await fetch(url);
      return res.json();
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  if (!user?.hasAiProvider) {
    return (
      <div className="trz agent bg-newBgColorInner flex flex-col justify-center items-center flex-1 p-[24px]">
        <div className="max-w-[680px] w-full rounded-[14px] border border-newBorder bg-newBgColor p-[28px] flex flex-col gap-[18px]">
          <div className="flex items-start gap-[14px]">
            <img
              src="/icons/postla-agent-mascot.png"
              alt="Köpük"
              width={52}
              height={52}
              className="w-[52px] h-[52px] rounded-[14px] object-cover ring-1 ring-[#14B8A6]/45 shrink-0"
            />
            <div className="flex flex-col gap-[6px]">
              <h2 className="text-[22px] font-[600] text-newTextColor">
                {t('agent_byok_title', 'Connect the Köpük AI Assistant (BYOK)')}
              </h2>
              <p className="text-[14px] text-textItemBlur leading-[1.6]">
                {t(
                  'agent_byok_description',
                  'Köpük works with your own API key at no extra commission. Get a key from free-tier providers like OpenRouter, Google Gemini, NVIDIA NIM or Groq and activate it in seconds.'
                )}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 tablet:grid-cols-2 mobile:grid-cols-1 gap-[10px]">
            {BYOK_AI_PROVIDERS.map((provider) => (
              <a
                key={provider.id}
                href={provider.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-[10px] border border-newBorder bg-newBgColorInner hover:border-emerald-500/60 p-[12px] flex flex-col gap-[4px] transition-colors"
              >
                <div className="flex items-center justify-between gap-[6px]">
                  <span className="text-[13px] font-[600] text-newTextColor">
                    {provider.nameKey
                      ? t(provider.nameKey, provider.name)
                      : provider.name}
                  </span>
                  <span className="text-[11px] text-emerald-400">↗</span>
                </div>
                <span className="text-[11px] text-textItemBlur">
                  {t(provider.badgeKey, provider.badge)}
                </span>
              </a>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-[12px] pt-[6px]">
            <span className="text-[12px] text-textItemBlur">
              {t(
                'agent_byok_mcp_hint',
                'You can also use the Claude / ChatGPT MCP connection from Settings → Agents / Dev.'
              )}
            </span>
            <Link
              href="/settings?tab=ai_provider"
              className="px-[18px] py-[10px] rounded-[8px] bg-emerald-600 hover:bg-emerald-500 text-white text-[14px] font-[600] whitespace-nowrap"
            >
              {t('agent_byok_connect_button', 'Settings → Connect AI Provider')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <CopilotKit
      {...(params.id === 'new' ? {} : { threadId: params.id })}
      credentials="include"
      runtimeUrl={backendUrl + '/copilot/agent'}
      useSingleEndpoint={true}
      showDevConsole={false}
      onError={() => {
        void mutateAiStatus();
      }}
      agent="postiz"
      properties={{
        integrations: properties,
        timezone: getTimezone(),
      }}
    >
      <Hooks />
      <LoadMessages id={params.id} />
      <div
        style={
          {
            '--copilot-kit-primary-color': 'var(--new-btn-text)',
            '--copilot-kit-background-color': 'var(--new-bg-color)',
          } as CopilotKitCSSProperties
        }
        className="trz agent bg-newBgColorInner flex flex-col transition-all flex-1 relative min-h-0"
      >
        {aiStatus?.source === 'server' &&
          aiStatus.quota &&
          !aiStatus.quota.unlimited && (
            <div className="px-[16px] py-[8px] border-b border-newBorder bg-newBgColor/80 flex flex-wrap items-center justify-between gap-[8px] text-[12px] z-[10]">
              <div className="flex items-center gap-[8px] text-newTextColor/85">
                <img
                  src="/icons/postla-agent-mascot.png"
                  alt="Köpük"
                  width={22}
                  height={22}
                  className="w-[22px] h-[22px] rounded-[6px] object-cover ring-1 ring-[#14B8A6]/45 shrink-0"
                />
                <span className="font-[600]">Köpük</span>
                <span className="text-textItemBlur">·</span>
                <span
                  className={
                    aiStatus.quota.remaining <= 3
                      ? 'text-amber-300 font-[600]'
                      : 'text-textItemBlur'
                  }
                >
                  {t(
                    'agent_quota_remaining',
                    'Remaining: {{remaining}} / {{limit}} messages',
                    {
                      remaining: aiStatus.quota.remaining,
                      limit: aiStatus.quota.limit,
                    }
                  )}
                </span>
              </div>
              <div className="flex items-center gap-[12px]">
                <Link
                  href="/settings?tab=ai_provider"
                  className="text-emerald-400 hover:underline font-[500]"
                >
                  {t(
                    'agent_quota_use_own_key',
                    'Use unlimited with your own API key'
                  )}
                </Link>
                {aiStatus.quota.remaining <=
                  Math.max(3, Math.ceil(aiStatus.quota.limit * 0.2)) && (
                  <button
                    type="button"
                    onClick={() =>
                      openEarlyAccessModal({ trigger_source: 'ai_quota_limit' })
                    }
                    className="px-[10px] py-[3px] rounded-[6px] bg-[#0F3D36] border border-[#14B8A6]/40 text-[#5EEAD4] font-[600] cursor-pointer"
                  >
                    {t('agent_quota_upgrade', 'Upgrade plan')}
                  </button>
                )}
              </div>
            </div>
          )}
        {aiStatus?.source === 'server' &&
          aiStatus.quota &&
          !aiStatus.quota.unlimited &&
          aiStatus.quota.remaining <= 0 && (
            <div className="px-[16px] py-[10px] border-b border-amber-500/30 bg-amber-500/10 text-[13px] text-amber-200 z-[10]">
              {t(
                'ai_provider_error_quota_exceeded',
                'You have used your monthly Köpük AI message quota ({{limit}}/{{limit}}). Upgrade your plan or connect your own API key in Settings → AI Provider to continue without limits.',
                { limit: aiStatus.quota.limit }
              )}
            </div>
          )}
        <div className="relative flex-1 w-full min-h-0">
          <div className="absolute inset-0 pb-[20px]">
            <CopilotChat
              className="w-full h-full"
              labels={{
                title: t('your_assistant', 'Köpük'),
                placeholder: t(
                  'agent_input_placeholder',
                  'Ask Köpük anything...'
                ),
                initial: t(
                  'agent_welcome_message',
                  `Hello, I am Köpük, your Postla assistant 🙌🏻.
              
I can help write, refine, and schedule a post or multiple posts to your connected channels.

You can select the channels you want to use from the left menu.

You can see your previous conversations from the right menu.

You can also use me as an MCP Server, check Settings >> Agents / Dev
`
                ),
              }}
              UserMessage={Message}
              AssistantMessage={PostlaAssistantMessage}
              Input={NewInput}
            />
          </div>
        </div>
      </div>
    </CopilotKit>
  );
};

const PostlaAssistantMessage: FC<AssistantMessageProps> = (props) => {
  const hasVisibleBody = Boolean(
    props.message?.content ||
      props.isLoading ||
      props.subComponent ||
      (props.message as any)?.generativeUI?.()
  );

  if (!hasVisibleBody) {
    return <DefaultAssistantMessage {...props} />;
  }

  return (
    <div className="flex items-start gap-[10px] w-full">
      <img
        src="/icons/postla-agent-mascot.png"
        alt="Köpük"
        width={30}
        height={30}
        className="w-[30px] h-[30px] rounded-[9px] object-cover ring-1 ring-[#14B8A6]/40 shrink-0 mt-[2px]"
      />
      <div className="flex-1 min-w-0">
        <DefaultAssistantMessage {...props} />
      </div>
    </div>
  );
};

const LoadMessages: FC<{ id: string }> = ({ id }) => {
  const { messages, setMessages } = useCopilotMessagesContext();
  const fetch = useFetch();
  const currentId = useRef<string | null>(null);
  const loaded = useRef<{ id: string; messages: CopilotMessage[] } | null>(
    null
  );

  const loadMessages = useCallback(async (idToSet: string) => {
    const data = await (await fetch(`/copilot/${idToSet}/list`)).json();
    const list = data.messages.map((p: any) => {
      return new TextMessage({
        content:
          p.content.content ||
          (p.content.parts || [])
            .map((part: any) => (part.type === 'text' ? part.text : ''))
            .join(''),
        role: p.role,
      });
    });

    if (currentId.current !== idToSet) {
      return;
    }

    loaded.current = { id: idToSet, messages: list };
    setMessages(list);
  }, []);

  useEffect(() => {
    currentId.current = id;
    if (id === 'new') {
      loaded.current = { id, messages: [] };
      setMessages([]);
      return;
    }
    loaded.current = null;
    loadMessages(id);
  }, [id]);

  // CopilotKit resolves loadAgentState to an empty list for Mastra local agents
  // and can clobber the messages we hold, depending on which request resolves last
  useEffect(() => {
    if (loaded.current?.id !== id) {
      return;
    }

    if (messages.length) {
      loaded.current.messages = messages;
      return;
    }

    if (loaded.current.messages.length) {
      setMessages(loaded.current.messages);
    }
  }, [messages, id]);

  return null;
};

const Message: FC<UserMessageProps> = (props) => {
  const convertContentToImagesAndVideo = useMemo(() => {
    const content = props.message?.content || '';
    const text =
      typeof content === 'string'
        ? content
        : content.map((p) => (p.type === 'text' ? p.text : '')).join('');

    // the message is what someone typed (a teammate's in a shared thread):
    // it stays text, only the media lines the input adds become tags
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/Video: (http.*mp4\n)/g, (match, p1) => {
        return `<video controls class="h-[150px] w-[150px] rounded-[8px] mb-[10px]"><source src="${p1.trim()}" type="video/mp4">Your browser does not support the video tag.</video>`;
      })
      .replace(/Image: (http.*\n)/g, (match, p1) => {
        return `<img src="${p1.trim()}" class="h-[150px] w-[150px] max-w-full border border-newBgColorInner" />`;
      })
      .replace(/\[\-\-Media\-\-\](.*)\[\-\-Media\-\-\]/g, (match, p1) => {
        return `<div class="flex justify-center mt-[20px]">${p1}</div>`;
      })
      .replace(
        /(\[--integrations--\][\s\S]*?\[--integrations--\])/g,
        (match, p1) => {
          return ``;
        }
      );
  }, [props.message?.content]);
  return (
    <div
      className="copilotKitMessage copilotKitUserMessage min-w-[300px]"
      dangerouslySetInnerHTML={{ __html: convertContentToImagesAndVideo }}
    />
  );
};
const NewInput: FC<InputProps> = (props) => {
  const [media, setMedia] = useState([] as { path: string; id: string }[]);
  const [value, setValue] = useState('');
  const { properties } = useContext(PropertiesContext);
  return (
    <>
      <MediaPortal
        value={value}
        media={media}
        setMedia={(e) => setMedia(e.target.value)}
      />
      <Input
        {...props}
        onChange={setValue}
        onSend={(text) => {
          const send = props.onSend(
            text +
              (media.length > 0
                ? '\n[--Media--]' +
                  media
                    .map((m) =>
                      hasExtension(m.path, 'mp4')
                        ? `Video: ${m.path}`
                        : `Image: ${m.path}`
                    )
                    .join('\n') +
                  '\n[--Media--]'
                : '') +
              `
${
  properties.length
    ? `[--integrations--]
Use the following social media platforms: ${JSON.stringify(
        properties.map((p) => ({
          id: p.id,
          platform: p.identifier,
          profilePicture: p.picture,
          additionalSettings: p.additionalSettings,
        }))
      )}
[--integrations--]`
    : ``
}`
          );
          setValue('');
          setMedia([]);
          return send;
        }}
      />
    </>
  );
};

export const Hooks: FC = () => {
  const modals = useModals();

  useCopilotAction({
    name: 'manualPosting',
    description:
      'This tool should be triggered when the user wants to manually add the generated post',
    parameters: [
      {
        name: 'list',
        type: 'object[]',
        description:
          'list of posts to schedule to different social media (integration ids)',
        attributes: [
          {
            name: 'integrationId',
            type: 'string',
            description: 'The integration id',
          },
          {
            name: 'date',
            type: 'string',
            description: 'UTC date of the scheduled post',
          },
          {
            name: 'settings',
            type: 'object',
            description: 'Settings for the integration [input:settings]',
          },
          {
            name: 'posts',
            type: 'object[]',
            description: 'list of posts / comments (one under another)',
            attributes: [
              {
                name: 'content',
                type: 'string',
                description: 'the content of the post',
              },
              {
                name: 'attachments',
                type: 'object[]',
                description: 'list of attachments',
                attributes: [
                  {
                    name: 'id',
                    type: 'string',
                    description: 'id of the attachment',
                  },
                  {
                    name: 'path',
                    type: 'string',
                    description: 'url of the attachment',
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => {
      if (status === 'executing') {
        return <OpenModal args={args} respond={respond} />;
      }

      return null;
    },
  });
  return null;
};

const OpenModal: FC<{
  respond: (value: any) => void;
  args: {
    list: {
      integrationId: string;
      date: string;
      settings?: Record<string, any>;
      posts: { content: string; attachments: { id: string; path: string }[] }[];
    }[];
  };
}> = ({ args, respond }) => {
  const modals = useModals();
  const { properties } = useContext(PropertiesContext);
  const startModal = useCallback(async () => {
    for (const integration of args.list) {
      await new Promise((res) => {
        const group = makeId(10);
        modals.openModal({
          id: 'add-edit-modal',
          closeOnClickOutside: false,
          removeLayout: true,
          closeOnEscape: false,
          withCloseButton: false,
          askClose: true,
          size: '80%',
          title: ``,
          classNames: {
            modal: 'w-[100%] max-w-[1400px] text-textColor',
          },
          children: (
            <ExistingDataContextProvider
              value={{
                group,
                integration: integration.integrationId,
                integrationPicture:
                  properties.find((p) => p.id === integration.integrationId)
                    ?.picture || '',
                settings: integration.settings || {},
                posts: integration.posts.map((p) => ({
                  approvedSubmitForOrder: 'NO',
                  content: p.content,
                  createdAt: new Date().toISOString(),
                  state: 'DRAFT',
                  id: makeId(10),
                  settings: JSON.stringify(integration.settings || {}),
                  group,
                  integrationId: integration.integrationId,
                  integration: properties.find(
                    (p) => p.id === integration.integrationId
                  ),
                  publishDate: dayjs.utc(integration.date).toISOString(),
                  image: p.attachments.map((a) => ({
                    id: a.id,
                    path: a.path,
                  })),
                })),
              }}
            >
              <AddEditModal
                date={fromUtc(integration.date)}
                allIntegrations={properties}
                integrations={properties.filter(
                  (p) => p.id === integration.integrationId
                )}
                onlyValues={integration.posts.map((p) => ({
                  content: p.content,
                  id: makeId(10),
                  settings: integration.settings || {},
                  image: p.attachments.map((a) => ({
                    id: a.id,
                    path: a.path,
                  })),
                }))}
                reopenModal={() => {}}
                mutate={() => res(true)}
              />
            </ExistingDataContextProvider>
          ),
        });
      });
    }

    respond('User scheduled all the posts');
  }, [args, respond, properties]);

  useEffect(() => {
    startModal();
  }, []);
  return (
    <div onClick={() => respond('continue')}>
      Opening manually ${JSON.stringify(args)}
    </div>
  );
};
