import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { TranslationKey } from '@/i18n/translations';
import { postlaApi } from '@/api/client';
import { EmailNotificationSettings } from '@/api/types';

const OPTIONS: Array<{
  key: keyof EmailNotificationSettings;
  title: TranslationKey;
  description: TranslationKey;
}> = [
  {
    key: 'sendSuccessEmails',
    title: 'email_success_title',
    description: 'email_success_desc',
  },
  {
    key: 'sendFailureEmails',
    title: 'email_failure_title',
    description: 'email_failure_desc',
  },
  {
    key: 'sendStreakEmails',
    title: 'email_streak_title',
    description: 'email_streak_desc',
  },
  {
    key: 'sendSpecialDayEmails',
    title: 'email_special_day_title',
    description: 'email_special_day_desc',
  },
];

export default function EmailNotificationsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const router = useRouter();

  const [settings, setSettings] = useState<EmailNotificationSettings | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setSettings(await postlaApi.getEmailNotifications());
    } catch (err: any) {
      Alert.alert(t('app_name'), err?.message || t('error_generic'));
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (key: keyof EmailNotificationSettings, value: boolean) => {
    if (!settings || saving) {
      return;
    }
    const previous = settings;
    const next = { ...settings, [key]: value };
    setSettings(next);
    setSaving(true);
    try {
      await postlaApi.updateEmailNotifications(next);
    } catch (err: any) {
      setSettings(previous);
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
          {t('email_notifications_title')}
        </Text>
      </View>

      {!settings ? (
        <ActivityIndicator
          size="small"
          color={colors.accent}
          style={{ marginTop: 28 }}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {OPTIONS.map((option, idx) => (
              <React.Fragment key={option.key}>
                {idx > 0 ? (
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                ) : null}
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: colors.text }]}>
                      {t(option.title)}
                    </Text>
                    <Text style={[styles.description, { color: colors.textMuted }]}>
                      {t(option.description)}
                    </Text>
                  </View>
                  <Switch
                    value={settings[option.key]}
                    disabled={saving}
                    onValueChange={(value) => toggle(option.key, value)}
                    trackColor={{ true: colors.primary, false: colors.border }}
                  />
                </View>
              </React.Fragment>
            ))}
          </View>
        </ScrollView>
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
  scroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 36 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14 },
  divider: { height: 1, marginVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 14.5, fontWeight: '600' },
  description: { fontSize: 12.5, lineHeight: 18, marginTop: 2 },
});
