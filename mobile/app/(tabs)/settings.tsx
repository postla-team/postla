import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemeMode, useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';
import { LANGUAGE_OPTIONS } from '@/i18n/translations';
import { useAuth } from '@/context/AuthContext';
import { postlaApi } from '@/api/client';

export default function SettingsScreen() {
  const { colors, mode, setMode } = useTheme();
  const { language, setLanguage, t } = useI18n();
  const { user, orgs, activeOrgId, apiUrl, switchOrg, signOut } = useAuth();
  const router = useRouter();

  const [channelCount, setChannelCount] = useState<number>(0);

  useEffect(() => {
    postlaApi
      .getIntegrations()
      .then((list) => setChannelCount(list.filter((c) => !c.disabled).length))
      .catch(() => {});
  }, [activeOrgId]);

  const handleSignOut = () => {
    Alert.alert(t('sign_out'), t('sign_out_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('sign_out'),
        style: 'destructive',
        onPress: () => signOut(),
      },
    ]);
  };

  const displayName = user?.name || user?.email?.split('@')[0] || 'Postla';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('settings_title')}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Profile Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
              <Text style={styles.avatarText}>
                {displayName.slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: colors.text }]}>
                {displayName}
              </Text>
              <Text style={[styles.email, { color: colors.textMuted }]}>
                {user?.email}
              </Text>
            </View>
            <View
              style={[styles.tierBadge, { backgroundColor: colors.badgeBg }]}
            >
              <Text style={[styles.tierText, { color: colors.badgeText }]}>
                {user?.tier || 'FREE'}
              </Text>
            </View>
          </View>
        </View>

        {/* Plan usage */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          {t('plan_usage')}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.statRow}>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              {t('connected_channels_count')}
            </Text>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {channelCount} / {user?.totalChannels ?? '∞'}
            </Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.statRow}>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              {t('monthly_posts_count')}
            </Text>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {user?.monthlyPostsUsed ?? 0}
            </Text>
          </View>
        </View>

        {/* Workspace Switcher */}
        {orgs.length > 0 ? (
          <>
            <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
              {t('workspace_label')}
            </Text>
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {orgs.map((org, idx) => {
                const active = org.id === activeOrgId;
                return (
                  <React.Fragment key={org.id}>
                    {idx > 0 ? (
                      <View
                        style={[
                          styles.divider,
                          { backgroundColor: colors.border },
                        ]}
                      />
                    ) : null}
                    <Pressable
                      onPress={() => switchOrg(org.id)}
                      style={styles.orgRow}
                    >
                      <Text style={[styles.orgName, { color: colors.text }]}>
                        {org.name.toLowerCase() === 'individual'
                          ? t('workspace_individual')
                          : org.name}
                      </Text>
                      {active ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={colors.accent}
                        />
                      ) : null}
                    </Pressable>
                  </React.Fragment>
                );
              })}
            </View>
          </>
        ) : null}

        {/* Appearance */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          {t('appearance_label')}
        </Text>
        <View
          style={[
            styles.segmentGroup,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {(['system', 'dark', 'light'] as ThemeMode[]).map((item) => {
            const active = mode === item;
            const label =
              item === 'system'
                ? t('theme_system')
                : item === 'dark'
                ? t('theme_dark')
                : t('theme_light');
            return (
              <Pressable
                key={item}
                onPress={() => setMode(item)}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? '#FFFFFF' : colors.textMuted },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Language */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          {t('language_label')}
        </Text>
        <View
          style={[
            styles.langGrid,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {LANGUAGE_OPTIONS.map((item) => {
            const active = language === item.code;
            return (
              <Pressable
                key={item.code}
                onPress={() => setLanguage(item.code)}
                style={[
                  styles.langBtn,
                  active && { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? '#FFFFFF' : colors.textMuted },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Analytics Shortcut */}
        <Pressable
          onPress={() => router.push('/analytics')}
          style={[
            styles.card,
            styles.shortcutRow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              marginTop: 18,
            },
          ]}
        >
          <View style={styles.shortcutLeft}>
            <Ionicons
              name="stats-chart-outline"
              size={18}
              color={colors.accent}
            />
            <Text style={[styles.orgName, { color: colors.text }]}>
              {t('analytics_title')}
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.textMuted}
          />
        </Pressable>

        {/* Notifications Shortcut */}
        <Pressable
          onPress={() => router.push('/notifications')}
          style={[
            styles.card,
            styles.shortcutRow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              marginTop: 10,
            },
          ]}
        >
          <View style={styles.shortcutLeft}>
            <Ionicons
              name="notifications-outline"
              size={18}
              color={colors.accent}
            />
            <Text style={[styles.orgName, { color: colors.text }]}>
              {t('notifications_title')}
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.textMuted}
          />
        </Pressable>

        {/* Server Info */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          {t('server_label')}
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.serverText, { color: colors.textMuted }]}>
            {apiUrl}
          </Text>
        </View>

        <Pressable
          onPress={handleSignOut}
          style={[
            styles.logoutBtn,
            {
              backgroundColor: `${colors.danger}1A`,
              borderColor: colors.danger,
            },
          ]}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={[styles.logoutText, { color: colors.danger }]}>
            {t('sign_out')}
          </Text>
        </Pressable>
      </ScrollView>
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
  scroll: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 36 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 18,
    marginBottom: 8,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  name: { fontSize: 15.5, fontWeight: '700' },
  email: { fontSize: 12.5, marginTop: 2 },
  tierBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  tierText: { fontSize: 11.5, fontWeight: '700' },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  statLabel: { fontSize: 13.5 },
  statValue: { fontSize: 14, fontWeight: '700' },
  divider: { height: 1, marginVertical: 8 },
  orgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  orgName: { fontSize: 14.5, fontWeight: '600' },
  segmentGroup: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 13, fontWeight: '600' },
  langGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  langBtn: {
    width: '32%',
    flexGrow: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serverText: { fontSize: 13 },
  shortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shortcutLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoutBtn: {
    marginTop: 22,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { fontSize: 14.5, fontWeight: '700' },
});
