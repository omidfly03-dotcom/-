export type ColorThemeId = 'emerald' | 'sapphire' | 'rosegold' | 'champagne';

export interface ColorThemePreset {
  id: ColorThemeId;
  label: string;
  subtitle: string;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchBg: string;
  darkSwatchBg: string;
}

export const COLOR_THEMES: ColorThemePreset[] = [
  {
    id: 'emerald',
    label: 'زمرد و زر سلطنتی',
    subtitle: 'مدرن ۲۰۲۶ · زمردی عمیق + طلایی',
    swatchPrimary: '#0f766e',
    swatchSecondary: '#d97706',
    swatchBg: '#eef5f3',
    darkSwatchBg: '#071413',
  },
  {
    id: 'sapphire',
    label: 'لاجوردی و طلا',
    subtitle: 'فین‌تک لوکس · آبی ایرانی + کهربایی',
    swatchPrimary: '#1d4ed8',
    swatchSecondary: '#e59a1a',
    swatchBg: '#eef2fb',
    darkSwatchBg: '#081021',
  },
  {
    id: 'rosegold',
    label: 'رزگلد و شرابی',
    subtitle: 'بوتیک جواهر · ارغوانی + برنز طلایی',
    swatchPrimary: '#be185d',
    swatchSecondary: '#c9823c',
    swatchBg: '#faf0f4',
    darkSwatchBg: '#160912',
  },
  {
    id: 'champagne',
    label: 'شامپاینی کلاسیک',
    subtitle: 'اصیل · طلای مات + ابسیدین',
    swatchPrimary: '#b45309',
    swatchSecondary: '#334155',
    swatchBg: '#f6f3ee',
    darkSwatchBg: '#0b0d12',
  },
];

export const DEFAULT_COLOR_THEME: ColorThemeId = 'emerald';
