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
export const VOICE_RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
};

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
