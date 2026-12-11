import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const ACCENTS = {
  blue: '#4F7CFF',
  purple: '#8B5CF6',
  green: '#10B981',
  orange: '#F97316',
  pink: '#EC4899',
};

const PALETTES = {
  light: {
    background: '#F5F6FA',
    card: '#FFFFFF',
    text: '#111827',
    subtext: '#6B7280',
    border: '#E5E7EB',
    input: '#F1F3F7',
    danger: '#EF4444',
    success: '#10B981',
  },
  dark: {
    background: '#0B0F19',
    card: '#151B2B',
    text: '#F3F4F6',
    subtext: '#9CA3AF',
    border: '#263043',
    input: '#1D2537',
    danger: '#F87171',
    success: '#34D399',
  },
};

const STORAGE_KEY = 'settings:theme';
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [mode, setMode] = useState('system'); // 'system' | 'light' | 'dark'
  const [accentKey, setAccentKey] = useState('blue');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.mode) setMode(saved.mode);
      if (saved.accentKey && ACCENTS[saved.accentKey]) setAccentKey(saved.accentKey);
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ mode, accentKey }));
  }, [mode, accentKey]);

  const value = useMemo(() => {
    const scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
    const colors = { ...PALETTES[scheme], accent: ACCENTS[accentKey] };
    return { scheme, mode, setMode, accentKey, setAccentKey, colors, isDark: scheme === 'dark' };
  }, [mode, accentKey, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/** Theme object for react-native-calendars. */
export function calendarTheme(colors) {
  return {
    calendarBackground: colors.card,
    backgroundColor: colors.card,
    dayTextColor: colors.text,
    monthTextColor: colors.text,
    textSectionTitleColor: colors.subtext,
    textDisabledColor: colors.border,
    todayTextColor: colors.accent,
    selectedDayBackgroundColor: colors.accent,
    selectedDayTextColor: '#FFFFFF',
    arrowColor: colors.accent,
    dotColor: colors.accent,
    textMonthFontWeight: '700',
    textDayHeaderFontWeight: '600',
  };
}
