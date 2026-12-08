import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';
import { getWebOriginFromApiUrl, postlaApi } from '@/api/client';
import { IntegrationChannel } from '@/api/types';
import {
  getPlatformMeta,
  PLATFORM_CATALOG,
  PlatformBadge,
} from '@/components/PlatformBadge';

const CONNECTABLE_PLATFORMS = [
  'youtube',
  'instagram',
  'instagram-standalone',
  'x',
  'linkedin',
  'linkedin-page',
  'tiktok',
  'facebook',
  'threads',
  'bluesky',
  'pinterest',
  'reddit',
  'discord',
  'telegram',
];

export default function ChannelsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const { apiUrl } = useAuth();

  const [channels, setChannels] = useState<IntegrationChannel[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  const loadChannels = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const list = await postlaApi.getIntegrations();
      setChannels(list);
    } catch {
      // Keep current list on transient failure
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadChannels(false);
  }, [loadChannels]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return channels;
    }
    return channels.filter(
      (ch) =>
        ch.name?.toLowerCase().includes(q) ||
        ch.identifier?.toLowerCase().includes(q) ||
        ch.customer?.name?.toLowerCase().includes(q)
    );
  }, [channels, search]);

  const handleOpenWebChannels = () => {
    setPickerOpen(false);
    const origin = getWebOriginFromApiUrl(apiUrl);
    WebBrowser.openBrowserAsync(`${origin}/launches`).catch(() => {});
  };

  const handleConnectPlatform = async (identifier: string) => {
    setConnecting(identifier);
    try {
      const res = await postlaApi.getProviderConnectUrl(identifier);
      if (res?.url) {
        setPickerOpen(false);
        await WebBrowser.openBrowserAsync(res.url);
        await loadChannels(true);
      } else {
        handleOpenWebChannels();
      }
    } catch (err: any) {
      Alert.alert(t('app_name'), err?.message || t('error_generic'));
    } finally {
      setConnecting(null);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('channels_title')}
        </Text>
        <Pressable
          onPress={() => setPickerOpen(true)}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>{t('add_channel')}</Text>
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('search_channels')}
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadChannels(true)}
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
        ) : filtered.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="share-social-outline" size={34} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {t('no_channels_title')}
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
              {t('no_channels_desc')}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {filtered.map((ch) => {
              const statusColor = ch.refreshNeeded
                ? colors.warning
                : ch.disabled
                ? colors.textMuted
                : colors.success;
              const statusLabel = ch.refreshNeeded
                ? t('channel_reconnect')
                : ch.disabled
                ? t('channel_disabled')
                : t('channel_active');
              const showAvatar =
                Boolean(ch.picture) &&
                !ch.picture!.startsWith('/no-picture') &&
                !failedAvatars[ch.id];
              const hasAnalytics =
                !ch.disabled &&
                !ch.refreshNeeded &&
                (ch.analyticsDays?.length || 0) > 0;

              return (
                <Pressable
                  key={ch.id}
                  disabled={(!ch.refreshNeeded && !hasAnalytics) || Boolean(connecting)}
                  onPress={() => {
                    if (ch.refreshNeeded) {
                      handleConnectPlatform(ch.identifier);
                    } else if (hasAnalytics) {
                      router.push({
                        pathname: '/analytics',
                        params: { channelId: ch.id },
                      });
                    }
                  }}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: ch.refreshNeeded
                        ? `${colors.warning}66`
                        : colors.border,
                    },
                  ]}
                >
                  <View style={styles.avatarWrap}>
                    {showAvatar ? (
                      <Image
                        source={{ uri: ch.picture }}
                        style={styles.avatar}
                        onError={() =>
                          setFailedAvatars((prev) => ({ ...prev, [ch.id]: true }))
                        }
                      />
                    ) : (
                      <PlatformBadge identifier={ch.identifier} size={42} />
                    )}
                    <View style={styles.miniBadge}>
                      <PlatformBadge identifier={ch.identifier} size={18} />
                    </View>
                  </View>

                  <View style={styles.cardBody}>
                    <Text
                      numberOfLines={1}
                      style={[styles.channelName, { color: colors.text }]}
                    >
                      {ch.name}
                    </Text>
                    <Text style={[styles.platformLabel, { color: colors.textMuted }]}>
                      {getPlatformMeta(ch.identifier).label}
                      {ch.customer?.name ? ` · ${ch.customer.name}` : ''}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: `${statusColor}22` },
                    ]}
                  >
                    <Text style={[styles.statusText, { color: statusColor }]}>
                      {statusLabel}
                    </Text>
                  </View>
                  {ch.refreshNeeded ? (
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.warning}
                    />
                  ) : hasAnalytics ? (
                    <Ionicons
                      name="stats-chart-outline"
                      size={16}
                      color={colors.accent}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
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
                {t('choose_platform')}
              </Text>
              <Pressable onPress={() => setPickerOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            <Text style={[styles.modalNote, { color: colors.textMuted }]}>
              {t('connect_channel_note')}
            </Text>

            <ScrollView contentContainerStyle={styles.platformGrid}>
              {CONNECTABLE_PLATFORMS.map((id) => {
                const meta = PLATFORM_CATALOG[id] || getPlatformMeta(id);
                const busy = connecting === id;
                return (
                  <Pressable
                    key={id}
                    disabled={Boolean(connecting)}
                    onPress={() => handleConnectPlatform(id)}
                    style={[
                      styles.platformTile,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color={colors.accent} />
                    ) : (
                      <PlatformBadge identifier={id} size={32} />
                    )}
                    <Text
                      numberOfLines={2}
                      style={[styles.platformTileText, { color: colors.text }]}
                    >
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Pressable
              onPress={handleOpenWebChannels}
              style={[
                styles.webBtn,
                { backgroundColor: colors.badgeBg, borderColor: colors.primary },
              ]}
            >
              <Ionicons name="open-outline" size={16} color={colors.badgeText} />
              <Text style={[styles.webBtnText, { color: colors.badgeText }]}>
                {t('open_web_channels')}
              </Text>
            </Pressable>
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  searchWrap: { paddingHorizontal: 16, paddingTop: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, fontSize: 14 },
  scroll: { padding: 16, paddingBottom: 32 },
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  avatarWrap: { position: 'relative' },
  avatar: { width: 42, height: 42, borderRadius: 14 },
  miniBadge: { position: 'absolute', right: -4, bottom: -4 },
  cardBody: { flex: 1 },
  channelName: { fontSize: 14.5, fontWeight: '600' },
  platformLabel: { fontSize: 12.5, marginTop: 2 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  statusText: { fontSize: 11.5, fontWeight: '700' },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  emptyDesc: { fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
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
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalNote: { fontSize: 12.5, lineHeight: 18, marginBottom: 14 },
  platformGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 12,
  },
  platformTile: {
    width: '48%',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 11,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  platformTileText: { flex: 1, fontSize: 12.5, lineHeight: 16, fontWeight: '600' },
  webBtn: {
    marginTop: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  webBtnText: { fontSize: 13.5, fontWeight: '700' },
});
