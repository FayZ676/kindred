// Profile photos: chosen from the library, shrunk to a sensible size, and
// stored privately in the profile-photos bucket under the member's own folder.
// They are shown through short-lived signed URLs, which Storage only issues to
// members allowed to see that profile.
//
// Each photo is stored twice: the photo itself, 1080 px wide, and a 400 px
// thumbnail beside it for lists and small avatars. Both are WebP, about a fifth
// the size of the JPEGs we used to save, which keeps us inside Supabase's free
// download allowance. Photos saved before this are JPEGs with no thumbnail;
// they are shown full size everywhere.
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

const BUCKET = 'profile-photos';
const PHOTO_WIDTH = 1080;
const THUMBNAIL_WIDTH = 400;
const QUALITY = 0.75;
const SIGNED_URL_SECONDS = 60 * 60;

export type PhotoSize = 'full' | 'thumbnail';

// What an expo-image needs to show a stored photo. The cache key is the
// storage path, because signed URLs change every time they are issued: keying
// by the URL would download the same photo again each hour.
export type PhotoSource = { uri: string; cacheKey: string };

// "abc/123-x.webp" → "abc/123-x-thumb.webp". Older JPEG photos have no
// thumbnail, so they stand in for their own.
function thumbnailPath(path: string): string {
  return path.endsWith('.webp') ? path.replace(/\.webp$/, '-thumb.webp') : path;
}

function storedPath(path: string, size: PhotoSize): string {
  return size === 'thumbnail' ? thumbnailPath(path) : path;
}

// Opens the photo library and uploads the chosen photo with its thumbnail.
// Returns the photo's storage path, or null if the member cancelled.
export async function pickAndUploadPhoto(memberId: string): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 5],
    quality: 1,
  });
  if (picked.canceled) return null;

  const asset = picked.assets[0];
  const path = `${memberId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const thumbnail = thumbnailPath(path);
  // Re-encoding also turns HEIC photos into something every device shows.
  const [photoBytes, thumbnailBytes] = await Promise.all([
    encode(asset, PHOTO_WIDTH),
    encode(asset, THUMBNAIL_WIDTH),
  ]);

  const results = await Promise.all([
    supabase.storage.from(BUCKET).upload(path, photoBytes, { contentType: 'image/webp' }),
    supabase.storage.from(BUCKET).upload(thumbnail, thumbnailBytes, { contentType: 'image/webp' }),
  ]);
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    await supabase.storage.from(BUCKET).remove([path, thumbnail]);
    throw failed.error;
  }
  return path;
}

async function encode(asset: ImagePicker.ImagePickerAsset, maxWidth: number): Promise<ArrayBuffer> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > maxWidth) context.resize({ width: maxWidth });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.WEBP, compress: QUALITY });
  return new File(saved.uri).arrayBuffer();
}

// Deletes a photo and its thumbnail.
export async function deletePhoto(path: string) {
  const paths = [...new Set([path, thumbnailPath(path)])];
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}

// Image sources for the given storage paths at the given size, keyed by the
// paths as given.
export function usePhotoSources(paths: string[], size: PhotoSize): Record<string, PhotoSource> {
  const [sources, setSources] = useState<Record<string, PhotoSource>>({});
  const key = paths.join('|');

  useEffect(() => {
    const wanted = key ? key.split('|') : [];
    if (wanted.length === 0) return;
    const byStoredPath = new Map(wanted.map((p) => [storedPath(p, size), p]));
    let current = true;
    supabase.storage
      .from(BUCKET)
      .createSignedUrls([...byStoredPath.keys()], SIGNED_URL_SECONDS)
      .then(({ data }) => {
        if (!current || !data) return;
        const next: Record<string, PhotoSource> = {};
        for (const item of data) {
          const original = item.path ? byStoredPath.get(item.path) : undefined;
          if (original && item.signedUrl) next[original] = { uri: item.signedUrl, cacheKey: item.path! };
        }
        setSources((existing) => ({ ...existing, ...next }));
      });
    return () => {
      current = false;
    };
  }, [key, size]);

  return sources;
}
