import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { UpcomingSpecialDay } from '@/hooks/useSpecialDays';

interface Props {
  upcoming: UpcomingSpecialDay;
  name: string;
  onPrepare: () => void;
  onDismiss: () => void;
}

export function SpecialDayBanner({ upcoming, name, onPrepare, onDismiss }: Props) {
  const { colors } = useTheme();
  const { t } = useI18n();

  const template =
    upcoming.daysLeft === 0
      ? t('special_day_today')
      : upcoming.daysLeft === 1
      ? t('special_day_tomorrow')
      : t('special_day_days_left');
  const message = template
    .replace('{{name}}', name)
    .replace('{{days}}', String(upcoming.daysLeft));

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.topRow}>
        <Ionicons name="sparkles-outline" size={18} color={colors.warning} />
        <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
        <Pressable
          onPress={onDismiss}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('close')}
        >
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </Pressable>
      </View>
      <Pressable
        onPress={onPrepare}
        style={[styles.prepareBtn, { backgroundColor: colors.primary }]}
      >
        <Ionicons name="create-outline" size={15} color="#FFFFFF" />
        <Text style={styles.prepareText}>{t('special_day_prepare_post')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    marginBottom: 12,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  message: { flex: 1, fontSize: 14, fontWeight: '600', lineHeight: 19 },
  prepareBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  prepareText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
