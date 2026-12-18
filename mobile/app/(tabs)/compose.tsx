import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { formatDayDate } from '@/i18n/date';
import { useAuth } from '@/context/AuthContext';
import { postlaApi, resolveMediaUrl } from '@/api/client';
import { IntegrationChannel, MediaItem } from '@/api/types';
import { PlatformBadge } from '@/components/PlatformBadge';

type PublishMode = 'schedule' | 'now' | 'draft';

export default function ComposeScreen() {
  const { colors } = useTheme();
  const { language, t } = useI18n();
  const { apiUrl } = useAuth();
  const router = useRouter();
  const { initialCaption, initialDate } = useLocalSearchParams<{
    initialCaption?: string;
    initialDate?: string;
  }>();
  // a date chosen from the calendar wins over the next free slot
  const dateFromParamsRef = useRef(false);

  const [channels, setChannels] = useState<IntegrationChannel[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [caption, setCaption] = useState('');
  const [youtubeTitle, setYoutubeTitle] = useState('');
  const [attachedMedia, setAttachedMedia] = useState<MediaItem[]>([]);
  const [mode, setMode] = useState<PublishMode>('schedule');
  const [scheduleDate, setScheduleDate] = useState<Date>(() =>
    dayjs().add(1, 'hour').startOf('minute').toDate()
  );
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);

  const [loadingChannels, setLoadingChannels] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryItems, setLibraryItems] = useState<MediaItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoadingChannels(true);
    try {
      const [list, slot] = await Promise.all([
        postlaApi.getIntegrations(),
        postlaApi.findSlot().catch(() => null),
      ]);
      const active = list.filter((c) => !c.disabled);
      setChannels(active);
      if (active.length === 1) {
        setSelectedIds([active[0].id]);
      }
      if (slot?.date && !dateFromParamsRef.current) {
        const parsed = new Date(slot.date);
        if (!Number.isNaN(parsed.getTime())) {
          setScheduleDate(parsed);
        }
      }
    } catch {
      // Ignore transient error
    } finally {
      setLoadingChannels(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (typeof initialDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
      return;
    }
    const morning = dayjs(`${initialDate}T10:00`);
    const soonest = dayjs().add(1, 'hour').startOf('minute');
    dateFromParamsRef.current = true;
    setMode('schedule');
    setScheduleDate((morning.isBefore(soonest) ? soonest : morning).toDate());
  }, [initialDate]);

  useEffect(() => {
    if (typeof initialCaption === 'string' && initialCaption.trim()) {
      setCaption(initialCaption);
    }
  }, [initialCaption]);

  const selectedChannels = useMemo(
    () => channels.filter((c) => selectedIds.includes(c.id)),
    [channels, selectedIds]
  );

  const hasYouTube = useMemo(
    () => selectedChannels.some((c) => c.identifier === 'youtube'),
    [selectedChannels]
  );

  const canSubmit = useMemo(
    () =>
      selectedChannels.length > 0 &&
      (Boolean(caption.trim()) || attachedMedia.length > 0) &&
      (!hasYouTube || mode === 'draft' || Boolean(youtubeTitle.trim())),
    [selectedChannels.length, caption, attachedMedia.length, hasYouTube, mode, youtubeTitle]
  );

  const allSelected =
    channels.length > 0 && selectedIds.length === channels.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(channels.map((c) => c.id));
    }
  };

  const toggleChannel = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePickMedia = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('app_name'), t('error_generic'));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      quality: 0.9,
    });

    if (result.canceled || !result.assets?.length) {
      return;
    }

    setUploading(true);
    try {
      const uploaded: MediaItem[] = [];
      for (const asset of result.assets) {
        const saved = await postlaApi.uploadMedia({
          uri: asset.uri,
          fileName: asset.fileName,
          mimeType: asset.mimeType,
          type: asset.type,
        });
        uploaded.push(saved);
      }
      setAttachedMedia((prev) => [...prev, ...uploaded]);
    } catch (err: any) {
      Alert.alert(t('app_name'), err?.message || t('error_generic'));
    } finally {
      setUploading(false);
    }
  };

  const handleOpenLibrary = async () => {
    setLibraryOpen(true);
    setLoadingLibrary(true);
    try {
      const res = await postlaApi.getMedia(1);
      setLibraryItems(res.results);
    } catch (err: any) {
      Alert.alert(t('app_name'), err?.message || t('error_generic'));
    } finally {
      setLoadingLibrary(false);
    }
  };

  const handleAttachFromLibrary = (item: MediaItem) => {
    if (!attachedMedia.some((m) => m.id === item.id)) {
      setAttachedMedia((prev) => [...prev, item]);
    }
    setLibraryOpen(false);
  };

  const handleDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setPickerMode(null);
    }
    if (event.type === 'dismissed' || !selected) {
      return;
    }
    if (pickerMode === 'date') {
      const next = new Date(scheduleDate);
      next.setFullYear(
        selected.getFullYear(),
        selected.getMonth(),
        selected.getDate()
      );
      setScheduleDate(next);
    } else if (pickerMode === 'time') {
      const next = new Date(scheduleDate);
      next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      setScheduleDate(next);
    }
  };

  const handleSubmit = async () => {
    if (selectedChannels.length === 0) {
      Alert.alert(t('app_name'), t('compose_select_channel_err'));
      return;
    }
    if (!caption.trim() && attachedMedia.length === 0) {
      Alert.alert(t('app_name'), t('compose_empty_err'));
      return;
    }
    if (hasYouTube && mode !== 'draft' && !youtubeTitle.trim()) {
      Alert.alert(t('app_name'), t('compose_youtube_title_err'));
      return;
    }

    setSubmitting(true);
    try {
      const publishDateIso =
        mode === 'now' ? new Date().toISOString() : scheduleDate.toISOString();

      await postlaApi.createPost({
        type: mode,
        shortLink: false,
        date: publishDateIso,
        tags: [],
        posts: selectedChannels.map((ch) => ({
          integration: { id: ch.id },
          value: [
            {
              content: caption.trim(),
              image: attachedMedia.map((m) => ({
                ...(m.id ? { id: m.id } : {}),
                path: m.path,
              })),
            },
          ],
          settings:
            ch.identifier === 'youtube'
              ? {
                  __type: 'youtube',
                  title: youtubeTitle.trim() || 'Postla Video',
                  type: 'public',
                }
              : {
                  __type: ch.identifier,
                },
        })),
      });

      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});

      const msgKey =
        mode === 'now'
          ? 'compose_success_now'
          : mode === 'draft'
          ? 'compose_success_draft'
          : 'compose_success_schedule';

      Alert.alert(t('app_name'), t(msgKey));
      setCaption('');
      setYoutubeTitle('');
      setAttachedMedia([]);
      router.push('/(tabs)');
    } catch (err: any) {
      Alert.alert(t('app_name'), err?.message || t('error_generic'));
    } finally {
      setSubmitting(false);
    }
  };

  const submitLabel =
    mode === 'now'
      ? t('submit_now')
      : mode === 'draft'
      ? t('submit_draft')
      : t('submit_schedule');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('compose_title')}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.channelHeaderRow}>
          <View style={styles.channelTitleGroup}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted, marginBottom: 0 }]}>
              {t('select_channels_label')}
            </Text>
            {channels.length > 0 ? (
              <View style={[styles.countPill, { backgroundColor: colors.badgeBg }]}>
                <Text style={[styles.countPillText, { color: colors.badgeText }]}>
                  {selectedChannels.length} {t('selected_count')}
                </Text>
              </View>
            ) : null}
          </View>
          {channels.length > 0 ? (
            <Pressable onPress={toggleSelectAll} hitSlop={8}>
              <Text style={[styles.selectAllText, { color: colors.accent }]}>
                {allSelected ? t('clear_selection') : t('select_all')}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {loadingChannels ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : channels.length === 0 ? (
          <View
            style={[
              styles.warnCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.warnText, { color: colors.textMuted }]}>
              {t('no_channels_compose')}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/channels')}
              style={[styles.warnBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.warnBtnText}>{t('go_to_channels')}</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.channelRow}
          >
            {channels.map((ch) => {
              const selected = selectedIds.includes(ch.id);
              return (
                <Pressable
                  key={ch.id}
                  onPress={() => toggleChannel(ch.id)}
                  style={[
                    styles.channelChip,
                    {
                      backgroundColor: selected
                        ? colors.badgeBg
                        : colors.surface,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <PlatformBadge identifier={ch.identifier} size={22} />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.channelChipText,
                      {
                        color: selected ? colors.badgeText : colors.text,
                      },
                    ]}
                  >
                    {ch.name}
                  </Text>
                  {selected ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color={colors.accent}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {hasYouTube ? (
          <View style={{ marginTop: 14 }}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
              {t('youtube_title_label')}
            </Text>
            <TextInput
              value={youtubeTitle}
              onChangeText={setYoutubeTitle}
              placeholder={t('youtube_title_placeholder')}
              placeholderTextColor={colors.textMuted}
              maxLength={100}
              style={[
                styles.singleInput,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
          </View>
        ) : null}

        <View style={styles.captionHeader}>
          <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
            {t('caption_label')}
          </Text>
          <Text style={[styles.charCount, { color: colors.textMuted }]}>
            {caption.length} {t('characters_count')}
          </Text>
        </View>
        <TextInput
          value={caption}
          onChangeText={setCaption}
          placeholder={t('caption_placeholder')}
          placeholderTextColor={colors.textMuted}
          multiline
          textAlignVertical="top"
          style={[
            styles.textArea,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />

        <Text
          style={[styles.sectionLabel, { color: colors.textMuted, marginTop: 14 }]}
        >
          {t('media_label')}
        </Text>
        <View style={styles.mediaActions}>
          <Pressable
            disabled={uploading}
            onPress={handlePickMedia}
            style={[
              styles.mediaBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="images-outline" size={18} color={colors.accent} />
            <Text style={[styles.mediaBtnText, { color: colors.text }]}>
              {uploading ? t('uploading_media') : t('pick_media')}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleOpenLibrary}
            style={[
              styles.mediaBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="folder-open-outline" size={18} color={colors.accent} />
            <Text style={[styles.mediaBtnText, { color: colors.text }]}>
              {t('open_library')}
            </Text>
          </Pressable>
        </View>

        {attachedMedia.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.attachedRow}
          >
            {attachedMedia.map((item, idx) => (
              <View key={`${item.id || item.path}-${idx}`} style={styles.attachedItem}>
                <Image
                  source={{ uri: resolveMediaUrl(item.path, apiUrl) }}
                  style={styles.attachedThumb}
                />
                <Pressable
                  onPress={() =>
                    setAttachedMedia((prev) => prev.filter((_, i) => i !== idx))
                  }
                  style={[styles.removeMediaBtn, { backgroundColor: colors.danger }]}
                >
                  <Ionicons name="close" size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        ) : null}

        <View
          style={[
            styles.modeGroup,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {(['schedule', 'now', 'draft'] as PublishMode[]).map((item) => {
            const active = mode === item;
            const label =
              item === 'schedule'
                ? t('mode_schedule')
                : item === 'now'
                ? t('mode_now')
                : t('mode_draft');
            return (
              <Pressable
                key={item}
                onPress={() => setMode(item)}
                style={[
                  styles.modeOption,
                  active && { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.modeOptionText,
                    { color: active ? '#FFFFFF' : colors.textMuted },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {mode === 'schedule' ? (
          <View style={{ marginTop: 14 }}>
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
                  {formatDayDate(scheduleDate, language)}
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
                  {dayjs(scheduleDate).format('HH:mm')}
                </Text>
              </Pressable>
            </View>
            {pickerMode ? (
              <DateTimePicker
                value={scheduleDate}
                mode={pickerMode}
                is24Hour
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleDateChange}
              />
            ) : null}
          </View>
        ) : null}

        <Pressable
          disabled={submitting || uploading}
          onPress={handleSubmit}
          style={({ pressed }) => [
            styles.submitBtn,
            {
              backgroundColor: colors.primary,
              opacity:
                submitting || uploading || pressed
                  ? 0.85
                  : !canSubmit
                  ? 0.55
                  : 1,
            },
          ]}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>{submitLabel}</Text>
          )}
        </Pressable>
      </ScrollView>

      <Modal
        visible={libraryOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setLibraryOpen(false)}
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
                {t('library_title')}
              </Text>
              <Pressable onPress={() => setLibraryOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            {loadingLibrary ? (
              <ActivityIndicator
                size="small"
                color={colors.accent}
                style={{ marginVertical: 28 }}
              />
            ) : libraryItems.length === 0 ? (
              <Text
                style={{
                  color: colors.textMuted,
                  textAlign: 'center',
                  paddingVertical: 28,
                }}
              >
                {t('library_empty')}
              </Text>
            ) : (
              <ScrollView contentContainerStyle={styles.libraryGrid}>
                {libraryItems.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => handleAttachFromLibrary(item)}
                    style={styles.libraryTile}
                  >
                    <Image
                      source={{
                        uri: resolveMediaUrl(item.thumbnail || item.path, apiUrl),
                      }}
                      style={styles.libraryThumb}
                    />
                  </Pressable>
                ))}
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
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 19, fontWeight: '700' },
  scroll: { padding: 16, paddingBottom: 36 },
  sectionLabel: { fontSize: 12.5, fontWeight: '600', marginBottom: 8 },
  channelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  channelTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  countPillText: { fontSize: 11, fontWeight: '700' },
  selectAllText: { fontSize: 12.5, fontWeight: '700' },
  channelRow: { gap: 8, paddingBottom: 4 },
  channelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: 190,
  },
  channelChipText: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  warnCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    alignItems: 'flex-start',
  },
  warnText: { fontSize: 13.5 },
  warnBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  warnBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  singleInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14.5,
  },
  captionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  charCount: { fontSize: 12 },
  textArea: {
    minHeight: 136,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    fontSize: 15,
    lineHeight: 22,
  },
  mediaActions: { flexDirection: 'row', gap: 10 },
  mediaBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mediaBtnText: { fontSize: 13.5, fontWeight: '600' },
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
  modeGroup: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
    marginTop: 18,
  },
  modeOption: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeOptionText: { fontSize: 13, fontWeight: '700' },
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
  libraryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 16,
  },
  libraryTile: { width: '31.5%', aspectRatio: 1 },
  libraryThumb: { width: '100%', height: '100%', borderRadius: 10 },
});
