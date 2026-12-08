import React from 'react';
import { Image } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n/I18nContext';

const AGENT_MASCOT = require('../../assets/agent-mascot.png');

export default function TabsLayout() {
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tab_calendar'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="calendar-outline"
              size={size}
              color={typeof color === 'string' ? color : colors.textMuted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="agent"
        options={{
          title: t('tab_agent'),
          tabBarIcon: ({ focused, size }) => {
            const dim = Math.max(24, size + 2);
            return (
              <Image
                source={AGENT_MASCOT}
                style={{
                  width: dim,
                  height: dim,
                  borderRadius: Math.round(dim * 0.32),
                  borderWidth: focused ? 1.5 : 1,
                  borderColor: focused ? colors.accent : colors.border,
                  opacity: focused ? 1 : 0.78,
                }}
              />
            );
          },
        }}
      />
      <Tabs.Screen
        name="compose"
        options={{
          title: t('tab_compose'),
          tabBarIcon: ({ size }) => (
            <Ionicons name="add-circle" size={size + 2} color={colors.accent} />
          ),
        }}
      />
      <Tabs.Screen
        name="channels"
        options={{
          title: t('tab_channels'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="share-social-outline"
              size={size}
              color={typeof color === 'string' ? color : colors.textMuted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tab_settings'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="settings-outline"
              size={size}
              color={typeof color === 'string' ? color : colors.textMuted}
            />
          ),
        }}
      />
    </Tabs>
  );
}
