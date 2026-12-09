import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { Language } from '@/i18n/translations';
import { formatFullDate } from '@/i18n/date';
import { postlaApi } from '@/api/client';
import { NotificationItem } from '@/api/types';
import { normalizePlatformName } from '@/components/PlatformBadge';

interface ParsedNotification {
  text: string;
  url: string | null;
  isError: boolean;
}

function parseNotification(
  rawContent: string,
  link: string | null | undefined,
  language: Language
): ParsedNotification {
  const isError = /error|failed|occurred/i.test(rawContent);
  const urlMatch = rawContent.match(/https?:\/\/[^\s]+/);
  const extractedUrl = link || urlMatch?.[0] || null;
  const textWithoutUrl = rawContent
    .replace(/https?:\/\/[^\s]+/g, '')
    .replace(/\s+([.,:])/g, '$1')
    .replace(/:\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (language === 'tr') {
    const pubMatch = textWithoutUrl.match(
      /^Your post has been published on\s+([a-zA-Z0-9_-]+)/i
    );
    if (pubMatch) {
      const platform = normalizePlatformName(pubMatch[1]);
      return {
        text: `Gönderin ${platform} üzerinde yayınlandı.`,
        url: extractedUrl,
        isError: false,
      };
    }

    const errMatch = textWithoutUrl.match(
      /^An error occurred while posting on\s+([a-zA-Z0-9_-]+):\s*(.+)$/i
    );
    if (errMatch) {
      const platform = normalizePlatformName(errMatch[1]);
      return {
        text: `${platform} paylaşım hatası: ${errMatch[2].trim()}`,
        url: extractedUrl,
        isError: true,
      };
    }
  }

  return {
    text: textWithoutUrl || rawContent,
    url: extractedUrl,
    isError,
  };
}

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const { language, t } = useI18n();
  const router = useRouter();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const list = await postlaApi.getNotifications();
      setItems(list);
    } catch {
      // Ignore transient error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications(false);
  }, [loadNotifications]);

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
          {t('notifications_title')}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadNotifications(true)}
            tintColor={colors.accent}
          />
        }
      >
        {loading && !refreshing ? (
          <ActivityIndicator
            size="small"
            color={colors.accent}
            style={{ marginTop: 28 }}
          />
        ) : items.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons
              name="notifications-off-outline"
              size={32}
              color={colors.textMuted}
            />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              {t('no_notifications')}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {items.map((item) => {
              const parsed = parseNotification(
                item.content,
                item.link,
                language
              );
              const iconName = parsed.isError
                ? 'alert-circle-outline'
                : 'checkmark-circle-outline';
              const iconBg = parsed.isError
                ? `${colors.danger}18`
                : colors.badgeBg;
              const iconColor = parsed.isError
                ? colors.danger
                : colors.badgeText;
              const borderColor = parsed.isError
                ? `${colors.danger}55`
                : colors.border;

              return (
                <View
                  key={item.id}
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor },
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
                    <Ionicons name={iconName} size={19} color={iconColor} />
                  </View>
                  <View style={styles.body}>
                    <Text style={[styles.content, { color: colors.text }]}>
                      {parsed.text}
                    </Text>
                    {parsed.url ? (
                      <Pressable
                        onPress={() =>
                          WebBrowser.openBrowserAsync(parsed.url!).catch(() => {})
                        }
                        style={[
                          styles.linkChip,
                          {
                            backgroundColor: colors.badgeBg,
                            borderColor: colors.primary,
                          },
                        ]}
                      >
                        <Ionicons
                          name="open-outline"
                          size={13}
                          color={colors.badgeText}
                        />
                        <Text
                          style={[styles.linkChipText, { color: colors.badgeText }]}
                        >
                          {t('view_post_link')}
                        </Text>
                      </Pressable>
                    ) : null}
                    <Text style={[styles.time, { color: colors.textMuted }]}>
                      {formatFullDate(item.createdAt, language)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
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
  scroll: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32 },
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1 },
  content: { fontSize: 13.5, lineHeight: 20 },
  linkChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  linkChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  time: { fontSize: 11.5, marginTop: 6 },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: { fontSize: 13.5 },
});
