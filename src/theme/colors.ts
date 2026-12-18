import { Platform } from 'react-native';

export type ThemeMode = 'dark' | 'light';

export type AppColors = {
  background: string; card: string; input: string; primary: string;
  text: string; muted: string; border: string; danger: string; dangerBackground: string;
};

export const darkColors: AppColors = {
  background: '#121110', card: '#1C1A18', input: '#262320', primary: '#E07A5F',
  text: '#F5F2EB', muted: '#A8A29E', border: '#33302D', danger: '#F87171', dangerBackground: '#3A1D1D',
};

export const lightColors: AppColors = {
  background: '#FAF6F0', card: '#FFFFFF', input: '#F1E9DF', primary: '#E07A5F',
  text: '#211D19', muted: '#7A7168', border: '#E5DCCF', danger: '#DC2626', dangerBackground: '#FDE8E8',
};

export const palettes: Record<ThemeMode, AppColors> = { dark: darkColors, light: lightColors };

// Kompatibilitas: halaman lama yang belum dinamis tetap memakai palet gelap.
export const colors = darkColors;

export const fonts = {
  heading: Platform.OS === 'ios' ? 'Georgia' : 'serif',
};