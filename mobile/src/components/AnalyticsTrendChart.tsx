import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AnalyticsMetric } from '../api/types';
import { formatDayDate } from '../i18n/date';
import { localizeAnalyticsLabel } from '../i18n/analyticsLabels';
import { Language } from '../i18n/translations';
import { ThemePalette } from '../theme/tokens';

export function isSeriesMetric(metric: AnalyticsMetric): boolean {
  return (
    (metric.data?.length || 0) > 1 &&
    !metric.notDaily &&
    !metric.breakdown?.length
  );
}

export function computeMetricTotal(metric: AnalyticsMetric): number {
  if (metric.total !== undefined && metric.total !== '') {
    const explicit = Number(metric.total);
    if (Number.isFinite(explicit)) return explicit;
  }

  const values = (metric.data || [])
    .map((item) => Number(item.total))
    .filter((n) => Number.isFinite(n));
  if (!values.length) return 0;

  if (metric.aggregation === 'latest') {
    return values[values.length - 1];
  }

  const sum = values.reduce((acc, item) => acc + item, 0);
  if (metric.average || metric.aggregation === 'average') {
    return Number((sum / values.length).toFixed(2));
  }
  return sum;
}

export function formatMetricValue(
  value: number,
  metric?: AnalyticsMetric,
  compact = true
): string {
  if (!Number.isFinite(value)) return '0';
  if (metric?.ratio) {
    return `${(value * 100).toFixed(value === 0 ? 0 : 1)}%`;
  }
  if (metric?.average) {
    const isPercent = /percentage|rate/i.test(metric.label || '');
    const formatted = Number.isInteger(value)
      ? value.toLocaleString()
      : value.toFixed(2);
    return isPercent ? `${formatted}%` : formatted;
  }
  if (compact) {
    if (Math.abs(value) >= 1_000_000) {
      return `${(value / 1_000_000).toFixed(1)}M`;
    }
    if (Math.abs(value) >= 10_000) {
      return `${(value / 1_000).toFixed(1)}K`;
    }
  }
  return Number.isInteger(value)
    ? value.toLocaleString()
    : Number(value.toFixed(2)).toLocaleString();
}

export function computeMetricDelta(metric: AnalyticsMetric): number | null {
  const prevRaw =
    typeof metric.previous === 'object' && metric.previous !== null
      ? Number(metric.previous.total)
      : typeof metric.previous === 'number'
        ? metric.previous
        : NaN;
  if (Number.isFinite(prevRaw) && prevRaw > 0) {
    const total = computeMetricTotal(metric);
    const pct = ((total - prevRaw) / prevRaw) * 100;
    return Math.round(pct * 10) / 10;
  }
  return null;
}

interface AnalyticsTrendChartProps {
  metric: AnalyticsMetric;
  colors: ThemePalette;
  language: Language;
  tapHint: string;
  dailyAvgLabel: string;
}

const CHART_HEIGHT = 136;

export function AnalyticsTrendChart({
  metric,
  colors,
  language,
  tapHint,
  dailyAvgLabel,
}: AnalyticsTrendChartProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const points = metric.data || [];

  useEffect(() => {
    setSelectedIndex(null);
  }, [metric.label, points.length]);

  const numericValues = points.map((p) => Math.max(0, Number(p.total) || 0));
  const maxVal = Math.max(...numericValues, 0);
  const safeMax = maxVal > 0 ? maxVal : 1;

  const total = computeMetricTotal(metric);
  const avgPerDay = points.length > 0 ? total / points.length : 0;

  const selectedPoint =
    selectedIndex !== null && points[selectedIndex] ? points[selectedIndex] : null;

  const firstDate = points[0]?.date ? formatDayDate(points[0].date, language) : '';
  const midIdx = Math.floor(points.length / 2);
  const midDate =
    points.length >= 5 && points[midIdx]?.date
      ? formatDayDate(points[midIdx].date, language)
      : '';
  const lastDate =
    points.length > 1 && points[points.length - 1]?.date
      ? formatDayDate(points[points.length - 1].date, language)
      : '';

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={[styles.metricTitle, { color: colors.text }]} numberOfLines={2}>
            {localizeAnalyticsLabel(metric.label, language)}
          </Text>
          <Text style={[styles.subHint, { color: colors.textMuted }]} numberOfLines={1}>
            {selectedPoint
              ? formatDayDate(selectedPoint.date, language)
              : points.length > 0 &&
                  !metric.average &&
                  metric.aggregation !== 'average' &&
                  metric.aggregation !== 'latest'
                ? `${formatMetricValue(avgPerDay, undefined, true)} ${dailyAvgLabel} · ${tapHint}`
                : tapHint}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <Text
            style={[
              styles.highlightValue,
              { color: selectedPoint ? colors.accent : colors.text },
            ]}
          >
            {selectedPoint
              ? formatMetricValue(Number(selectedPoint.total) || 0, metric, false)
              : formatMetricValue(total, metric, false)}
          </Text>
        </View>
      </View>

      <View style={styles.chartBox}>
        <View style={styles.gridOverlay} pointerEvents="none">
          <View style={[styles.gridLine, { borderColor: colors.border }]}>
            <Text style={[styles.scaleLabel, { color: colors.textMuted }]}>
              {formatMetricValue(maxVal, metric, true)}
            </Text>
          </View>
          <View style={[styles.gridLine, { borderColor: colors.border }]}>
            <Text style={[styles.scaleLabel, { color: colors.textMuted }]}>
              {maxVal > 0 ? formatMetricValue(maxVal / 2, metric, true) : ''}
            </Text>
          </View>
          <View style={[styles.gridLineBottom, { borderColor: colors.border }]} />
        </View>

        <View
          style={[
            styles.barsRow,
            { gap: points.length > 45 ? 1 : points.length > 20 ? 2 : 4 },
          ]}
        >
          {points.map((point, index) => {
            const val = numericValues[index] ?? 0;
            const barHeight =
              val > 0 ? Math.max(4, Math.round((val / safeMax) * (CHART_HEIGHT - 16))) : 2;
            const isSelected = selectedIndex === index;
            return (
              <Pressable
                key={`${point.date}-${index}`}
                onPress={() =>
                  setSelectedIndex((prev) => (prev === index ? null : index))
                }
                style={styles.barPress}
              >
                <View
                  style={[
                    styles.barFill,
                    {
                      height: barHeight,
                      backgroundColor: isSelected
                        ? colors.accent
                        : val > 0
                          ? colors.primary
                          : `${colors.textMuted}33`,
                      opacity: selectedIndex !== null && !isSelected ? 0.5 : 1,
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      {points.length > 0 ? (
        <View style={styles.xAxisRow}>
          <Text style={[styles.xAxisLabel, { color: colors.textMuted }]}>
            {firstDate}
          </Text>
          {midDate ? (
            <Text style={[styles.xAxisLabel, { color: colors.textMuted }]}>
              {midDate}
            </Text>
          ) : null}
          {lastDate ? (
            <Text style={[styles.xAxisLabel, { color: colors.textMuted }]}>
              {lastDate}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  headerLeft: {
    flex: 1,
    gap: 2,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  metricTitle: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '700',
  },
  subHint: {
    fontSize: 11,
  },
  highlightValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  chartBox: {
    height: CHART_HEIGHT,
    position: 'relative',
    justifyContent: 'flex-end',
  },
  gridOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'space-between',
  },
  gridLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 2,
  },
  gridLineBottom: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scaleLabel: {
    fontSize: 9,
    fontWeight: '600',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: CHART_HEIGHT,
    paddingTop: 14,
  },
  barPress: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  xAxisLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
});
