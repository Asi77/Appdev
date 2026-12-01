/**
 * Scan Buddy design system. Flat: white cards on a soft sage page, depth from surface contrast
 * rather than shadows. Heavy display headlines, crisp ink outlines on inputs, 24pt radii.
 * One brand colour (forest green); status colours are kept separate from it.
 */
export const ink = {
  ink: '#13241B', // primary text (green-black, 16:1 on paper)
  inkSoft: '#4F5650', // secondary text (7.2:1 on paper, 6.2:1 on page)
  paper: '#FFFFFF',
  page: '#EBEFEA', // soft sage page behind white cards
  brand: '#1B6B45', // forest green: primary buttons, scan button, selected states (white text 6.5:1)
  tint: '#D9EEDF', // soft green wells, pills and selected rows
  tintDeep: '#2E9E5E', // progress fills (decorative, 3.4:1)
  rule: '#DFE5DF', // dividers only
  control: '#7F9087', // borders of inputs, chips and options (3.4:1 on paper)
  frost: 'rgba(255,255,255,0.72)',

  // Verdict. Strong colours are for bars and dots; text sits on the soft tint in ink.
  fits: '#17663A', // also used for "better" text (7.0:1)
  avoid: '#B3261E', // also used for warnings and errors (6.5:1)
  barGood: '#3DBE6E',
  barOk: '#5B8DEF',
  barWatch: '#F5A524',
  barAvoid: '#E5533D',
  goodSoft: '#DDF3E4',
  okSoft: '#E3EAFB',
  watchSoft: '#FFF0CC',
  avoidSoft: '#FBE1DD',

  // UK front-of-pack traffic lights.
  lightGreen: '#3DBE6E',
  lightAmber: '#F5A524',
  lightRed: '#E5533D',
  lightNone: '#E7E4EE',
};

export const fonts = {
  light: 'Archivo_300Light',
  heavy: 'Archivo_900Black', // big headlines only
  display: 'Archivo_600SemiBold',
  body: 'Archivo_400Regular',
  bodyMedium: 'Archivo_500Medium',
  bodyBold: 'Archivo_700Bold',
};

/** Cards are flat: the white-on-sage contrast is the elevation. Kept as a token so it's one switch. */
export const shadow = {} as const;

/** Only for things that float over content: the bottom nav and floating action buttons. */
export const lift = {
  shadowColor: '#0E1A12',
  shadowOpacity: 0.14,
  shadowRadius: 20,
  shadowOffset: { width: 0, height: 8 },
  elevation: 6,
} as const;
