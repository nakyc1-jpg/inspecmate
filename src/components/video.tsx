// 리포트 워크스루 영상 재생 (expo-video). uri가 없으면(데모) 자리표시 상자를 보여줍니다.
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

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
  // key: 주소가 바뀌면(업로드 후 서버 주소, 새로 고친 링크) 플레이어를 새로 만듭니다.
  // 같은 플레이어에서 주소만 바꾸면 expo-video(웹)가 바로 재생해 버리고, 아이폰 Safari에선 전체 화면으로 열려요.
  return <Player key={video.uri} uri={video.uri} seconds={video.seconds} />;
}

/**
 * 자동 재생 없음 (2026-12-18 YC): 처음엔 ▶ 버튼만 보이고, 눌러야 그 자리에서 재생돼요.
 * 전체 화면은 재생 중 컨트롤의 전체 화면 버튼으로만.
 */
function Player({ uri, seconds }: { uri: string; seconds?: number }) {
  const { t } = useStore();
  const [started, setStarted] = useState(false);
  const player = useVideoPlayer(uri, p => { p.loop = false; });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  // 누르기 전에는 혹시 재생이 시작돼도 바로 멈춤
  useEffect(() => {
    if (started) return;
    const sub = player.addListener('playingChange', ({ isPlaying }) => { if (isPlaying) player.pause(); });
    return () => sub.remove();
  }, [player, started]);
  const start = () => {
    setStarted(true);
    player.play(); // 누른 순간에 바로 재생해야 휴대폰 브라우저가 막지 않아요
  };
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.box}>
        <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls={started} contentFit="contain"
          fullscreenOptions={{ enable: true }} playsInline allowsPictureInPicture={false} />
        {!started && (
          <Pressable onPress={start} accessibilityRole="button" accessibilityLabel={t('video.tapPlay', { len: fmtLen(seconds) })}
            style={[StyleSheet.absoluteFill, styles.cover]}>
            <View style={styles.playBtn}><T v="title" style={{ color: '#fff', fontSize: 22, marginLeft: 3 }}>▶</T></View>
            <T v="small" style={{ color: '#fff', fontWeight: '600' }}>{t('video.tapPlay', { len: fmtLen(seconds) })}</T>
          </Pressable>
        )}
      </View>
      {status === 'error' && <T v="xs">{t('video.unavailable')}</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: '#14201C' },
  cover: { alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(14,42,37,0.55)' },
  playBtn: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: C.primary },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: C.primary },
});
