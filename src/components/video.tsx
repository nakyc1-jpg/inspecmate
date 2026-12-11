// 리포트 워크스루 영상 재생 (expo-video). uri가 없으면(데모) 자리표시 상자를 보여줍니다.
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { StyleSheet, View } from 'react-native';

import { C } from '@/constants/theme';
import type { ReportVideo } from '@/lib/domain';
import { useStore } from '@/lib/store';
import { T } from './ui';

/** 초 → "2:08" */
export const fmtLen = (sec?: number) => {
  const s = Math.max(0, Math.round(sec ?? 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function VideoBox({ video }: { video: ReportVideo }) {
  const { t } = useStore();
  if (!video.uri) {
    return (
      <View style={[styles.box, styles.placeholder]}>
        <T v="title" style={{ color: '#fff' }}>▶</T>
        <T v="small" style={{ color: '#fff' }}>{t('video.demo', { len: fmtLen(video.seconds) })}</T>
      </View>
    );
  }
  return <Player uri={video.uri} />;
}

function Player({ uri }: { uri: string }) {
  const { t } = useStore();
  const player = useVideoPlayer(uri);
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  return (
    <View style={{ gap: 6 }}>
      <VideoView player={player} style={styles.box} nativeControls contentFit="contain" fullscreenOptions={{ enable: true }} />
      {status === 'error' && <T v="xs">{t('video.unavailable')}</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: '#14201C' },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: C.primary },
});
