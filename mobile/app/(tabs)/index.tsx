import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import * as SecureStore from 'expo-secure-store';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { formatFullDate, formatMonthYear, formatPostDate } from '@/i18n/date';
import { useAuth } from '@/context/AuthContext';
import { postlaApi, resolveMediaUrl } from '@/api/client';
import { CalendarPost } from '@/api/types';
import { getPlatformMeta, PlatformBadge } from '@/components/PlatformBadge';
import { SpecialDayBanner } from '@/components/SpecialDayBanner';
import {
  getUpcomingSpecialDay,
  SpecialDay,
  useSpecialDayName,
  useSpecialDays,
} from '@/hooks/useSpecialDays';

type ViewMode = 'month' | 'list';

const SPECIAL_DAYS_DISMISSED_KEY = 'postla_special_days_dismissed';

const specialDayDismissId = (day: SpecialDay) => `${day.key}:${day.date}`;

function stripHtml(raw: string): string {
  return (raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function CalendarScreen() {
  const { colors } = useTheme();
  const { language, t } = useI18n();
  const { apiUrl, activeOrgId } = useAuth();
  const router = useRouter();
  const specialDays = useSpecialDays(activeOrgId);
  const specialDayName = useSpecialDayName();
  const [dismissedSpecialDays, setDismissedSpecialDays] = useState<string[]>([]);

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [currentMonth, setCurrentMonth] = useState(() => dayjs().startOf('month'));
  const [selectedDay, setSelectedDay] = useState(() => dayjs().format('YYYY-MM-DD'));
  const [posts, setPosts] = useState<CalendarPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePost, setActivePost] = useState<CalendarPost | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const [unreadCount, setUnreadCount] = useState(0);

  const loadPosts = useCallback(
    // silent: a background reload that shows no spinner
    async (isRefresh = false, silent = false) => {
      if (isRefresh && !silent) {
        setRefreshing(true);
      } else if (!silent) {
        setLoading(true);
      }
      setError(null);
      try {
        const startDate = currentMonth.startOf('month').format('YYYY-MM-DD');
        const endDate = currentMonth.endOf('month').format('YYYY-MM-DD');
        const data = await postlaApi.getPosts(startDate, endDate);
        setPosts(data);
      } catch (err: any) {
        setError(err?.message || t('error_generic'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [currentMonth, t]
  );

  useEffect(() => {
    loadPosts(false);
  }, [loadPosts]);

  const reloadSpecialDays = specialDays.reload;
  // the hook loads on mount, so only later focuses reload
  const focusedOnceRef = useRef(false);
  // a post edited on its own screen shows when the calendar is back in focus
  const loadPostsRef = useRef(loadPosts);
  loadPostsRef.current = loadPosts;

  useFocusEffect(
    useCallback(() => {
      postlaApi
        .getNotificationCount()
        .then((res) => setUnreadCount(res?.total || 0))
        .catch(() => {});
      // the special day settings can change on their own screen
      if (focusedOnceRef.current) {
        reloadSpecialDays();
        loadPostsRef.current(false, true);
      }
      focusedOnceRef.current = true;
    }, [reloadSpecialDays])
  );

  useEffect(() => {
    SecureStore.getItemAsync(SPECIAL_DAYS_DISMISSED_KEY)
      .then((saved) => setDismissedSpecialDays((saved || '').split(',').filter(Boolean)))
      .catch(() => {});
  }, []);

  const todayKey = dayjs().format('YYYY-MM-DD');

  const upcomingSpecialDay = useMemo(
    () =>
      getUpcomingSpecialDay(
        specialDays.days.filter(
          (day) => !dismissedSpecialDays.includes(specialDayDismissId(day))
        ),
        todayKey
      ),
    [specialDays.days, dismissedSpecialDays, todayKey]
  );

  const dismissSpecialDay = useCallback(
    (day: SpecialDay) => {
      // past days can never show again, so they leave the stored list
      const next = [
        ...dismissedSpecialDays.filter((id) => id.slice(-10) >= todayKey),
        specialDayDismissId(day),
      ];
      setDismissedSpecialDays(next);
      SecureStore.setItemAsync(SPECIAL_DAYS_DISMISSED_KEY, next.join(',')).catch(
        () => {}
      );
    },
    [dismissedSpecialDays, todayKey]
  );

  const prepareSpecialDayPost = useCallback(
    (date: string) => {
      router.push({ pathname: '/(tabs)/compose', params: { initialDate: date } });
    },
    [router]
  );

  const selectedSpecialDay = specialDays.byDate.get(selectedDay);

  const postsByDay = useMemo(() => {
    const map: Record<string, CalendarPost[]> = {};
    for (const post of posts) {
      const key = dayjs(post.publishDate).format('YYYY-MM-DD');
      if (!map[key]) {
        map[key] = [];
      }
      map[key].push(post);
    }
    return map;
  }, [posts]);

  const monthCells = useMemo(() => {
    const start = currentMonth.startOf('month');
    const daysInMonth = currentMonth.daysInMonth();
    const startOffset = (start.day() + 6) % 7;
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateObj = currentMonth.date(d);
      cells.push({ dateKey: dateObj.format('YYYY-MM-DD'), dayNum: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateKey: null, dayNum: null });
    }
    return cells;
  }, [currentMonth]);

  const displayedPosts = useMemo(() => {
    if (viewMode === 'list') {
      return [...posts].sort(
        (a, b) => dayjs(a.publishDate).valueOf() - dayjs(b.publishDate).valueOf()
      );
    }
    return [...(postsByDay[selectedDay] || [])].sort(
      (a, b) => dayjs(a.publishDate).valueOf() - dayjs(b.publishDate).valueOf()
    );
  }, [viewMode, posts, postsByDay, selectedDay]);

  const weekDays =
    language === 'tr'
      ? ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const monthLabel = formatMonthYear(currentMonth, language);

  const statusMeta = (state: string) => {
    switch (state) {
      case 'PUBLISHED':
        return { label: t('status_PUBLISHED'), color: colors.success };
      case 'ERROR':
        return { label: t('status_ERROR'), color: colors.danger };
      case 'DRAFT':
        return { label: t('status_DRAFT'), color: colors.textMuted };
      default:
        return { label: t('status_QUEUE'), color: colors.accent };
    }
  };

  const handleReschedule = async (post: CalendarPost, hoursToAdd: number) => {
    setActionLoading(true);
    try {
      const nextDate = dayjs(post.publishDate).add(hoursToAdd, 'hour').toISOString();
      await postlaApi.reschedulePost(post.id, nextDate);
      setActivePost(null);
      Alert.alert(t('app_name'), t('post_rescheduled'));
      await loadPosts(true);
    } catch (err: any) {
      Alert.alert(t('app_name'), err?.message || t('error_generic'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = (post: CalendarPost) => {
    Alert.alert(t('delete_post_title'), t('delete_post_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          setActionLoading(true);
          try {
            await postlaApi.deletePost(post.group || post.id);
            setActivePost(null);
            await loadPosts(true);
          } catch (err: any) {
            Alert.alert(t('app_name'), err?.message || t('error_generic'));
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  const renderChannelAvatar = (
    integration: CalendarPost['integration'],
    size = 36
  ) => {
    const pic = integration?.picture;
    const validPic =
      Boolean(pic) &&
      !pic!.startsWith('/no-picture') &&
      !failedAvatars[integration.id];
    const badgeSize = Math.max(15, Math.round(size * 0.44));

    return (
      <View style={[styles.avatarWrap, { width: size, height: size }]}>
        {validPic ? (
          <Image
            source={{ uri: resolveMediaUrl(pic, apiUrl) }}
            style={{ width: size, height: size, borderRadius: size * 0.34 }}
            onError={() =>
              setFailedAvatars((prev) => ({ ...prev, [integration.id]: true }))
            }
          />
        ) : (
          <PlatformBadge identifier={integration?.providerIdentifier} size={size} />
        )}
        <View style={styles.miniBadge}>
          <PlatformBadge
            identifier={integration?.providerIdentifier}
            size={badgeSize}
          />
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('calendar_title')}
        </Text>
        <View style={styles.headerRight}>
          <View
            style={[
              styles.modeSwitch,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <Pressable
              onPress={() => setViewMode('month')}
              style={[
                styles.modeBtn,
                viewMode === 'month' && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  { color: viewMode === 'month' ? '#FFFFFF' : colors.textMuted },
                ]}
              >
                {t('view_month')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setViewMode('list')}
              style={[
                styles.modeBtn,
                viewMode === 'list' && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  { color: viewMode === 'list' ? '#FFFFFF' : colors.textMuted },
                ]}
              >
                {t('view_list')}
              </Text>
            </Pressable>
          </View>
          <Pressable
            onPress={() => router.push('/analytics')}
            style={[
              styles.bellBtn,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <Ionicons
              name="stats-chart-outline"
              size={18}
              color={colors.text}
            />
          </Pressable>
          <Pressable
            onPress={() => router.push('/notifications')}
            style={[
              styles.bellBtn,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <Ionicons
              name="notifications-outline"
              size={18}
              color={colors.text}
            />
            {unreadCount > 0 ? (
              <View style={[styles.bellBadge, { backgroundColor: colors.danger }]}>
                <Text style={styles.bellBadgeText}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadPosts(true)}
            tintColor={colors.accent}
          />
        }
      >
        {upcomingSpecialDay ? (
          <SpecialDayBanner
            upcoming={upcomingSpecialDay}
            name={specialDayName(upcomingSpecialDay.day)}
            onPrepare={() => prepareSpecialDayPost(upcomingSpecialDay.day.date)}
            onDismiss={() => dismissSpecialDay(upcomingSpecialDay.day)}
          />
        ) : null}

        <View style={styles.monthBar}>
          <Pressable
            onPress={() => setCurrentMonth((m) => m.subtract(1, 'month'))}
            style={[
              styles.navIconBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="chevron-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={[styles.monthTitle, { color: colors.text }]}>{monthLabel}</Text>
          <View style={styles.monthRight}>
            <Pressable
              onPress={() => {
                const now = dayjs();
                setCurrentMonth(now.startOf('month'));
                setSelectedDay(now.format('YYYY-MM-DD'));
              }}
              style={[
                styles.todayBtn,
                { backgroundColor: colors.badgeBg, borderColor: colors.primary },
              ]}
            >
              <Text style={[styles.todayText, { color: colors.badgeText }]}>
                {t('today')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setCurrentMonth((m) => m.add(1, 'month'))}
              style={[
                styles.navIconBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="chevron-forward" size={18} color={colors.text} />
            </Pressable>
          </View>
        </View>

        {viewMode === 'month' && (
          <View
            style={[
              styles.calendarCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.weekRow}>
              {weekDays.map((wd) => (
                <Text
                  key={wd}
                  style={[styles.weekDayText, { color: colors.textMuted }]}
                >
                  {wd}
                </Text>
              ))}
            </View>
            <View style={styles.grid}>
              {monthCells.map((cell, idx) => {
                if (!cell.dateKey) {
                  return <View key={`empty-${idx}`} style={styles.dayCell} />;
                }
                const dayPosts = postsByDay[cell.dateKey] || [];
                const isSelected = cell.dateKey === selectedDay;
                const isToday = cell.dateKey === todayKey;
                const isSpecialDay = specialDays.byDate.has(cell.dateKey);
                const extraCount = dayPosts.length > 3 ? dayPosts.length - 2 : 0;
                const visibleDots = extraCount > 0 ? dayPosts.slice(0, 2) : dayPosts;

                return (
                  <Pressable
                    key={cell.dateKey}
                    onPress={() => setSelectedDay(cell.dateKey!)}
                    style={[
                      styles.dayCell,
                      isSelected && {
                        backgroundColor: colors.primary,
                      },
                      !isSelected &&
                        isToday && {
                          borderColor: colors.accent,
                          borderWidth: 1.5,
                        },
                    ]}
                  >
                    {isSpecialDay ? (
                      <View
                        style={[
                          styles.specialDayMark,
                          {
                            backgroundColor: isSelected ? '#FFFFFF' : colors.warning,
                          },
                        ]}
                      />
                    ) : null}
                    <Text
                      style={[
                        styles.dayNum,
                        {
                          color: isSelected
                            ? '#FFFFFF'
                            : isToday
                            ? colors.accent
                            : colors.text,
                        },
                      ]}
                    >
                      {cell.dayNum}
                    </Text>
                    <View style={styles.dotsRow}>
                      {visibleDots.map((p) => (
                        <View
                          key={p.id}
                          style={[
                            styles.dot,
                            {
                              backgroundColor: isSelected
                                ? '#FFFFFF'
                                : getPlatformMeta(p.integration?.providerIdentifier)
                                    .color,
                            },
                          ]}
                        />
                      ))}
                      {extraCount > 0 ? (
                        <Text
                          style={[
                            styles.extraDotText,
                            { color: isSelected ? '#FFFFFF' : colors.textMuted },
                          ]}
                        >
                          +{extraCount}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {viewMode === 'month' && selectedSpecialDay ? (
          <View
            style={[
              styles.specialDayRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="sparkles-outline" size={16} color={colors.warning} />
            <Text
              numberOfLines={2}
              style={[styles.specialDayRowText, { color: colors.text }]}
            >
              {specialDayName(selectedSpecialDay)}
            </Text>
            {selectedDay >= todayKey ? (
              <Pressable
                onPress={() => prepareSpecialDayPost(selectedDay)}
                hitSlop={6}
              >
                <Text style={[styles.specialDayRowAction, { color: colors.accent }]}>
                  {t('special_day_prepare_post')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {error ? (
          <View
            style={[
              styles.infoCard,
              { backgroundColor: colors.surface, borderColor: colors.danger },
            ]}
          >
            <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
          </View>
        ) : null}

        {loading && !refreshing ? (
          <ActivityIndicator
            size="small"
            color={colors.accent}
            style={{ marginVertical: 24 }}
          />
        ) : displayedPosts.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="calendar-clear-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              {viewMode === 'month' ? t('no_posts_day') : t('no_posts_month')}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/compose')}
              style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.emptyBtnText}>{t('create_first_post')}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.listWrap}>
            {displayedPosts.map((post) => {
              const st = statusMeta(post.state);
              const mediaCount = post.attachments?.length || 0;
              const firstMedia = post.attachments?.[0]?.path;
              const thumbUri = firstMedia
                ? resolveMediaUrl(firstMedia, apiUrl)
                : null;
              const cleanText = stripHtml(post.content);

              return (
                <Pressable
                  key={post.id}
                  onPress={() => setActivePost(post)}
                  style={[
                    styles.postCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.postTop}>
                    <View style={styles.postChannel}>
                      {renderChannelAvatar(post.integration, 36)}
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={[styles.channelName, { color: colors.text }]}
                        >
                          {post.integration?.name || 'Channel'}
                        </Text>
                        <Text style={[styles.postTime, { color: colors.textMuted }]}>
                          {formatPostDate(post.publishDate, language)}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.rightBadges}>
                      {mediaCount > 0 ? (
                        <View
                          style={[
                            styles.mediaPill,
                            {
                              backgroundColor: colors.surfaceAlt,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <Ionicons
                            name="image-outline"
                            size={12}
                            color={colors.textMuted}
                          />
                          <Text
                            style={[styles.mediaPillText, { color: colors.textMuted }]}
                          >
                            {mediaCount}
                          </Text>
                        </View>
                      ) : null}
                      <View
                        style={[
                          styles.statusPill,
                          { backgroundColor: `${st.color}22` },
                        ]}
                      >
                        <Text style={[styles.statusText, { color: st.color }]}>
                          {st.label}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.postBodyRow}>
                    <Text
                      numberOfLines={3}
                      style={[styles.postContent, { color: colors.text }]}
                    >
                      {cleanText || '—'}
                    </Text>
                    {thumbUri ? (
                      <Image source={{ uri: thumbUri }} style={styles.thumb} />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={Boolean(activePost)}
        transparent
        animationType="slide"
        onRequestClose={() => setActivePost(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {activePost ? (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.postChannel}>
                    {renderChannelAvatar(activePost.integration, 36)}
                    <View>
                      <Text style={[styles.channelName, { color: colors.text }]}>
                        {activePost.integration?.name}
                      </Text>
                      <Text style={[styles.postTime, { color: colors.textMuted }]}>
                        {formatFullDate(activePost.publishDate, language)}
                      </Text>
                    </View>
                  </View>
                  <Pressable onPress={() => setActivePost(null)} hitSlop={10}>
                    <Ionicons name="close" size={22} color={colors.textMuted} />
                  </Pressable>
                </View>

                <ScrollView style={styles.modalScroll}>
                  <Text style={[styles.modalBodyText, { color: colors.text }]}>
                    {stripHtml(activePost.content) || '—'}
                  </Text>
                </ScrollView>

                <View style={styles.modalActions}>
                  {(activePost.state === 'QUEUE' || activePost.state === 'DRAFT') &&
                  activePost.group ? (
                    <Pressable
                      disabled={actionLoading}
                      onPress={() => {
                        const editGroup = activePost.group;
                        setActivePost(null);
                        router.push({
                          pathname: '/edit-post',
                          params: { group: editGroup },
                        });
                      }}
                      style={[
                        styles.sheetBtn,
                        {
                          backgroundColor: colors.surfaceAlt,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Ionicons name="create-outline" size={16} color={colors.text} />
                      <Text style={[styles.sheetBtnText, { color: colors.text }]}>
                        {t('edit_post')}
                      </Text>
                    </Pressable>
                  ) : null}
                  {activePost.state === 'QUEUE' ? (
                    <>
                      <Pressable
                        disabled={actionLoading}
                        onPress={() => handleReschedule(activePost, 1)}
                        style={[
                          styles.sheetBtn,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Ionicons
                          name="time-outline"
                          size={16}
                          color={colors.text}
                        />
                        <Text style={[styles.sheetBtnText, { color: colors.text }]}>
                          {t('reschedule_1h')}
                        </Text>
                      </Pressable>
                      <Pressable
                        disabled={actionLoading}
                        onPress={() => handleReschedule(activePost, 24)}
                        style={[
                          styles.sheetBtn,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Ionicons
                          name="calendar-outline"
                          size={16}
                          color={colors.text}
                        />
                        <Text style={[styles.sheetBtnText, { color: colors.text }]}>
                          {t('move_tomorrow')}
                        </Text>
                      </Pressable>
                    </>
                  ) : null}

                  <Pressable
                    disabled={actionLoading}
                    onPress={() => handleDelete(activePost)}
                    style={[
                      styles.sheetBtn,
                      {
                        backgroundColor: `${colors.danger}1A`,
                        borderColor: colors.danger,
                      },
                    ]}
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                    <Text style={[styles.sheetBtnText, { color: colors.danger }]}>
                      {t('delete')}
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 19, fontWeight: '700' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bellBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 99,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
  },
  modeSwitch: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  modeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 7,
  },
  modeBtnText: { fontSize: 12.5, fontWeight: '600' },
  scroll: { padding: 16, paddingBottom: 32 },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: { fontSize: 16, fontWeight: '700' },
  todayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  todayText: { fontSize: 12, fontWeight: '700' },
  calendarCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    marginBottom: 16,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekDayText: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  dayNum: { fontSize: 13, fontWeight: '600' },
  specialDayMark: {
    position: 'absolute',
    top: 5,
    right: 7,
    width: 5,
    height: 5,
    borderRadius: 99,
  },
  specialDayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  specialDayRowText: { flex: 1, fontSize: 13.5, fontWeight: '600' },
  specialDayRowAction: { fontSize: 13, fontWeight: '700' },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 3,
    minHeight: 10,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 99,
  },
  extraDotText: {
    fontSize: 9,
    fontWeight: '700',
    marginLeft: 1,
  },
  infoCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: { fontSize: 13.5, textAlign: 'center' },
  emptyBtn: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  listWrap: { gap: 10 },
  postCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  postTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  postChannel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarWrap: {
    position: 'relative',
  },
  miniBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
  },
  channelName: { fontSize: 14, fontWeight: '600' },
  postTime: { fontSize: 12, marginTop: 1 },
  rightBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mediaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
  },
  mediaPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  postBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  postContent: { flex: 1, fontSize: 13.5, lineHeight: 19 },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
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
  modalScroll: { maxHeight: 220, marginBottom: 16 },
  modalBodyText: { fontSize: 14.5, lineHeight: 22 },
  modalActions: { gap: 10 },
  sheetBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sheetBtnText: { fontSize: 14, fontWeight: '600' },
});
