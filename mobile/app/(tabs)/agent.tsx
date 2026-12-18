import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';
import { getWebOriginFromApiUrl, postlaApi } from '@/api/client';
import {
  AgentMessage,
  AgentThread,
  AiProviderStatus,
  IntegrationChannel,
} from '@/api/types';
import { PlatformBadge } from '@/components/PlatformBadge';

const AGENT_MASCOT = require('../../assets/agent-mascot.png');

function formatAgentReplyText(raw: string): string {
  if (!raw) {
    return '';
  }
  return raw
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/li>\s*<li[^>]*>/gi, '\n• ')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// the agent reads "tomorrow at 10" in this zone; the server drops an invalid one
function deviceTimezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export default function AgentScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { apiUrl } = useAuth();
  const router = useRouter();

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const userStoppedRef = useRef(false);

  const [aiStatus, setAiStatus] = useState<AiProviderStatus | null>(null);
  const [channels, setChannels] = useState<IntegrationChannel[]>([]);
  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>([]);
  const [threadId, setThreadId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [threads, setThreads] = useState<AgentThread[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const loadBootstrap = useCallback(async () => {
    try {
      const [status, list] = await Promise.all([
        postlaApi.getAiStatus().catch(() => null),
        postlaApi.getIntegrations().catch(() => [] as IntegrationChannel[]),
      ]);
      if (status) {
        setAiStatus(status);
      }
      setChannels(list.filter((c) => !c.disabled));
    } catch {
      // Ignore transient load error
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadBootstrap]);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [messages.length, sending]);

  const toggleChannel = (id: string) => {
    setSelectedChannelIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedIntegrationsPayload = useMemo(
    () =>
      channels
        .filter((c) => selectedChannelIds.includes(c.id))
        .map((c) => ({
          id: c.id,
          name: c.name,
          identifier: c.identifier,
        })),
    [channels, selectedChannelIds]
  );

  const handleOpenHistory = async () => {
    setHistoryOpen(true);
    setLoadingThreads(true);
    try {
      const list = await postlaApi.getAgentThreads();
      setThreads(list);
    } catch {
      setThreads([]);
    } finally {
      setLoadingThreads(false);
    }
  };

  const handleSelectThread = async (selectedId: string) => {
    abortControllerRef.current?.abort();
    setSending(false);
    setActiveTool(null);
    setHistoryOpen(false);
    setLoadingMessages(true);
    try {
      const loaded = await postlaApi.getAgentMessages(selectedId);
      setThreadId(selectedId);
      setMessages(loaded);
    } catch (err: any) {
      Alert.alert(t('app_name'), err?.message || t('error_generic'));
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleNewChat = () => {
    abortControllerRef.current?.abort();
    setSending(false);
    setActiveTool(null);
    setThreadId(undefined);
    setMessages([]);
  };

  const handleStop = () => {
    userStoppedRef.current = true;
    abortControllerRef.current?.abort();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) {
      return;
    }

    if (!overrideText) {
      setInput('');
    }

    const userMsg: AgentMessage = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      content: text,
    };
    const streamMsgId = `local-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const placeholderMsg: AgentMessage = {
      id: streamMsgId,
      role: 'assistant',
      content: '',
      toolsUsed: [],
      streaming: true,
    };

    const controller = new AbortController();
    abortControllerRef.current = controller;
    userStoppedRef.current = false;

    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setSending(true);
    setActiveTool(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    try {
      await postlaApi.streamAgentMessage(
        {
          message: text,
          threadId,
          integrations: selectedIntegrationsPayload,
          timezone: deviceTimezone(),
        },
        {
          onMeta: (nextThreadId) => {
            if (nextThreadId) {
              setThreadId(nextThreadId);
            }
          },
          onTool: (toolName) => {
            setActiveTool(toolName);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId
                  ? {
                      ...m,
                      toolsUsed: m.toolsUsed?.includes(toolName)
                        ? m.toolsUsed
                        : [...(m.toolsUsed || []), toolName],
                    }
                  : m
              )
            );
          },
          onDelta: (delta) => {
            setActiveTool(null);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId
                  ? { ...m, content: `${m.content}${delta}` }
                  : m
              )
            );
          },
          onDone: (result) => {
            if (result.threadId) {
              setThreadId(result.threadId);
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId
                  ? {
                      ...m,
                      streaming: false,
                      content: m.content || '—',
                      toolsUsed:
                        result.toolsUsed.length > 0
                          ? result.toolsUsed
                          : m.toolsUsed,
                    }
                  : m
              )
            );
          },
        },
        controller.signal
      );
    } catch (err: any) {
      if (userStoppedRef.current || err?.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamMsgId ? { ...m, streaming: false, stopped: true } : m
          )
        );
      } else {
        setMessages((prev) =>
          prev
            .map((m) =>
              m.id === streamMsgId ? { ...m, streaming: false } : m
            )
            .filter((m) => m.id !== streamMsgId || m.content.trim().length > 0)
        );
        Alert.alert(t('app_name'), err?.message || t('error_generic'));
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setActiveTool(null);
      setSending(false);
      postlaApi
        .getAiStatus()
        .then((st) => setAiStatus(st))
        .catch(() => {});
    }
  };

  const handleUseInCompose = (text: string) => {
    router.push({
      pathname: '/(tabs)/compose',
      params: { initialCaption: formatAgentReplyText(text) },
    });
  };

  const handleOpenAiSetup = () => {
    const origin = getWebOriginFromApiUrl(apiUrl);
    WebBrowser.openBrowserAsync(`${origin}/settings?tab=ai_provider`).catch(
      () => {}
    );
  };

  const quickPrompts = [
    t('agent_prompt_1'),
    t('agent_prompt_2'),
    t('agent_prompt_3'),
    t('agent_prompt_4'),
  ];

  const statusBadgeText = useMemo(() => {
    if (!aiStatus?.configured) {
      return null;
    }
    if (
      aiStatus.source === 'server' &&
      aiStatus.quota &&
      !aiStatus.quota.unlimited
    ) {
      return `${t('agent_quota_label')} · ${aiStatus.quota.remaining}/${aiStatus.quota.limit}`;
    }
    if (aiStatus.source === 'byok') {
      return 'BYOK';
    }
    return t('agent_quota_label');
  }, [aiStatus, t]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.headerLeft}>
            <Image
              source={AGENT_MASCOT}
              style={[
                styles.headerMascot,
                { borderColor: `${colors.accent}55` },
              ]}
            />
            <View style={styles.headerTitleWrap}>
              <Text
                numberOfLines={1}
                style={[styles.headerTitle, { color: colors.text }]}
              >
                {t('agent_title')}
              </Text>
              {statusBadgeText ? (
                <Text
                  numberOfLines={1}
                  style={[styles.quotaSubText, { color: colors.accent }]}
                >
                  {statusBadgeText}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={handleOpenHistory}
              hitSlop={8}
              accessibilityLabel={t('agent_history')}
              style={[
                styles.iconBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="time-outline" size={18} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={handleNewChat}
              hitSlop={6}
              accessibilityLabel={t('agent_new_chat')}
              style={[
                styles.newChatBtn,
                {
                  backgroundColor: colors.badgeBg,
                  borderColor: `${colors.primary}66`,
                },
              ]}
            >
              <Ionicons
                name="create-outline"
                size={16}
                color={colors.badgeText}
              />
              <Text style={[styles.newChatBtnText, { color: colors.badgeText }]}>
                {t('agent_new_chat')}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Optional Channel Context Strip */}
        {channels.length > 0 ? (
          <View
            style={[
              styles.contextBar,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.contextScroll}
            >
              <Text style={[styles.contextLabel, { color: colors.textMuted }]}>
                {t('agent_channels_context')}:
              </Text>
              {channels.map((ch) => {
                const selected = selectedChannelIds.includes(ch.id);
                return (
                  <Pressable
                    key={ch.id}
                    onPress={() => toggleChannel(ch.id)}
                    style={[
                      styles.channelChip,
                      {
                        backgroundColor: selected
                          ? colors.badgeBg
                          : colors.surfaceAlt,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <PlatformBadge identifier={ch.identifier} size={18} />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.channelChipText,
                        { color: selected ? colors.badgeText : colors.text },
                      ]}
                    >
                      {ch.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Messages / Welcome */}
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.messagesScroll}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            if (sending) {
              scrollRef.current?.scrollToEnd({ animated: false });
            }
          }}
        >
          {loadingMessages ? (
            <ActivityIndicator
              size="small"
              color={colors.accent}
              style={{ marginTop: 32 }}
            />
          ) : messages.length === 0 ? (
            aiStatus && !aiStatus.configured ? (
              <View
                style={[
                  styles.setupCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.welcomeMascotWrap,
                    { borderColor: `${colors.accent}66` },
                  ]}
                >
                  <Image
                    source={AGENT_MASCOT}
                    style={styles.welcomeMascotImg}
                  />
                </View>
                <Text style={[styles.welcomeTitle, { color: colors.text }]}>
                  {t('agent_not_configured_title')}
                </Text>
                <Text style={[styles.welcomeDesc, { color: colors.textMuted }]}>
                  {t('agent_not_configured_desc')}
                </Text>
                <Pressable
                  onPress={handleOpenAiSetup}
                  style={[styles.setupBtn, { backgroundColor: colors.primary }]}
                >
                  <Ionicons name="open-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.setupBtnText}>
                    {t('agent_configure_web')}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.welcomeWrap}>
                <View
                  style={[
                    styles.welcomeMascotWrap,
                    { borderColor: `${colors.accent}66` },
                  ]}
                >
                  <Image
                    source={AGENT_MASCOT}
                    style={styles.welcomeMascotImg}
                  />
                </View>
                <Text style={[styles.welcomeTitle, { color: colors.text }]}>
                  {t('agent_welcome_title')}
                </Text>
                <Text style={[styles.welcomeDesc, { color: colors.textMuted }]}>
                  {t('agent_welcome_desc')}
                </Text>

                <View style={styles.promptsGrid}>
                  {quickPrompts.map((prompt, idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => handleSend(prompt)}
                      style={[
                        styles.promptCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Ionicons
                        name="flash-outline"
                        size={16}
                        color={colors.accent}
                      />
                      <Text
                        style={[styles.promptText, { color: colors.text }]}
                      >
                        {prompt}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )
          ) : (
            <View style={styles.messagesList}>
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const cleanText = formatAgentReplyText(msg.content);

                if (isUser) {
                  return (
                    <View
                      key={msg.id}
                      style={[
                        styles.userBubble,
                        { backgroundColor: colors.primary },
                      ]}
                    >
                      <Text style={styles.userText}>{cleanText}</Text>
                    </View>
                  );
                }

                return (
                  <View key={msg.id} style={styles.assistantRow}>
                    <Image
                      source={AGENT_MASCOT}
                      style={[
                        styles.assistantAvatar,
                        { borderColor: `${colors.accent}44` },
                      ]}
                    />
                    <View
                      style={[
                        styles.assistantBubble,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                    {msg.streaming && !cleanText ? (
                      <View style={styles.inlineThinkingRow}>
                        <ActivityIndicator size="small" color={colors.accent} />
                        <Text
                          style={[
                            styles.thinkingText,
                            { color: colors.textMuted },
                          ]}
                        >
                          {activeTool
                            ? `${t('agent_running_tool')}: ${activeTool}`
                            : t('agent_thinking')}
                        </Text>
                      </View>
                    ) : cleanText ? (
                      <Text style={[styles.assistantText, { color: colors.text }]}>
                        {cleanText}
                        {msg.streaming ? ' ▍' : ''}
                      </Text>
                    ) : null}

                    {msg.streaming && Boolean(cleanText) && activeTool ? (
                      <View style={styles.inlineThinkingRow}>
                        <ActivityIndicator size="small" color={colors.accent} />
                        <Text
                          style={[
                            styles.thinkingText,
                            { color: colors.textMuted },
                          ]}
                        >
                          {`${t('agent_running_tool')}: ${activeTool}`}
                        </Text>
                      </View>
                    ) : null}

                    {msg.toolsUsed && msg.toolsUsed.length > 0 ? (
                      <View style={styles.toolsRow}>
                        {msg.toolsUsed.map((tool) => (
                          <View
                            key={tool}
                            style={[
                              styles.toolPill,
                              {
                                backgroundColor: colors.surfaceAlt,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <Ionicons
                              name="construct-outline"
                              size={11}
                              color={colors.textMuted}
                            />
                            <Text
                              style={[
                                styles.toolText,
                                { color: colors.textMuted },
                              ]}
                            >
                              {tool}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : null}

                    {msg.stopped ? (
                      <View style={styles.stoppedRow}>
                        <Ionicons
                          name="stop-circle-outline"
                          size={13}
                          color={colors.textMuted}
                        />
                        <Text
                          style={[
                            styles.stoppedText,
                            { color: colors.textMuted },
                          ]}
                        >
                          {t('agent_stopped')}
                        </Text>
                      </View>
                    ) : null}

                    {!msg.streaming && Boolean(cleanText) ? (
                      <Pressable
                        onPress={() => handleUseInCompose(cleanText)}
                        style={[
                          styles.composeActionBtn,
                          {
                            backgroundColor: colors.badgeBg,
                            borderColor: colors.primary,
                          },
                        ]}
                      >
                        <Ionicons
                          name="create-outline"
                          size={14}
                          color={colors.badgeText}
                        />
                        <Text
                          style={[
                            styles.composeActionText,
                            { color: colors.badgeText },
                          ]}
                        >
                          {t('agent_use_in_compose')}
                        </Text>
                      </Pressable>
                    ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* Bottom Input Bar */}
        <View
          style={[
            styles.inputBar,
            { backgroundColor: colors.surface, borderTopColor: colors.border },
          ]}
        >
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t('agent_input_placeholder')}
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={4000}
            style={[
              styles.textInput,
              {
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />
          {sending ? (
            <Pressable
              onPress={handleStop}
              accessibilityLabel={t('agent_stop')}
              style={[
                styles.sendBtn,
                { backgroundColor: colors.danger },
              ]}
            >
              <Ionicons name="stop" size={18} color="#FFFFFF" />
            </Pressable>
          ) : (
            <Pressable
              disabled={!input.trim()}
              onPress={() => handleSend()}
              style={[
                styles.sendBtn,
                {
                  backgroundColor: colors.primary,
                  opacity: !input.trim() ? 0.45 : 1,
                },
              ]}
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Thread History Modal */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {t('agent_history')}
              </Text>
              <Pressable onPress={() => setHistoryOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                setHistoryOpen(false);
                handleNewChat();
              }}
              style={[
                styles.modalNewChatBtn,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons name="create-outline" size={18} color={colors.text} />
              <Text style={[styles.modalNewChatText, { color: colors.text }]}>
                {t('agent_new_chat')}
              </Text>
            </Pressable>

            {loadingThreads ? (
              <ActivityIndicator
                size="small"
                color={colors.accent}
                style={{ marginVertical: 28 }}
              />
            ) : threads.length === 0 ? (
              <Text style={[styles.emptyThreads, { color: colors.textMuted }]}>
                {t('agent_history_empty')}
              </Text>
            ) : (
              <ScrollView contentContainerStyle={styles.threadsList}>
                {threads.map((item) => {
                  const active = item.id === threadId;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => handleSelectThread(item.id)}
                      style={[
                        styles.threadRow,
                        {
                          backgroundColor: active
                            ? colors.badgeBg
                            : colors.surfaceAlt,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={16}
                        color={active ? colors.badgeText : colors.textMuted}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.threadTitle,
                          { color: active ? colors.badgeText : colors.text },
                        ]}
                      >
                        {item.title?.trim() || t('agent_untitled_thread')}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerMascot: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  headerTitle: { fontSize: 16.5, fontWeight: '700' },
  quotaSubText: { fontSize: 11.5, fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  newChatBtnText: { fontSize: 13, fontWeight: '700' },
  contextBar: {
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  contextScroll: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  contextLabel: { fontSize: 11.5, fontWeight: '600' },
  channelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    maxWidth: 150,
  },
  channelChipText: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  messagesScroll: {
    padding: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },
  welcomeWrap: {
    alignItems: 'center',
    paddingTop: 18,
  },
  setupCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    marginTop: 16,
  },
  welcomeMascotWrap: {
    width: 76,
    height: 76,
    borderRadius: 22,
    borderWidth: 1.5,
    overflow: 'hidden',
    marginBottom: 12,
  },
  welcomeMascotImg: {
    width: 76,
    height: 76,
  },
  welcomeTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  welcomeDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
  },
  setupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  setupBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  promptsGrid: { width: '100%', gap: 10 },
  promptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  promptText: { flex: 1, fontSize: 13.5, fontWeight: '500', lineHeight: 19 },
  messagesList: { gap: 12 },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
    borderRadius: 16,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userText: { color: '#FFFFFF', fontSize: 14, lineHeight: 20 },
  assistantRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  assistantAvatar: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1,
    marginTop: 2,
  },
  assistantBubble: {
    flexShrink: 1,
    maxWidth: '85%',
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  assistantText: { fontSize: 14, lineHeight: 21 },
  toolsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  toolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  toolText: { fontSize: 11, fontWeight: '600' },
  composeActionBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  composeActionText: { fontSize: 12, fontWeight: '700' },
  inlineThinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thinkingText: { fontSize: 13, fontWeight: '500' },
  stoppedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stoppedText: { fontSize: 11.5, fontWeight: '500' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  textInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14.5,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 20,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalNewChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  modalNewChatText: { fontSize: 14.5, fontWeight: '600' },
  emptyThreads: {
    textAlign: 'center',
    paddingVertical: 28,
    fontSize: 13.5,
  },
  threadsList: { gap: 8, paddingBottom: 16 },
  threadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  threadTitle: { flex: 1, fontSize: 14, fontWeight: '600' },
});
