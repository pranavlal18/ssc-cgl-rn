// Centralized visual tokens for the Home redesign, derived from the active
// theme so light and dark mode share one component tree.

import type { AppTheme } from '../../lib/theme';

export interface HomeTokens {
  screenBg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSub: string;
  textMuted: string;
  shadow: string;
  shadowOpacity: number;
  blueGradient: [string, string];
  blueCtaBg: string;
  blueCtaText: string;
  lavenderGradient: [string, string];
  lavenderBorder: string;
  lavenderTitle: string;
  lavenderSub: string;
  lavenderTrack: string;
  lavenderFill: string;
  lavenderCta: string;
  tealGradient: [string, string];
  tealBorder: string;
  tealSub: string;
  tealCtaBg: string;
  tealCtaText: string;
  gold: string;
}

export function homeTokens(t: AppTheme): HomeTokens {
  const dark = t.dark;
  return {
    screenBg: dark ? '#0B1220' : t.bg,
    surface: dark ? '#121A2B' : t.card,
    surfaceAlt: dark ? '#0F1728' : t.elevated,
    border: dark ? '#22304A' : t.border,
    text: dark ? '#FFFFFF' : t.text,
    textSub: dark ? '#9AA4B2' : t.textSub,
    textMuted: dark ? '#6B7A90' : t.textMuted,
    shadow: dark ? '#000000' : '#0F172A',
    shadowOpacity: dark ? 0.35 : 0.08,
    blueGradient: dark ? ['#0A6BFF', '#1E40AF'] : ['#2563EB', '#1D4ED8'],
    blueCtaBg: '#FFFFFF',
    blueCtaText: dark ? '#0A6BFF' : '#1D4ED8',
    lavenderGradient: ['#F5F1FF', '#E9E0FF'],
    lavenderBorder: '#C4B5FD',
    lavenderTitle: '#4C1D95',
    lavenderSub: '#6D5B9E',
    lavenderTrack: '#E4DBFA',
    lavenderFill: '#7C3AED',
    lavenderCta: '#7C3AED',
    tealGradient: dark ? ['#075B50', '#053B35'] : ['#0F766E', '#115E59'],
    tealBorder: dark ? '#0F766E' : '#0D9488',
    tealSub: '#A7F3D0',
    tealCtaBg: '#D1FAE5',
    tealCtaText: '#065F46',
    gold: '#FBBF24',
  };
}
