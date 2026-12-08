import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';
import { postlaApi, resolveMediaUrl } from '@/api/client';
import {
  AnalyticsMetric,
  AnalyticsBreakdownItem,
  ChannelPostAnalytics,
  IntegrationChannel,
} from '@/api/types';
import { getPlatformMeta, PlatformBadge } from '@/components/PlatformBadge';
import {
  AnalyticsTrendChart,
  computeMetricDelta,
  computeMetricTotal,
  formatMetricValue,
  isSeriesMetric,
} from '@/components/AnalyticsTrendChart';
import { localizeAnalyticsLabel } from '@/i18n/analyticsLabels';
import { formatPostDate } from '@/i18n/date';

function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function AnalyticsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ channelId?: string }>();
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const { apiUrl } = useAuth();

  const [channels, setChannels] = useState<IntegrationChannel[]>([]);
  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [metrics, setMetrics] = useState<AnalyticsMetric[]>([]);
  const [posts, setPosts] = useState<ChannelPostAnalytics[]>([]);
  const [selectedMetricLabel, setSelectedMetricLabel] = useState<string>('');

  const [loadingChannels, setLoadingChannels] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const [failedPostImages, setFailedPostImages] = useState<Record<string, boolean>>({});

  const requestSeqRef = useRef(0);

  const analyticsChannels = useMemo(
    () =>
      channels.filter(
        (ch) => !ch.disabled && (ch.analyticsDays?.length || 0) > 0
      ),
    [channels]
  );

  const selectedChannel = useMemo(
    () =>
      analyticsChannels.find((ch) => ch.id === selectedChannelId) ||
      analyticsChannels[0] ||
      null,
    [analyticsChannels, selectedChannelId]
  );

  const availableDays = useMemo(() => {
    const raw = selectedChannel?.analyticsDays || [];
    return [...raw].sort((a, b) => a - b);
  }, [selectedChannel]);

  const loadChannels = useCallback(async () => {
    setLoadingChannels(true);
    try {
      const list = await postlaApi.getIntegrations();
      setChannels(list);

      const eligible = list.filter(
        (ch) => !ch.disabled && (ch.analyticsDays?.length || 0) > 0
      );
      if (eligible.length > 0) {
        const paramId =
          typeof params.channelId === 'string' ? params.channelId : '';
        const preferred =
          eligible.find((ch) => ch.id === paramId) || eligible[0];
        setSelectedChannelId((prev) =>
          prev && eligible.some((c) => c.id === prev) ? prev : preferred.id
        );
      }
    } catch {
      // Keep empty list cleanly on transient failure
    } finally {
      setLoadingChannels(false);
    }
  }, [params.channelId]);

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  useEffect(() => {
    if (!availableDays.length) return;
    if (!availableDays.includes(selectedDays)) {
      setSelectedDays(availableDays.includes(30) ? 30 : availableDays[0]);
    }
  }, [availableDays, selectedDays]);

  const loadAnalytics = useCallback(
    async (channelId: string, days: number, isRefresh = false) => {
      if (!channelId || !days) return;
      const seq = ++requestSeqRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoadingData(true);
      }

      try {
        const [metricsRes, postsRes] = await Promise.allSettled([
          postlaApi.getChannelAnalytics(channelId, days),
          postlaApi.getChannelPostsAnalytics(channelId, days),
        ]);

        if (seq !== requestSeqRef.current) return;

        const nextMetrics =
          metricsRes.status === 'fulfilled' && Array.isArray(metricsRes.value)
            ? metricsRes.value
            : [];
        const nextPosts =
          postsRes.status === 'fulfilled' && Array.isArray(postsRes.value)
            ? postsRes.value
            : [];

        setMetrics(nextMetrics);
        setPosts(nextPosts);

        const firstSeries = nextMetrics.find(isSeriesMetric);
        setSelectedMetricLabel((prev) =>
          firstSeries
            ? nextMetrics.some((m) => m.label === prev && isSeriesMetric(m))
              ? prev
              : firstSeries.label
            : ''
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setLoadingData(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (selectedChannel && availableDays.includes(selectedDays)) {
      loadAnalytics(selectedChannel.id, selectedDays, false);
    }
  }, [selectedChannel, selectedDays, availableDays, loadAnalytics]);

  const seriesMetrics = useMemo(() => metrics.filter(isSeriesMetric), [metrics]);
  const singleMetrics = useMemo(
    () => metrics.filter((m) => !m.breakdown?.length && !isSeriesMetric(m)),
    [metrics]
  );

  const orderedKpis = useMemo(
    () => [...seriesMetrics, ...singleMetrics],
    [seriesMetrics, singleMetrics]
  );
  const topKpis = useMemo(() => orderedKpis.slice(0, 4), [orderedKpis]);
  const topKpiRows = useMemo(() => {
    const rows: AnalyticsMetric[][] = [];
    for (let i = 0; i < topKpis.length; i += 2) {
      rows.push(topKpis.slice(i, i + 2));
    }
    return rows;
  }, [topKpis]);
  const extraKpis = useMemo(() => orderedKpis.slice(4), [orderedKpis]);

  const breakdownPanels = useMemo(() => {
    const panels: Array<{
      key: string;
      title: string;
      items: AnalyticsBreakdownItem[];
    }> = [];

    for (const metric of metrics) {
      if (metric.breakdowns?.length) {
        for (const group of metric.breakdowns) {
          const validValues = (group.values || []).filter(
            (v) => Number(v.total) > 0
          );
          if (!validValues.length) continue;
          const sum = validValues.reduce(
            (acc, v) => acc + (Number(v.total) || 0),
            0
          );
          panels.push({
            key: `${metric.label}-${group.label}`,
            title: `${localizeAnalyticsLabel(metric.label, language)} · ${localizeAnalyticsLabel(group.label, language)}`,
            items: validValues.map((v) => {
              const val = Number(v.total) || 0;
              return {
                label: v.label,
                value: val,
                percentage: sum > 0 ? (val / sum) * 100 : 0,
              };
            }),
          });
        }
      }

      if (metric.breakdown?.length) {
        const validItems = metric.breakdown.filter((i) => Number(i.value) > 0);
        if (validItems.length) {
          panels.push({
            key: metric.label,
            title: localizeAnalyticsLabel(metric.label, language),
            items: validItems,
          });
        }
      }
    }

    return panels;
  }, [metrics, language]);

  const activeTrendMetric = useMemo(() => {
    if (!seriesMetrics.length) return null;
    return (
      seriesMetrics.find((m) => m.label === selectedMetricLabel) ||
      seriesMetrics[0]
    );
  }, [seriesMetrics, selectedMetricLabel]);

  const sortedPosts = useMemo(() => {
    if (!posts.length) return [];
    return [...posts].sort((a, b) => {
      const aVal = Number(a.analytics?.[0]?.total) || 0;
      const bVal = Number(b.analytics?.[0]?.total) || 0;
      return bVal - aVal;
    });
  }, [posts]);

  const getDaysLabel = (days: number) => {
    if (days === 7) return t('analytics_days_7');
    if (days === 30) return t('analytics_days_30');
    if (days === 90) return t('analytics_days_90');
    return language === 'tr' ? `${days} Gün` : `${days} Days`;
  };

  const handleReconnectChannel = async () => {
    if (!selectedChannel || reconnecting) return;
    setReconnecting(true);
    try {
      const res = await postlaApi.getProviderConnectUrl(
        selectedChannel.identifier,
        selectedChannel.internalId
      );
      if (res?.url) {
        await WebBrowser.openBrowserAsync(res.url);
        await loadAnalytics(selectedChannel.id, selectedDays, true);
      }
    } catch (err: any) {
      Alert.alert(t('app_name'), err?.message || t('error_generic'));
    } finally {
      setReconnecting(false);
    }
  };

  const renderChannelChip = (ch: IntegrationChannel) => {
    const isActive = ch.id === selectedChannel?.id;
    const showAvatar =
      Boolean(ch.picture) &&
      !ch.picture!.startsWith('/no-picture') &&
      !failedAvatars[ch.id];

    return (
      <Pressable
        key={ch.id}
        onPress={() => {
          setSelectedChannelId(ch.id);
        }}
        style={[
          styles.channelChip,
          {
            backgroundColor: isActive ? `${colors.primary}20` : colors.surface,
            borderColor: isActive ? colors.primary : colors.border,
          },
        ]}
      >
        <View style={styles.chipAvatarWrap}>
          {showAvatar ? (
            <Image
              source={{ uri: ch.picture }}
              style={styles.chipAvatar}
              onError={() =>
                setFailedAvatars((prev) => ({ ...prev, [ch.id]: true }))
              }
            />
          ) : (
            <PlatformBadge identifier={ch.identifier} size={24} />
          )}
          <View style={styles.chipMiniBadge}>
            <PlatformBadge identifier={ch.identifier} size={15} />
          </View>
        </View>
        <View style={styles.chipTextWrap}>
          <Text
            numberOfLines={1}
            style={[
              styles.chipName,
              { color: isActive ? colors.text : colors.textMuted },
            ]}
          >
            {ch.name}
          </Text>
          <Text numberOfLines={1} style={[styles.chipPlatform, { color: colors.textMuted }]}>
            {getPlatformMeta(ch.identifier).label}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.surfaceAlt }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('analytics_title')}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {loadingChannels ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
      ) : analyticsChannels.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="analytics-outline" size={38} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {t('analytics_no_channels_title')}
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
              {t('analytics_no_channels_desc')}
            </Text>
          </View>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                if (selectedChannel) {
                  loadAnalytics(selectedChannel.id, selectedDays, true);
                }
              }}
              tintColor={colors.accent}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Channel Selector */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.channelStrip}
          >
            {analyticsChannels.map(renderChannelChip)}
          </ScrollView>

          {/* Date Range Pills */}
          {availableDays.length > 0 ? (
            <View style={styles.daysRow}>
              {availableDays.map((d) => {
                const active = d === selectedDays;
                return (
                  <Pressable
                    key={d}
                    onPress={() => setSelectedDays(d)}
                    style={[
                      styles.dayPill,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayPillText,
                        { color: active ? '#FFFFFF' : colors.textMuted },
                      ]}
                    >
                      {getDaysLabel(d)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {loadingData && !refreshing ? (
            <View style={styles.loadingBlock}>
              <ActivityIndicator size="small" color={colors.accent} />
            </View>
          ) : metrics.length === 0 && sortedPosts.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="bar-chart-outline" size={34} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {t('analytics_empty_title')}
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
                {t('analytics_empty_desc')}
              </Text>
              <Pressable
                onPress={handleReconnectChannel}
                disabled={reconnecting}
                style={[styles.reconnectBtn, { backgroundColor: colors.primary }]}
              >
                {reconnecting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.reconnectBtnText}>
                    {t('analytics_reconnect')}
                  </Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.sections}>
              {/* 2-Column KPI Grid */}
              {topKpiRows.length > 0 ? (
                <View style={styles.kpiGrid}>
                  {topKpiRows.map((row, rowIdx) => (
                    <View key={`row-${rowIdx}`} style={styles.kpiRow}>
                      {row.map((metric) => {
                        const isSeries = isSeriesMetric(metric);
                        const isSelected =
                          isSeries && activeTrendMetric?.label === metric.label;
                        const total = computeMetricTotal(metric);
                        const delta = computeMetricDelta(metric);
                        const dailyAvg =
                          metric.data?.length &&
                          !metric.average &&
                          metric.aggregation !== 'latest' &&
                          metric.aggregation !== 'average'
                            ? total / metric.data.length
                            : null;

                        return (
                          <Pressable
                            key={metric.label}
                            disabled={!isSeries}
                            onPress={() => {
                              if (isSeries) {
                                setSelectedMetricLabel(metric.label);
                              }
                            }}
                            style={[
                              styles.kpiCard,
                              {
                                backgroundColor: isSelected
                                  ? `${colors.primary}18`
                                  : colors.surface,
                                borderColor: isSelected
                                  ? colors.primary
                                  : colors.border,
                              },
                            ]}
                          >
                            <View style={styles.kpiTopRow}>
                              <Text
                                numberOfLines={2}
                                style={[styles.kpiLabel, { color: colors.textMuted }]}
                              >
                                {localizeAnalyticsLabel(metric.label, language)}
                              </Text>
                              {isSeries ? (
                                <Ionicons
                                  name="pulse-outline"
                                  size={13}
                                  color={isSelected ? colors.accent : colors.textMuted}
                                  style={styles.kpiIcon}
                                />
                              ) : null}
                            </View>

                            <Text
                              numberOfLines={1}
                              style={[styles.kpiValue, { color: colors.text }]}
                            >
                              {formatMetricValue(total, metric, true)}
                            </Text>

                            <View style={styles.kpiFooterSlot}>
                              {delta !== null ? (
                                <View
                                  style={[
                                    styles.deltaPill,
                                    {
                                      backgroundColor:
                                        delta >= 0
                                          ? `${colors.success}22`
                                          : `${colors.danger}22`,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.deltaText,
                                      {
                                        color: delta >= 0 ? colors.success : colors.danger,
                                      },
                                    ]}
                                  >
                                    {delta >= 0 ? `+${delta}%` : `${delta}%`}
                                  </Text>
                                </View>
                              ) : dailyAvg !== null ? (
                                <Text
                                  numberOfLines={1}
                                  style={[styles.kpiSub, { color: colors.textMuted }]}
                                >
                                  {formatMetricValue(dailyAvg, undefined, true)}{' '}
                                  {t('analytics_daily_avg')}
                                </Text>
                              ) : metric.average || metric.aggregation === 'average' ? (
                                <Text
                                  numberOfLines={1}
                                  style={[styles.kpiSub, { color: colors.textMuted }]}
                                >
                                  {t('analytics_average')}
                                </Text>
                              ) : metric.aggregation === 'latest' ? (
                                <Text
                                  numberOfLines={1}
                                  style={[styles.kpiSub, { color: colors.textMuted }]}
                                >
                                  {t('analytics_latest')}
                                </Text>
                              ) : null}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Interactive Trend Chart */}
              {activeTrendMetric ? (
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                    {t('analytics_trend')}
                  </Text>
                  <AnalyticsTrendChart
                    metric={activeTrendMetric}
                    colors={colors}
                    language={language}
                    tapHint={t('analytics_tap_bar')}
                    dailyAvgLabel={t('analytics_daily_avg')}
                  />
                </View>
              ) : null}

              {/* More Metrics */}
              {extraKpis.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                    {t('analytics_more_metrics')}
                  </Text>
                  <View
                    style={[
                      styles.cardList,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    {extraKpis.map((metric, idx) => {
                      const total = computeMetricTotal(metric);
                      const isSeries = isSeriesMetric(metric);
                      const isSelected =
                        isSeries && activeTrendMetric?.label === metric.label;
                      return (
                        <Pressable
                          key={metric.label}
                          disabled={!isSeries}
                          onPress={() => {
                            if (isSeries) {
                              setSelectedMetricLabel(metric.label);
                            }
                          }}
                          style={[
                            styles.extraRow,
                            isSelected && { backgroundColor: `${colors.primary}14` },
                            idx > 0 && {
                              borderTopWidth: StyleSheet.hairlineWidth,
                              borderTopColor: colors.border,
                            },
                          ]}
                        >
                          <View style={styles.extraLabelWrap}>
                            {isSeries ? (
                              <Ionicons
                                name="pulse-outline"
                                size={13}
                                color={isSelected ? colors.accent : colors.textMuted}
                              />
                            ) : null}
                            <Text
                              numberOfLines={2}
                              style={[styles.extraLabel, { color: colors.text }]}
                            >
                              {localizeAnalyticsLabel(metric.label, language)}
                            </Text>
                          </View>
                          <Text style={[styles.extraValue, { color: colors.accent }]}>
                            {formatMetricValue(total, metric, false)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Breakdowns */}
              {breakdownPanels.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                    {t('analytics_breakdowns')}
                  </Text>
                  <View style={styles.breakdownStack}>
                    {breakdownPanels.map((panel) => {
                      const items = panel.items;
                      const maxVal = Math.max(...items.map((i) => i.value), 1);
                      return (
                        <View
                          key={panel.key}
                          style={[
                            styles.breakdownCard,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <Text style={[styles.breakdownTitle, { color: colors.text }]}>
                            {panel.title}
                          </Text>
                          <View style={styles.breakdownRows}>
                            {items.slice(0, 6).map((item) => {
                              const pct =
                                typeof item.percentage === 'number'
                                  ? item.percentage
                                  : Math.round((item.value / maxVal) * 100);
                              return (
                                <View key={item.label} style={styles.breakdownRow}>
                                  <View style={styles.breakdownLabelRow}>
                                    <Text
                                      numberOfLines={1}
                                      style={[styles.breakdownItemLabel, { color: colors.text }]}
                                    >
                                      {localizeAnalyticsLabel(item.label, language)}
                                    </Text>
                                    <Text
                                      style={[
                                        styles.breakdownItemVal,
                                        { color: colors.textMuted },
                                      ]}
                                    >
                                      {formatMetricValue(item.value, undefined, true)}
                                      {typeof item.percentage === 'number'
                                        ? ` (${item.percentage.toFixed(1)}%)`
                                        : ''}
                                    </Text>
                                  </View>
                                  <View
                                    style={[
                                      styles.breakdownTrack,
                                      { backgroundColor: colors.surfaceAlt },
                                    ]}
                                  >
                                    <View
                                      style={[
                                        styles.breakdownFill,
                                        {
                                          width: `${Math.min(100, Math.max(4, pct))}%`,
                                          backgroundColor: colors.primary,
                                        },
                                      ]}
                                    />
                                  </View>
                                </View>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Top Posts */}
              {sortedPosts.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                    {t('analytics_top_posts')}
                  </Text>
                  <View style={styles.postsStack}>
                    {sortedPosts.map((post) => {
                      const cleanText = stripHtml(post.content || '');
                      const imgUri =
                        post.image && !failedPostImages[post.id]
                          ? resolveMediaUrl(post.image, apiUrl)
                          : '';
                      const isVideo = /\.(mp4|mov|webm)(\?|$)/i.test(imgUri);

                      return (
                        <View
                          key={post.id}
                          style={[
                            styles.postCard,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <View style={styles.postHeaderRow}>
                            {imgUri && !isVideo ? (
                              <Image
                                source={{ uri: imgUri }}
                                style={styles.postThumb}
                                onError={() =>
                                  setFailedPostImages((prev) => ({
                                    ...prev,
                                    [post.id]: true,
                                  }))
                                }
                              />
                            ) : isVideo ? (
                              <View
                                style={[
                                  styles.postThumbPlaceholder,
                                  { backgroundColor: colors.surfaceAlt },
                                ]}
                              >
                                <Ionicons
                                  name="videocam-outline"
                                  size={20}
                                  color={colors.textMuted}
                                />
                              </View>
                            ) : null}

                            <View style={styles.postContentWrap}>
                              <Text
                                numberOfLines={2}
                                style={[styles.postContent, { color: colors.text }]}
                              >
                                {cleanText || '—'}
                              </Text>
                              <View style={styles.postMetaRow}>
                                {post.publishDate ? (
                                  <Text
                                    style={[
                                      styles.postDate,
                                      { color: colors.textMuted },
                                    ]}
                                  >
                                    {formatPostDate(post.publishDate, language)}
                                  </Text>
                                ) : null}
                                {post.releaseURL ? (
                                  <Pressable
                                    onPress={() =>
                                      WebBrowser.openBrowserAsync(
                                        post.releaseURL!
                                      ).catch(() => {})
                                    }
                                    style={[
                                      styles.openPostBtn,
                                      { backgroundColor: `${colors.accent}20` },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.openPostText,
                                        { color: colors.accent },
                                      ]}
                                    >
                                      {t('analytics_open_post')}
                                    </Text>
                                    <Ionicons
                                      name="open-outline"
                                      size={11}
                                      color={colors.accent}
                                    />
                                  </Pressable>
                                ) : null}
                              </View>
                            </View>
                          </View>

                          {post.analytics?.length > 0 ? (
                            <View style={styles.postMetricsRow}>
                              {post.analytics.map((stat) => (
                                <View
                                  key={stat.label}
                                  style={[
                                    styles.postStatPill,
                                    { backgroundColor: colors.surfaceAlt },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.postStatLabel,
                                      { color: colors.textMuted },
                                    ]}
                                  >
                                    {localizeAnalyticsLabel(stat.label, language)}
                                  </Text>
                                  <Text
                                    style={[styles.postStatVal, { color: colors.text }]}
                                  >
                                    {formatMetricValue(
                                      Number(stat.total) || 0,
                                      undefined,
                                      true
                                    )}
                                  </Text>
                                </View>
                              ))}
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 34,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    padding: 16,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  channelStrip: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 10,
  },
  channelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    maxWidth: 190,
  },
  chipAvatarWrap: {
    position: 'relative',
  },
  chipAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  chipMiniBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
  },
  chipTextWrap: {
    flexShrink: 1,
  },
  chipName: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipPlatform: {
    fontSize: 10,
  },
  daysRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 14,
    gap: 8,
  },
  dayPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  dayPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  loadingBlock: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyCard: {
    marginHorizontal: 16,
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  reconnectBtn: {
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  reconnectBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  sections: {
    paddingHorizontal: 16,
    gap: 18,
  },
  kpiGrid: {
    gap: 10,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minHeight: 112,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
  },
  kpiLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    minHeight: 32,
    flex: 1,
  },
  kpiIcon: {
    marginTop: 2,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  kpiFooterSlot: {
    minHeight: 18,
    justifyContent: 'center',
  },
  kpiSub: {
    fontSize: 11,
  },
  deltaPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  deltaText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  cardList: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  extraLabelWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  extraLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    flex: 1,
  },
  extraValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  breakdownStack: {
    gap: 10,
  },
  breakdownCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  breakdownTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  breakdownRows: {
    gap: 8,
  },
  breakdownRow: {
    gap: 4,
  },
  breakdownLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  breakdownItemLabel: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  breakdownItemVal: {
    fontSize: 12,
    fontWeight: '600',
  },
  breakdownTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  breakdownFill: {
    height: '100%',
    borderRadius: 3,
  },
  postsStack: {
    gap: 10,
  },
  postCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  postHeaderRow: {
    flexDirection: 'row',
    gap: 10,
  },
  postThumb: {
    width: 54,
    height: 54,
    borderRadius: 10,
  },
  postThumbPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postContentWrap: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
  },
  postContent: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  postMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  postDate: {
    fontSize: 11,
  },
  openPostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  openPostText: {
    fontSize: 11,
    fontWeight: '700',
  },
  postMetricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  postStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  postStatLabel: {
    fontSize: 11,
  },
  postStatVal: {
    fontSize: 12,
    fontWeight: '700',
  },
});
