import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import dayjs from 'dayjs';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { TranslationKey } from '@/i18n/translations';
import { formatDayDate } from '@/i18n/date';
import { useAuth } from '@/context/AuthContext';
import { postlaApi, resolveMediaUrl } from '@/api/client';
import { EditorPostGroup, EditorPostValue } from '@/api/types';
import { PlatformBadge } from '@/components/PlatformBadge';

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

// the web editor stores paragraphs as HTML, the text box edits plain lines
function htmlToText(html: string): string {
  return (html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (entity) => HTML_ENTITIES[entity])
    .trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// untouched text keeps the stored HTML as it is (links, mentions, bold); an
// edited post written on the web goes back as paragraphs, one written on
// mobile stays plain text. Stored content is always sanitized HTML, so the
// typed text is escaped either way
function textToContent(text: string, original: string): string {
  if (text === htmlToText(original)) {
    return original;
  }
  if (!/<p[\s>]/i.test(original)) {
    return escapeHtml(text);
  }
  return text
    .split('\n')
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');
}

// tags other than paragraphs and line breaks are formatting the text box drops
function hasRichFormatting(html: string): boolean {
  return /<(?!\/?(p|br)[\s>/])[a-z/][^>]*>/i.test(html || '');
}

export default function EditPostScreen() {
  const { colors } = useTheme();
  const { language, t } = useI18n();
  const { apiUrl } = useAuth();
  const router = useRouter();
  const { group } = useLocalSearchParams<{ group?: string }>();

  const [data, setData] = useState<EditorPostGroup | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [media, setMedia] = useState<EditorPostValue['image']>([]);
  const [date, setDate] = useState(() => new Date());
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!group) {
      setLoadError(t('edit_post_not_found'));
      return;
    }
    setLoadError(null);
    try {
      const res = await postlaApi.getPostGroup(group);
      const first = res?.posts?.[0];
      if (!first) {
        setLoadError(t('edit_post_not_found'));
        return;
      }
      setData(res);
      setText(htmlToText(first.content));
      setMedia(Array.isArray(first.image) ? first.image : []);
      setDate(new Date(first.publishDate));
    } catch (err: any) {
      setLoadError(err?.message || t('error_generic'));
    }
  }, [group, t]);

  useEffect(() => {
    load();
  }, [load]);

  const first = data?.posts?.[0];
  const isDraft = first?.state === 'DRAFT';

  // what the mobile editor cannot keep intact sends the user to the web
  const blocker: TranslationKey | null = !first
    ? null
    : first.intervalInDays
    ? 'edit_post_recurring'
    : first.state !== 'QUEUE' && first.state !== 'DRAFT'
    ? 'edit_post_not_editable'
    : null;

  const notes = useMemo(() => {
    const list: TranslationKey[] = [];
    if (!data || !first) {
      return list;
    }
    if (data.siblings?.length) {
      list.push('edit_post_siblings_note');
    }
    if (data.posts.length > 1) {
      list.push('edit_post_thread_note');
    }
    if (hasRichFormatting(first.content)) {
      // only shown because an edit drops it, a date-only change keeps it
      list.push('edit_post_formatting_note');
    }
    return list;
  }, [data, first]);

  const handleDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setPickerMode(null);
    }
    if (event.type === 'dismissed' || !selected) {
      return;
    }
    const next = new Date(date);
    if (pickerMode === 'date') {
      next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    } else {
      next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    }
    setDate(next);
  };

  const handleSave = async () => {
    if (!data || !first || blocker || saving) {
      return;
    }
    if (!text.trim() && media.length === 0) {
      Alert.alert(t('app_name'), t('compose_empty_err'));
      return;
    }
    if (!isDraft && dayjs(date).isBefore(dayjs())) {
      Alert.alert(t('app_name'), t('edit_post_past_date'));
      return;
    }

    // the automation is saved on the post, not with its settings
    const { automationId, ...settings } = data.settings || {};

    setSaving(true);
    try {
      await postlaApi.createPost({
        type: isDraft ? 'draft' : 'schedule',
        shortLink: false,
        date: date.toISOString(),
        tags: (first.tags || []).map(({ tag }) => ({
          value: tag.id,
          label: tag.name,
        })),
        posts: [
          {
            integration: { id: data.integration },
            group: data.group,
            automationId: automationId || '',
            settings: {
              ...settings,
              __type:
                settings.__type || first.integration?.providerIdentifier || '',
            },
            // only the first message is edited here, the rest of a thread
            // goes back unchanged
            value: data.posts.map((post, idx) => ({
              id: post.id,
              content: idx === 0 ? textToContent(text.trim(), post.content) : post.content,
              delay: post.delay || 0,
              // the media fields the web editor sends back
              image: (idx === 0 ? media : post.image || []).map(
                ({ id, path, alt, thumbnail, thumbnailTimestamp }) => ({
                  id,
                  path,
                  alt,
                  thumbnail,
                  thumbnailTimestamp,
                })
              ),
            })),
          },
        ],
      });
      Alert.alert(t('app_name'), t('edit_post_saved'));
      router.back();
    } catch (err: any) {
      Alert.alert(t('app_name'), err?.message || t('error_generic'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={[
            styles.backBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('edit_post_title')}
        </Text>
      </View>

      {loadError ? (
        <View style={styles.scroll}>
          <View
            style={[
              styles.noteCard,
              { backgroundColor: colors.surface, borderColor: colors.danger },
            ]}
          >
            <Text style={{ color: colors.danger, fontSize: 13.5 }}>{loadError}</Text>
          </View>
        </View>
      ) : !first ? (
        <ActivityIndicator size="small" color={colors.accent} style={{ marginTop: 28 }} />
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.channelRow}>
              <PlatformBadge identifier={first.integration?.providerIdentifier || ''} size={28} />
              <Text numberOfLines={1} style={[styles.channelName, { color: colors.text }]}>
                {first.integration?.name}
              </Text>
            </View>

            {blocker ? (
              <View
                style={[
                  styles.noteCard,
                  { backgroundColor: colors.surface, borderColor: colors.warning },
                ]}
              >
                <Text style={[styles.noteText, { color: colors.text }]}>{t(blocker)}</Text>
              </View>
            ) : (
              <>
                {notes.map((note) => (
                  <View
                    key={note}
                    style={[
                      styles.noteCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
                    <Text style={[styles.noteText, { color: colors.textMuted }]}>{t(note)}</Text>
                  </View>
                ))}

                <TextInput
                  value={text}
                  onChangeText={setText}
                  multiline
                  textAlignVertical="top"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.textArea,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                    },
                  ]}
                />

                {media.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.attachedRow}
                  >
                    {media.map((item, idx) => (
                      <View key={`${item.id || item.path}-${idx}`} style={styles.attachedItem}>
                        <Image
                          source={{ uri: resolveMediaUrl(item.path, apiUrl) }}
                          style={styles.attachedThumb}
                        />
                        <Pressable
                          onPress={() => setMedia((prev) => prev.filter((_, i) => i !== idx))}
                          style={[styles.removeMediaBtn, { backgroundColor: colors.danger }]}
                        >
                          <Ionicons name="close" size={14} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    ))}
                  </ScrollView>
                ) : null}

                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
                  {t('schedule_date_label')}
                </Text>
                <View style={styles.dateRow}>
                  <Pressable
                    onPress={() => setPickerMode('date')}
                    style={[
                      styles.dateBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="calendar-outline" size={17} color={colors.accent} />
                    <Text style={[styles.dateText, { color: colors.text }]}>
                      {formatDayDate(date, language)}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setPickerMode('time')}
                    style={[
                      styles.dateBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="time-outline" size={17} color={colors.accent} />
                    <Text style={[styles.dateText, { color: colors.text }]}>
                      {dayjs(date).format('HH:mm')}
                    </Text>
                  </Pressable>
                </View>
                {pickerMode ? (
                  <DateTimePicker
                    value={date}
                    mode={pickerMode}
                    is24Hour
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={handleDateChange}
                  />
                ) : null}

                <Pressable
                  disabled={saving}
                  onPress={handleSave}
                  style={[
                    styles.submitBtn,
                    { backgroundColor: colors.primary, opacity: saving ? 0.85 : 1 },
                  ]}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitBtnText}>{t('save')}</Text>
                  )}
                </Pressable>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 19, fontWeight: '700' },
  scroll: { padding: 16, paddingBottom: 36 },
  channelRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  channelName: { flex: 1, fontSize: 15, fontWeight: '700' },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  noteText: { flex: 1, fontSize: 13, lineHeight: 19 },
  textArea: {
    minHeight: 160,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    fontSize: 15,
    lineHeight: 22,
  },
  attachedRow: { gap: 10, marginTop: 12 },
  attachedItem: { position: 'relative' },
  attachedThumb: { width: 76, height: 76, borderRadius: 12 },
  removeMediaBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 18,
    marginBottom: 8,
  },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dateText: { fontSize: 14, fontWeight: '600' },
  submitBtn: {
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '700' },
});
