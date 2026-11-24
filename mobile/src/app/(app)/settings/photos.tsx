import { router } from 'expo-router';

import { PhotosForm } from '@/components/photos-form';
import { useOwnProfileChanged } from '@/lib/own-profile';

export default function EditPhotosScreen() {
  const changed = useOwnProfileChanged();
  return (
    <PhotosForm
      title="Your photos"
      subtitle="Changes save as you make them. Your profile photo can be replaced but not removed."
      submitLabel="Done"
      onDone={() => {
        changed();
        router.back();
      }}
    />
  );
}
