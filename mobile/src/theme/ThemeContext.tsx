import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { DARK_PALETTE, LIGHT_PALETTE, ThemePalette } from './tokens';

export type ThemeMode = 'system' | 'dark' | 'light';

const THEME_STORAGE_KEY = 'postla_theme_mode';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'dark' | 'light';
  colors: ThemePalette;
  setMode: (next: ThemeMode) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  resolved: 'dark',
  colors: DARK_PALETTE,
  setMode: async () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    SecureStore.getItemAsync(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'dark' || saved === 'light' || saved === 'system') {
          setModeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback(async (next: ThemeMode) => {
    setModeState(next);
    await SecureStore.setItemAsync(THEME_STORAGE_KEY, next).catch(() => {});
  }, []);

  const resolved: 'dark' | 'light' =
    mode === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : mode;

  const colors = resolved === 'light' ? LIGHT_PALETTE : DARK_PALETTE;

  return (
    <ThemeContext.Provider value={{ mode, resolved, colors, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  return useContext(ThemeContext);
}
