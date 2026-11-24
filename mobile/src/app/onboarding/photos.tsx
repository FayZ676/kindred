import { router } from 'expo-router';

import { PhotosForm } from '@/components/photos-form';
import { stepRoutes } from '@/lib/onboarding';

export default function PhotosScreen() {
  return (
    <PhotosForm
      title="Add your photos"
      subtitle="A clear photo of your face first. Up to three more if you like."
      submitLabel="Continue"
      onDone={() => router.replace(stepRoutes.answers)}
    />
  );
}
