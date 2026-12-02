// Voice messages: recorded in the chat composer, stored privately in the
// voice-messages bucket under <connection id>/<sender id>/, and played back
// through short-lived signed URLs that Storage only issues to the two members
// of the conversation.
import { RecordingPresets, type RecordingOptions } from 'expo-audio';
import { File } from 'expo-file-system';

import { supabase } from '@/lib/supabase';

const BUCKET = 'voice-messages';
const SIGNED_URL_SECONDS = 60 * 60;

// Matches the database's limit on audio_duration_ms.
export const MAX_VOICE_MESSAGE_MS = 2 * 60 * 1000;

// Mono AAC at 64 kbps: clear for speech, about half a megabyte a minute.
// Metering gives the live level the recorder's waveform draws.
export const VOICE_RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
  isMeteringEnabled: true,
};

// How many loudness levels a voice message keeps for its waveform: enough
// for any bubble, and small (the database allows up to 64).
export const WAVEFORM_SAMPLES = 48;

// `levels` squeezed or stretched to `count`, each the loudest level in its
// share, so short bursts of sound still show.
export function resampleLevels(levels: number[], count: number): number[] {
  if (levels.length === 0) return Array<number>(count).fill(0);
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * levels.length) / count);
    const to = Math.max(from + 1, Math.floor(((i + 1) * levels.length) / count));
    return Math.max(...levels.slice(from, to));
  });
}

// A recording's levels (0–1) as the database stores them: WAVEFORM_SAMPLES
// whole numbers from 0 to 100.
export function storedLevels(levels: number[]): number[] | null {
  if (levels.length === 0) return null;
  return resampleLevels(levels, WAVEFORM_SAMPLES).map((level) => Math.round(level * 100));
}

// Uploads a recording and returns its storage path.
export async function uploadVoiceMessage(connectionId: string, senderId: string, uri: string): Promise<string> {
  const path = `${connectionId}/${senderId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.m4a`;
  const bytes = await new File(uri).arrayBuffer();
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: 'audio/mp4' });
  if (error) throw error;
  return path;
}

export async function deleteVoiceMessage(path: string) {
  await supabase.storage.from(BUCKET).remove([path]);
}

export async function voiceMessageUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
}

// "0:07", "1:42".
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
