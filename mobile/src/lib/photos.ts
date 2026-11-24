// Profile photos: chosen from the library, shrunk to a sensible size, and
// stored privately in the profile-photos bucket under the member's own folder.
// They are shown through short-lived signed URLs, which Storage only issues to
// members allowed to see that profile.
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

const BUCKET = 'profile-photos';
const MAX_WIDTH = 1440;
const SIGNED_URL_SECONDS = 60 * 60;

// Opens the photo library and uploads the chosen photo. Returns its storage
// path, or null if the member cancelled.
export async function pickAndUploadPhoto(memberId: string): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 5],
    quality: 1,
  });
  if (picked.canceled) return null;

  const asset = picked.assets[0];
  // Re-encoding as JPEG also turns HEIC photos into something every device shows.
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WIDTH) context.resize({ width: MAX_WIDTH });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

  const path = `${memberId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const bytes = await new File(saved.uri).arrayBuffer();
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}

export async function deletePhoto(path: string) {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
}

// Signed URLs for the given storage paths, keyed by path.
export function useSignedUrls(paths: string[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = paths.join('|');

  useEffect(() => {
    const wanted = key ? key.split('|') : [];
    if (wanted.length === 0) return;
    let current = true;
    supabase.storage
      .from(BUCKET)
      .createSignedUrls(wanted, SIGNED_URL_SECONDS)
      .then(({ data }) => {
        if (!current || !data) return;
        const next: Record<string, string> = {};
        for (const item of data) {
          if (item.path && item.signedUrl) next[item.path] = item.signedUrl;
        }
        setUrls((existing) => ({ ...existing, ...next }));
      });
    return () => {
      current = false;
    };
  }, [key]);

  return urls;
}
