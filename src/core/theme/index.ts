export interface Theme {
  dark: boolean;
  colors: {
    background: string;
    /** Navy for buttons, cards and fields. */
    surface: string;
    /** Lighter navy for pressed and raised surfaces. */
    raised: string;
    text: string;
    textMuted: string;
    /** Main actions (red). */
    primary: string;
    onPrimary: string;
    /** Dim red for disabled main actions. */
    primaryDim: string;
    /** Highlights: today, selection, dots, graph lines (teal). */
    accent: string;
    onAccent: string;
    /** Dim teal for disabled and subtle highlights. */
    accentDim: string;
    /** Borders are off in the night theme (transparent). */
    border: string;
    /** Faint lines that must stay visible: chart grid, page dots, empty checkboxes. */
    subtle: string;
    danger: string;
    /** Dims the screen behind dialogs. */
    backdrop: string;
    /** Darker wells inside a card: number inputs, the selected tab of a quiet segment. */
    well: string;
    /** Very dark red and teal tints for badges and the next-time card. */
    primaryTint: string;
    accentTint: string;
  };
  spacing: (n: number) => number;
  /** Corner radii: sm for small cells, md for buttons, cards and fields, lg for dialogs. */
  radius: { sm: number; md: number; lg: number; pill: number };
  /** Height of every standard button. */
  buttonHeight: number;
  /** Minimum tap target; the logging screen uses larger ones. */
  minTouch: number;
}

/** Font family names, as registered by useFonts in App.tsx. */
export const fonts = {
  logo: 'ChangaOne_400Regular',
  regular: 'InstrumentSans_400Regular',
  semibold: 'InstrumentSans_600SemiBold',
  bold: 'InstrumentSans_700Bold',
} as const;

/**
 * Android ignores fontWeight for custom fonts, so each weight is its own family.
 * Maps a fontWeight to the matching Instrument Sans family.
 */
export function fontFamilyFor(weight: string | number | undefined): string {
  const w = Number(weight === 'bold' ? 700 : (weight ?? 400));
  if (w >= 700) return fonts.bold;
  if (w >= 600) return fonts.semibold;
  return fonts.regular;
}

const spacing = (n: number) => n * 4;

/**
 * "Soft navy": a calm, low-saturation blue runs through the background, surfaces,
 * muted text and lines. Cards step up in lightness rather than in blue, so they lift
 * off the page and saturation is kept for the red and teal accents.
 * (The splash and icon background, #0C0C1D in app.json, is the near-identical old ink.)
 */
const palette = {
  ink: '#0B0C18',
  navy: '#1C1F3B',
  navyRaised: '#282C4F',
  line: '#373B62',
  mist: '#B2B5D6',
  white: '#F3F3FC',
  red: '#EB424B',
  redDim: '#793437',
  redSoft: '#F76E75',
  teal: '#2AB1CF',
  tealDim: '#2E606B',
  onTeal: '#080921',
};

export const darkTheme: Theme = {
  dark: true,
  colors: {
    background: palette.ink,
    surface: palette.navy,
    raised: palette.navyRaised,
    text: palette.white,
    textMuted: palette.mist,
    primary: palette.red,
    onPrimary: palette.white,
    primaryDim: palette.redDim,
    accent: palette.teal,
    onAccent: palette.onTeal,
    accentDim: palette.tealDim,
    border: 'transparent',
    subtle: palette.line,
    danger: palette.redSoft,
    backdrop: 'rgba(11, 12, 24, 0.82)',
    well: palette.ink,
    primaryTint: '#24141F',
    accentTint: '#143044',
  },
  spacing,
  radius: { sm: 10, md: 16, lg: 22, pill: 999 },
  buttonHeight: 54,
  minTouch: 48,
};

/** Strongr has one look for now: the night theme. */
export function useTheme(): Theme {
  return darkTheme;
}
