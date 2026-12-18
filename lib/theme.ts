import { useMemo } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { useAppStore } from '../store/useAppStore';

export interface AppTheme {
  dark: boolean;
  bg: string;
  card: string;
  cardAlt: string;
  elevated: string;
  border: string;
  borderSubtle: string;
  text: string;
  textSub: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryBorder: string;
  primaryText: string;
  headerBg: string;
  headerText: string;
  tabBg: string;
  tabBorder: string;
  tabInactive: string;
  success: string;
  successSoft: string;
  successBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  teal: string;
  tealSoft: string;
  tealBorder: string;
  purple: string;
  purpleSoft: string;
  indigo: string;
  indigoSoft: string;
}

export const LIGHT_THEME: AppTheme = {
  dark: false,
  bg: '#f8fafc',
  card: '#ffffff',
  cardAlt: '#f1f5f9',
  elevated: '#f3f4f6',
  border: '#e5e7eb',
  borderSubtle: '#f3f4f6',
  text: '#111827',
  textSub: '#6b7280',
  textMuted: '#9ca3af',
  primary: '#2563eb',
  primarySoft: '#eff6ff',
  primaryBorder: '#bfdbfe',
  primaryText: '#1e40af',
  headerBg: '#2563eb',
  headerText: '#ffffff',
  tabBg: '#ffffff',
  tabBorder: '#e5e7eb',
  tabInactive: '#9ca3af',
  success: '#059669',
  successSoft: '#ecfdf5',
  successBorder: '#a7f3d0',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
  dangerBorder: '#fecaca',
  warning: '#d97706',
  warningSoft: '#fffbeb',
  warningBorder: '#fde68a',
  teal: '#0f766e',
  tealSoft: '#f0fdfa',
  tealBorder: '#99f6e4',
  purple: '#7c3aed',
  purpleSoft: '#f5f3ff',
  indigo: '#4f46e5',
  indigoSoft: '#eef2ff',
};

export const DARK_THEME: AppTheme = {
  dark: true,
  bg: '#0f172a',
  card: '#1e293b',
  cardAlt: '#162032',
  elevated: '#334155',
  border: '#334155',
  borderSubtle: '#263244',
  text: '#f8fafc',
  textSub: '#94a3b8',
  textMuted: '#64748b',
  primary: '#3b82f6',
  primarySoft: '#172554',
  primaryBorder: '#1d4ed8',
  primaryText: '#93c5fd',
  headerBg: '#0f172a',
  headerText: '#f8fafc',
  tabBg: '#1e293b',
  tabBorder: '#334155',
  tabInactive: '#64748b',
  success: '#34d399',
  successSoft: '#064e3b',
  successBorder: '#059669',
  danger: '#f87171',
  dangerSoft: '#450a0a',
  dangerBorder: '#dc2626',
  warning: '#fbbf24',
  warningSoft: '#451a03',
  warningBorder: '#d97706',
  teal: '#2dd4bf',
  tealSoft: '#134e4a',
  tealBorder: '#0f766e',
  purple: '#a78bfa',
  purpleSoft: '#2e1065',
  indigo: '#818cf8',
  indigoSoft: '#1e1b4b',
};

export function useTheme(): AppTheme {
  const darkMode = useAppStore(s => s.darkMode);
  return darkMode ? DARK_THEME : LIGHT_THEME;
}

export function useThemedStyles<T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(
  factory: (theme: AppTheme) => T
): T {
  const theme = useTheme();
  return useMemo(() => StyleSheet.create(factory(theme)), [theme, factory]);
}
