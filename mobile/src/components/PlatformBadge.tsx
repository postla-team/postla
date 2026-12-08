import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';

interface PlatformMeta {
  label: string;
  short: string;
  color: string;
  icon?: string;
  iconColor?: string;
  iconScale?: number;
  darkBg?: boolean;
}

export const PLATFORM_CATALOG: Record<string, PlatformMeta> = {
  youtube: { label: 'YouTube', short: 'YT', color: '#FF0000', icon: 'youtube', iconScale: 0.56 },
  instagram: { label: 'Instagram', short: 'IG', color: '#E1306C', icon: 'instagram', iconScale: 0.58 },
  'instagram-standalone': {
    label: 'Instagram Direct',
    short: 'IG',
    color: '#C13584',
    icon: 'instagram',
    iconScale: 0.58,
  },
  x: { label: 'X / Twitter', short: 'X', color: '#0B0F19', icon: 'x-twitter', iconScale: 0.54, darkBg: true },
  twitter: { label: 'X / Twitter', short: 'X', color: '#0B0F19', icon: 'x-twitter', iconScale: 0.54, darkBg: true },
  linkedin: { label: 'LinkedIn', short: 'IN', color: '#0A66C2', icon: 'linkedin-in', iconScale: 0.54 },
  'linkedin-page': {
    label: 'LinkedIn Page',
    short: 'IN',
    color: '#0A66C2',
    icon: 'linkedin-in',
    iconScale: 0.54,
  },
  tiktok: { label: 'TikTok', short: 'TT', color: '#0B0F19', icon: 'tiktok', iconScale: 0.54, darkBg: true },
  'tiktok-business': {
    label: 'TikTok Biz',
    short: 'TT',
    color: '#0B0F19',
    icon: 'tiktok',
    iconScale: 0.54,
    darkBg: true,
  },
  facebook: { label: 'Facebook', short: 'FB', color: '#1877F2', icon: 'facebook-f', iconScale: 0.56 },
  threads: { label: 'Threads', short: 'TH', color: '#0B0F19', icon: 'threads', iconScale: 0.56, darkBg: true },
  bluesky: { label: 'Bluesky', short: 'BS', color: '#0085FF', icon: 'bluesky', iconScale: 0.54 },
  pinterest: { label: 'Pinterest', short: 'PI', color: '#E60023', icon: 'pinterest-p', iconScale: 0.56 },
  reddit: { label: 'Reddit', short: 'RD', color: '#FF4500', icon: 'reddit-alien', iconScale: 0.56 },
  discord: { label: 'Discord', short: 'DC', color: '#5865F2', icon: 'discord', iconScale: 0.48 },
  telegram: { label: 'Telegram', short: 'TG', color: '#26A5E4', icon: 'telegram', iconScale: 0.56 },
  mastodon: { label: 'Mastodon', short: 'MD', color: '#6364FF', icon: 'mastodon', iconScale: 0.54 },
  'mastodon-custom': { label: 'Mastodon', short: 'MD', color: '#6364FF', icon: 'mastodon', iconScale: 0.54 },
  slack: { label: 'Slack', short: 'SL', color: '#4A154B', icon: 'slack', iconScale: 0.54, darkBg: true },
  medium: { label: 'Medium', short: 'ME', color: '#0B0F19', icon: 'medium', iconScale: 0.52, darkBg: true },
  devto: { label: 'Dev.to', short: 'DV', color: '#0B0F19', icon: 'dev', iconScale: 0.58, darkBg: true },
  hashnode: { label: 'Hashnode', short: 'HN', color: '#2962FF', icon: 'hashnode', iconScale: 0.56 },
  dribbble: { label: 'Dribbble', short: 'DR', color: '#EA4C89', icon: 'dribbble', iconScale: 0.56 },
  gmb: { label: 'Google Business', short: 'GB', color: '#4285F4', icon: 'google', iconScale: 0.54 },
  twitch: { label: 'Twitch', short: 'TW', color: '#9146FF', icon: 'twitch', iconScale: 0.54 },
  tumblr: { label: 'Tumblr', short: 'TB', color: '#35465C', icon: 'tumblr', iconScale: 0.56 },
  vk: { label: 'VK', short: 'VK', color: '#0077FF', icon: 'vk', iconScale: 0.54 },
  wordpress: { label: 'WordPress', short: 'WP', color: '#21759B', icon: 'wordpress', iconScale: 0.56 },
};

export function normalizePlatformName(raw: string): string {
  const key = (raw || '').trim().toLowerCase();
  if (!key) {
    return 'Social';
  }
  if (key === 'x' || key === 'twitter') {
    return 'X';
  }
  if (key === 'youtube') {
    return 'YouTube';
  }
  if (key === 'tiktok' || key === 'tiktok-business') {
    return 'TikTok';
  }
  if (key === 'instagram' || key === 'instagram-standalone') {
    return 'Instagram';
  }
  if (key === 'linkedin' || key === 'linkedin-page') {
    return 'LinkedIn';
  }
  if (PLATFORM_CATALOG[key]) {
    return PLATFORM_CATALOG[key].label;
  }
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export function getPlatformMeta(identifier: string): PlatformMeta {
  const key = (identifier || '').toLowerCase();
  if (PLATFORM_CATALOG[key]) {
    return PLATFORM_CATALOG[key];
  }
  const clean = key.replace(/-/g, ' ');
  return {
    label: clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'Social',
    short: (key.slice(0, 2) || 'SO').toUpperCase(),
    color: '#0D9488',
  };
}

export const PlatformBadge: React.FC<{
  identifier: string;
  size?: number;
}> = ({ identifier, size = 28 }) => {
  const meta = getPlatformMeta(identifier);
  const iconSize = Math.max(8, Math.round(size * (meta.iconScale ?? 0.54)));

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.max(4, Math.round(size * 0.3)),
          backgroundColor: meta.color,
        },
        meta.darkBg && styles.darkBorder,
      ]}
    >
      {meta.icon ? (
        <FontAwesome6
          name={meta.icon}
          size={iconSize}
          color={meta.iconColor || '#FFFFFF'}
          brand
        />
      ) : (
        <Text style={[styles.text, { fontSize: Math.max(9, Math.round(size * 0.36)) }]}>
          {meta.short}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkBorder: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  text: {
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
