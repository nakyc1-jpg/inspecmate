// Inspecto 브랜드 토큰 (inspecto-tokens.json 기준)
// teal = 메인(심볼·버튼·링크), amber = 강조(돋보기·하이라이트에만, 흰 바탕 글자색으로는 쓰지 않음)
export const C = {
  primary: '#0F6B5C',      // teal
  primaryPress: '#0B5248',
  navy: '#0E2A25',         // 어두운 면(상단 헤더·토스트) = tealDark
  navyMuted: '#A9C4BC',    // 어두운 면 위의 보조 글자
  tint: '#E4F0EC',         // teal 옅은 바탕
  bg: '#F6F5F2',           // paper
  surface: '#FFFFFF',
  fg: '#14201C',           // ink
  muted: '#5B6762',        // slate
  line: '#E1DFD9',
  accent: '#F2A93B',       // amber (글자색 금지)
  green: '#1C7A3E',
  greenTint: '#E3F3E8',
  amber: '#8F5B00',        // 경고 글자색 (amber 계열이지만 대비 확보)
  amberTint: '#FDF1DC',
  red: '#B42D2D',
  redTint: '#FDECEC',
  star: '#F2A93B',
} as const;

// 폰트: 제목·로고 Poppins, 나머지 Inter. 이름은 _layout.tsx의 useFonts와 같아야 해요.
export const F = {
  display: 'Poppins_700Bold',
  displayMedium: 'Poppins_500Medium',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
} as const;

export const R = { card: 14, input: 10, pill: 999 } as const;
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
