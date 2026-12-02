// Voice messages in a conversation: the recorder the composer swaps in while
// the member records, and the player shown in a message bubble.
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration, MAX_VOICE_MESSAGE_MS, VOICE_RECORDING, voiceMessageUrl } from '@/lib/voice';

// Shorter than this is a slip of the finger, not a message.
const MIN_VOICE_MESSAGE_MS = 1000;

export type Recording = { uri: string; durationMs: number };

// Recording runs from start() until finish() or discard(). It stops by itself
// at the length limit and waits, as 'recorded', to be sent or discarded.
export function useVoiceRecorder() {
  const [limitReached, setLimitReached] = useState(false);
  const recorder = useAudioRecorder(VOICE_RECORDING, (status) => {
    if (status.isFinished) setLimitReached(true);
  });
  const state = useAudioRecorderState(recorder, 250);
  const [recordingPhase, setPhase] = useState<'idle' | 'recording' | 'recorded'>('idle');
  const phase = recordingPhase === 'recording' && limitReached ? 'recorded' : recordingPhase;
  const [recorded, setRecorded] = useState<Recording | null>(null);

  async function start() {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Microphone access is off',
        'To send voice messages, allow Kindred to use the microphone in Settings.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record({ forDuration: MAX_VOICE_MESSAGE_MS / 1000 });
      setRecorded(null);
      setLimitReached(false);
      setPhase('recording');
    } catch (e) {
      await setAudioModeAsync({ allowsRecording: false });
      Alert.alert("Couldn't start recording", e instanceof Error ? e.message : undefined);
    }
  }

  // Stops recording, if it is still going, and returns what was recorded:
  // the recording to send.
  async function finish(): Promise<Recording | null> {
    if (recordingPhase !== 'recording') return recorded;
    const durationMs = limitReached
      ? MAX_VOICE_MESSAGE_MS
      : Math.min(Math.round(recorder.currentTime * 1000), MAX_VOICE_MESSAGE_MS);
    if (!limitReached) await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    if (!recorder.uri || durationMs < MIN_VOICE_MESSAGE_MS) {
      removeFile(recorder.uri);
      setPhase('idle');
      return null;
    }
    const recording = { uri: recorder.uri, durationMs };
    setRecorded(recording);
    setPhase('recorded');
    return recording;
  }

  async function discard() {
    if (recordingPhase === 'recording') {
      if (!limitReached) await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      removeFile(recorder.uri);
    } else {
      removeFile(recorded?.uri ?? null);
    }
    setRecorded(null);
    setPhase('idle');
  }

  // After a recording is sent.
  function reset(sent: Recording) {
    removeFile(sent.uri);
    setRecorded(null);
    setPhase('idle');
  }

  const elapsedMs =
    recordingPhase === 'recorded'
      ? (recorded?.durationMs ?? 0)
      : limitReached
        ? MAX_VOICE_MESSAGE_MS
        : state.durationMillis;

  // Leaving the conversation mid-recording throws the recording away (the
  // recorder is released with the screen); hand the audio session back too.
  useEffect(() => {
    if (recordingPhase !== 'recording') return;
    return () => {
      void setAudioModeAsync({ allowsRecording: false });
    };
  }, [recordingPhase]);

  return { phase, elapsedMs, start, finish, discard, reset };
}

function removeFile(uri: string | null) {
  if (!uri) return;
  try {
    new File(uri).delete();
  } catch {
    // Already gone, or in the cache the system clears anyway.
  }
}

// What the composer shows while recording: discard on the left, then the
// running time and Send.
export function VoiceRecorderBar({
  phase,
  elapsedMs,
  sending,
  onDiscard,
  onSend,
}: {
  phase: 'recording' | 'recorded';
  elapsedMs: number;
  sending: boolean;
  onDiscard: () => void;
  onSend: () => void;
}) {
  const theme = useTheme();
  const border = { borderColor: theme.backgroundSelected };
  const recording = phase === 'recording';
  return (
    <View style={styles.recorderRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Discard voice message"
        onPress={onDiscard}
        disabled={sending}
        style={[styles.squareButton, border]}>
        <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} tintColor={theme.danger} size={22} />
      </Pressable>
      <View style={[styles.recorderBox, border]}>
        <View style={[styles.dot, { backgroundColor: recording ? theme.danger : theme.textSecondary }]} />
        <ThemedText
          type="smallBold"
          style={styles.elapsed}
          accessibilityLabel={`${recording ? 'Recording' : 'Recorded'}, ${formatDuration(elapsedMs)}`}>
          {formatDuration(elapsedMs)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex} numberOfLines={1}>
          {recording ? 'Recording…' : 'Ready to send'}
        </ThemedText>
        <Pressable accessibilityRole="button" onPress={onSend} disabled={sending} hitSlop={8}>
          <ThemedText type="smallBold">{sending ? 'Sending…' : 'Send'}</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

// A voice message in its bubble: play or pause, how far through, and the time.
// The recording is fetched the first time it is played.
export function VoiceMessagePlayer({
  path,
  durationMs,
  color,
}: {
  path: string;
  durationMs: number;
  // The bubble's text color.
  color: string;
}) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Back to the start when it ends, ready to play again.
  useEffect(() => {
    if (status.didJustFinish) void player.seekTo(0);
  }, [status.didJustFinish, player]);

  async function toggle() {
    if (status.playing) {
      player.pause();
      return;
    }
    // Out loud, even with the ring switch on silent, and from the speaker
    // rather than the earpiece the session can be left on after recording.
    // Leaves allowsRecording alone, so a recording in progress carries on.
    await setAudioModeAsync({ playsInSilentMode: true, shouldRouteThroughEarpiece: false });
    if (!loaded) {
      setLoading(true);
      try {
        player.replace({ uri: await voiceMessageUrl(path) });
        setLoaded(true);
      } catch (e) {
        Alert.alert("Couldn't play this voice message", e instanceof Error ? e.message : undefined);
        return;
      } finally {
        setLoading(false);
      }
    }
    player.play();
  }

  const totalSeconds = status.duration > 0 ? status.duration : durationMs / 1000;
  const progress = loaded ? Math.min(1, status.currentTime / totalSeconds) : 0;
  const started = loaded && status.currentTime > 0;
  const shownMs = started ? status.currentTime * 1000 : durationMs;
  const busy = loading || (status.playing && status.isBuffering);

  return (
    <View style={styles.player}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          status.playing ? 'Pause voice message' : `Play voice message, ${formatDuration(durationMs)}`
        }
        onPress={toggle}
        hitSlop={8}
        style={styles.playButton}>
        {busy ? (
          <ActivityIndicator color={color} />
        ) : (
          <SymbolView
            name={
              status.playing
                ? { ios: 'pause.fill', android: 'pause', web: 'pause' }
                : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }
            }
            tintColor={color}
            size={22}
          />
        )}
      </Pressable>
      <View style={styles.track}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: 0.3 }]} />
        <View style={[styles.trackFill, { backgroundColor: color, width: `${progress * 100}%` }]} />
      </View>
      <ThemedText type="small" style={[styles.time, { color }]}>
        {formatDuration(shownMs)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  recorderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  squareButton: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recorderBox: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderRadius: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  elapsed: {
    fontVariant: ['tabular-nums'],
  },
  player: {
    width: 200,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  playButton: {
    width: 28,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    flex: 1,
    height: 3,
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
  },
  time: {
    minWidth: 36,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
