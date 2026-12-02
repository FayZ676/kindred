// Voice messages in a conversation: the recorder the composer turns into
// while the member records, and the player shown in a message bubble.
//
// The recorder works like iMessage's: tap the mic and it records, with a live
// waveform; stop to listen back before sending, or send straight away;
// cancel to throw it away.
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
import { CircleButton, PILL_BUTTON_SIZE, PillBar } from '@/components/ui/pill-bar';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  formatDuration,
  MAX_VOICE_MESSAGE_MS,
  resampleLevels,
  VOICE_RECORDING,
  voiceMessageUrl,
} from '@/lib/voice';

// Shorter than this is a slip of the finger, not a message.
const MIN_VOICE_MESSAGE_MS = 1000;
// How often the waveform takes a level while recording.
const LEVEL_INTERVAL_MS = 100;

// `levels` are the loudness, 0–1, every LEVEL_INTERVAL_MS: its waveform.
export type Recording = { uri: string; durationMs: number; levels: number[] };

// Out loud, even with the ring switch on silent, and from the speaker rather
// than the earpiece the session can be left on after recording. Leaves
// allowsRecording alone, so a recording in progress carries on.
function playOutLoud() {
  return setAudioModeAsync({ playsInSilentMode: true, shouldRouteThroughEarpiece: false });
}

// The recorder's level, in decibels, as 0 (silence) to 1 (loud speech).
function toLevel(metering: number | undefined): number {
  if (metering === undefined) return 0;
  return Math.min(1, Math.max(0, (metering + 50) / 40));
}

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
  const [levels, setLevels] = useState<number[]>([]);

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
      setLevels([]);
      setLimitReached(false);
      setPhase('recording');
    } catch (e) {
      await setAudioModeAsync({ allowsRecording: false });
      Alert.alert("Couldn't start recording", e instanceof Error ? e.message : undefined);
    }
  }

  // Stops recording, if it is still going, and returns what was recorded:
  // the recording to send or listen back to.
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
    const recording = { uri: recorder.uri, durationMs, levels };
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

  // A level for the waveform every LEVEL_INTERVAL_MS while recording.
  const capturing = recordingPhase === 'recording' && !limitReached;
  useEffect(() => {
    if (!capturing) return;
    const id = setInterval(() => {
      const level = toLevel(recorder.getStatus().metering);
      setLevels((current) => [...current, level]);
    }, LEVEL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [capturing, recorder]);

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

  return { phase, elapsedMs, levels, recorded, start, finish, discard, reset };
}

function removeFile(uri: string | null) {
  if (!uri) return;
  try {
    new File(uri).delete();
  } catch {
    // Already gone, or in the cache the system clears anyway.
  }
}

// What the composer turns into while recording: cancel, the waveform and
// time, then stop (or, once stopped, play to listen back) and send.
export function VoiceRecorderBar({
  phase,
  elapsedMs,
  levels,
  recorded,
  sending,
  onCancel,
  onStop,
  onSend,
}: {
  phase: 'recording' | 'recorded';
  elapsedMs: number;
  levels: number[];
  recorded: Recording | null;
  sending: boolean;
  onCancel: () => void;
  onStop: () => void;
  onSend: () => void;
}) {
  const theme = useTheme();
  const preview = useAudioPlayer(null);
  const status = useAudioPlayerStatus(preview);
  const recording = phase === 'recording';

  // Load the recording to listen back to once it is stopped.
  const recordedUri = recorded?.uri;
  useEffect(() => {
    if (recordedUri) preview.replace({ uri: recordedUri });
  }, [recordedUri, preview]);

  useEffect(() => {
    if (status.didJustFinish) void preview.seekTo(0);
  }, [status.didJustFinish, preview]);

  async function togglePreview() {
    if (status.playing) {
      preview.pause();
      return;
    }
    await playOutLoud();
    preview.play();
  }

  function send() {
    preview.pause();
    onSend();
  }

  const totalSeconds = status.duration > 0 ? status.duration : elapsedMs / 1000;
  const progress = recording ? 1 : Math.min(1, status.currentTime / totalSeconds);
  const shownMs = !recording && status.currentTime > 0 ? status.currentTime * 1000 : elapsedMs;

  return (
    <PillBar>
      <CircleButton
        icon={{ ios: 'xmark', android: 'close', web: 'close' }}
        label="Cancel voice message"
        onPress={onCancel}
        disabled={sending}
      />
      <View style={styles.middle}>
        <Waveform levels={levels} mode={recording ? 'live' : 'whole'} progress={progress} color={theme.text} />
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={styles.time}
          accessibilityLabel={`${recording ? 'Recording' : 'Recorded'}, ${formatDuration(elapsedMs)}`}>
          {formatDuration(shownMs)}
        </ThemedText>
      </View>
      {recording ? (
        <CircleButton
          icon={{ ios: 'stop.fill', android: 'stop', web: 'stop' }}
          label="Stop recording"
          onPress={onStop}
        />
      ) : (
        <CircleButton
          icon={
            status.playing
              ? { ios: 'pause.fill', android: 'pause', web: 'pause' }
              : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }
          }
          label={status.playing ? 'Pause' : 'Listen back'}
          onPress={togglePreview}
          disabled={sending}
        />
      )}
      <CircleButton
        icon={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }}
        label="Send voice message"
        onPress={send}
        filled
        busy={sending}
      />
    </PillBar>
  );
}

const BAR_WIDTH = 3;
const BAR_GAP = 3;
const MAX_BAR_HEIGHT = 24;

// Dots for silence, taller bars for louder sound, filling the width it is
// given. 'live' shows the latest levels (0–1) arriving from the right;
// 'whole' fits the whole recording in and lights up as far as `progress`
// (0–1) has played.
function Waveform({
  levels,
  mode,
  progress,
  color,
  gap = BAR_GAP,
  maxHeight = MAX_BAR_HEIGHT,
}: {
  levels: number[];
  mode: 'live' | 'whole';
  progress: number;
  color: string;
  gap?: number;
  maxHeight?: number;
}) {
  const [width, setWidth] = useState(0);
  const slots = Math.max(0, Math.floor((width + gap) / (BAR_WIDTH + gap)));

  let shown: number[];
  if (mode === 'live') {
    const latest = levels.slice(-slots);
    shown = [...Array<number>(slots - latest.length).fill(0), ...latest];
  } else {
    shown = resampleLevels(levels, slots);
  }

  return (
    <View
      style={[styles.waveform, { gap, height: maxHeight }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {shown.map((level, i) => (
        <View
          key={i}
          style={{
            width: BAR_WIDTH,
            height: BAR_WIDTH + level * (maxHeight - BAR_WIDTH),
            borderRadius: BAR_WIDTH / 2,
            backgroundColor: color,
            opacity: (i + 1) / slots <= progress ? 1 : 0.35,
          }}
        />
      ))}
    </View>
  );
}

// A voice message in its bubble: play or pause, its waveform lighting up as
// it plays, and the time. The recording is fetched the first time it is
// played. Messages saved without levels show a row of dots.
export function VoiceMessagePlayer({
  path,
  durationMs,
  levels,
  color,
}: {
  path: string;
  durationMs: number;
  // As stored: 0–100.
  levels: number[] | null;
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
    await playOutLoud();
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
      <Waveform
        levels={(levels ?? []).map((level) => level / 100)}
        mode="whole"
        progress={progress}
        color={color}
        gap={2}
        maxHeight={22}
      />
      <ThemedText type="small" style={[styles.time, { color }]}>
        {formatDuration(shownMs)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  middle: {
    flex: 1,
    height: PILL_BUTTON_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.one,
  },
  waveform: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  player: {
    width: 220,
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
  time: {
    minWidth: 36,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
