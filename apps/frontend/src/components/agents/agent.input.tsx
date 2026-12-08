import React, { useMemo, useRef, useState } from 'react';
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
}: InputProps & { onChange: (value: string) => void }) => {
  const context = useChatContext();
  const copilotContext = useCopilotContext();
  const t = useT();
  const showPoweredBy = !copilotContext.copilotApiConfig?.publicApiKey;

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isComposing, setIsComposing] = useState(false);

  const handleDivClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;

    // If the user clicked a button or inside a button, don't focus the textarea
    if (target.closest('button')) return;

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
              title={t('agent_stop_generation_tooltip', 'Stop generation (Esc)')}
              aria-label={t('agent_stop_generation', 'Stop')}
              data-copilotkit-in-progress={inProgress}
              data-test-id="copilot-chat-request-in-progress"
              className="inline-flex items-center gap-[6px] px-[12px] py-[6px] rounded-[8px] bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-400 text-[12px] font-[600] transition-colors cursor-pointer"
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 12 12"
                fill="currentColor"
                aria-hidden="true"
              >
                <rect width="12" height="12" rx="2.5" />
              </svg>
              <span>{t('agent_stop_generation', 'Stop')}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSend}
              onClick={send}
              data-copilotkit-in-progress={inProgress}
              data-test-id="copilot-chat-ready"
              className="copilotKitInputControlButton"
            >
              {context.icons.sendIcon}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
