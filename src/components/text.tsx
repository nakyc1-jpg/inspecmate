// 앱 전체 글꼴(Inter)을 입히는 Text. react-native의 Text 대신 이걸 import 하세요.
// 직접 지정한 fontFamily(예: 제목용 Poppins)가 있으면 그대로 두고,
// 없으면 fontWeight를 보고 Inter 굵기를 골라요. (안드로이드는 fontWeight만으로는 굵기가 안 바뀌어요)
import { createContext, useContext } from 'react';
import { Platform, Text as RNText, StyleSheet, type TextProps } from 'react-native';

import { F } from '@/constants/theme';

const Nested = createContext(false);

function family(weight: unknown) {
  const w = weight === 'bold' ? 700 : Number(weight ?? 400) || 400;
  return w >= 600 ? F.semibold : w >= 500 ? F.medium : F.regular;
}

export function Text({ style, ...rest }: TextProps) {
  const nested = useContext(Nested);
  const s = StyleSheet.flatten(style) ?? {};
  // 안쪽 Text는 굵기를 따로 줄 때만 글꼴을 바꿔요 (아니면 바깥 글꼴을 물려받음)
  // 웹은 굵기를 남겨 둬야 한글(시스템 글꼴로 대체됨)도 굵게 나와요
  // 웹: 제목(Poppins Bold)도 한글이 굵게 나오도록 굵기를 함께 줘요
  if (Platform.OS === 'web' && s.fontFamily === F.display && s.fontWeight == null) {
    return <Nested.Provider value><RNText {...rest} style={[style, { fontWeight: '700' }]} /></Nested.Provider>;
  }
  const extra = s.fontFamily || (nested && s.fontWeight == null) ? null
    : Platform.OS === 'web' ? { fontFamily: family(s.fontWeight) } : { fontFamily: family(s.fontWeight), fontWeight: 'normal' as const };
  return (
    <Nested.Provider value>
      <RNText {...rest} style={extra ? [style, extra] : style} />
    </Nested.Provider>
  );
}
