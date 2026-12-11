import React, { ReactNode, useMemo, useRef, useState } from 'react';
import {
  useCopilotChatInternal,
  useCopilotContext,
  useCopilotReadable,
} from '@copilotkit/react-core';
import AutoResizingTextarea from '@gitroom/frontend/components/agents/agent.textarea';
import { useChatContext, InputProps } from '@copilotkit/react-ui';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
const MAX_NEWLINES = 6;

export const Input = ({
  inProgress,
  onSend,
  isVisible = false,
  onStop,
  onUpload,
  hideStopButton = false,
  onChange,
  attachments,
}: InputProps & {
  onChange: (value: string) => void;
  attachments?: ReactNode;
}) => {
  const context = useChatContext();
  const copilotContext = useCopilotContext();
  const t = useT();
  const showPoweredBy = !copilotContext.copilotApiConfig?.publicApiKey;

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isComposing, setIsComposing] = useState(false);

  const handleDivClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;

    // a button, the media tools and the popups they open keep their own focus
    // (popups in a portal still bubble here, but are not inside this box)
    if (
      !event.currentTarget.contains(target) ||
      target.closest('button, .editor')
    )
      return;

    // If the user clicked the textarea, do nothing (it's already focused)
    if (target.tagName === 'TEXTAREA') return;

    // Otherwise, focus the textarea
    textareaRef.current?.focus();
  };

  const [text, setText] = useState('');
  const send = () => {
    if (inProgress) return;
    onSend(text);
    setText('');

    textareaRef.current?.focus();
  };

  const isInProgress = inProgress;

  const { interrupt, stopGeneration } = useCopilotChatInternal();
  const canSend = useMemo(() => {
    return !isInProgress && text.trim().length > 0 && !interrupt;
  }, [interrupt, isInProgress, text]);

  const canStop = useMemo(() => {
    return isInProgress && !hideStopButton;
  }, [isInProgress, hideStopButton]);

  const handleStop = () => {
    if (onStop) {
      onStop();
    } else {
      stopGeneration?.();
    }
  };

  return (
    <div
      className={`copilotKitInputContainer ${
        showPoweredBy ? 'poweredByContainer' : ''
      }`}
    >
      <div className="copilotKitInput" onClick={handleDivClick}>
        {attachments}
        <AutoResizingTextarea
          ref={textareaRef}
          placeholder={context.labels.placeholder}
          autoFocus={false}
          maxRows={MAX_NEWLINES}
          value={text}
          onChange={(event) => {
            onChange(event.target.value);
            setText(event.target.value);
          }}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && canStop) {
              event.preventDefault();
              handleStop();
              return;
            }
            if (event.key === 'Enter' && !event.shiftKey && !isComposing) {
              event.preventDefault();
              if (canSend) {
                send();
              }
            }
          }}
        />
        <div className="copilotKitInputControls">
          {onUpload && (
            <button
              type="button"
              onClick={onUpload}
              className="copilotKitInputControlButton"
            >
              {context.icons.uploadIcon}
            </button>
          )}

          <div style={{ flexGrow: 1 }} />
          {canStop ? (
            <button
              type="button"
              onClick={handleStop}
              title={t(
                'agent_stop_generation_tooltip',
                'Stop generation (Esc)'
              )}
              aria-label={t('agent_stop_generation', 'Stop')}
              data-copilotkit-in-progress={inProgress}
              data-test-id="copilot-chat-request-in-progress"
              className="inline-flex items-center justify-center w-[34px] h-[34px] shrink-0 rounded-full bg-btnText text-newBgColorInner hover:opacity-80 transition-opacity cursor-pointer"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="currentColor"
                aria-hidden="true"
              >
                <rect width="12" height="12" rx="2.5" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSend}
              onClick={send}
              data-copilotkit-in-progress={inProgress}
              data-test-id="copilot-chat-ready"
              className="inline-flex items-center justify-center w-[34px] h-[34px] shrink-0 rounded-full bg-btnText text-newBgColorInner hover:opacity-80 disabled:bg-newSep disabled:hover:opacity-100 disabled:cursor-default transition-opacity cursor-pointer [&>svg]:w-[20px] [&>svg]:h-[20px] [&>svg]:stroke-[2.25]"
            >
              {context.icons.sendIcon}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
