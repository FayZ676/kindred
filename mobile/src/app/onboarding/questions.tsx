import { AnswersForm } from '@/components/answers-form';

// The last step. Saving completes onboarding; the root layout then moves the
// member into the app.
export default function QuestionsScreen() {
  return <AnswersForm title="A little more about you" submitLabel="Finish" />;
}
