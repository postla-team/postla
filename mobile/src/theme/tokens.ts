export interface ThemePalette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  danger: string;
  warning: string;
  success: string;
  tabBarBg: string;
}

export const DARK_PALETTE: ThemePalette = {
  bg: '#090d12',
  surface: '#10161f',
  surfaceAlt: '#131b26',
  border: '#1e293b',
  text: '#f8fafc',
  textMuted: '#94a3b8',
  primary: '#0d9488',
  accent: '#14b8a6',
  badgeBg: '#0f3d36',
  badgeText: '#5eead4',
  danger: '#ef4444',
  warning: '#f59e0b',
  success: '#22c55e',
  tabBarBg: '#0d131b',
};

export const LIGHT_PALETTE: ThemePalette = {
  bg: '#f6f7f5',
  surface: '#ffffff',
  surfaceAlt: '#f8faf9',
  border: '#e2e8f0',
  text: '#0f172a',
  textMuted: '#64748b',
  primary: '#0f766e',
  accent: '#0d9488',
  badgeBg: '#e6f7f4',
  badgeText: '#0f766e',
  danger: '#dc2626',
  warning: '#d97706',
  success: '#16a34a',
  tabBarBg: '#ffffff',
};
