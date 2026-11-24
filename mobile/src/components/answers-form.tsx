import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { Enums, Tables } from '@/lib/database.types';
import { useMember } from '@/lib/member';
import { MIN_ANSWERS } from '@/lib/onboarding';
import { supabase } from '@/lib/supabase';

type Question = Pick<Tables<'questions'>, 'id' | 'prompt' | 'category'>;

const CATEGORY_TITLES: Record<Enums<'question_category'>, string> = {
  faith: 'Faith',
  family: 'Family',
  life_goals: 'Life goals',
  partnership: 'Partnership',
};

type AnswersFormProps = {
  title: string;
  // Defaults to the finish label once enough questions are answered.
  submitLabel: string;
  onSaved?: () => void;
};

// "About you" and answers to the questions, at least MIN_ANSWERS of them.
// Onboarding's last step and the settings editor both use it.
export function AnswersForm({ title, submitLabel, onSaved }: AnswersFormProps) {
  const { profile, refresh } = useMember();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [about, setAbout] = useState(profile?.about ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const profileId = profile?.id;

  useEffect(() => {
    if (!profileId) return;
    let current = true;
    Promise.all([
      supabase.from('questions').select('id, prompt, category').eq('is_active', true).order('sort_order'),
      supabase.from('profile_answers').select('question_id, answer').eq('profile_id', profileId),
    ]).then(([q, a]) => {
      if (!current) return;
      if (q.error || a.error) {
        setError((q.error ?? a.error)!.message);
        return;
      }
      setQuestions(q.data);
      setAnswers(Object.fromEntries(a.data.map((row) => [row.question_id, row.answer])));
    });
    return () => {
      current = false;
    };
  }, [profileId]);

  const answered = Object.values(answers).filter((a) => a.trim()).length;

  async function finish() {
    if (!profile || answered < MIN_ANSWERS) return;
    setSaving(true);
    setError(null);
    const rows = Object.entries(answers)
      .filter(([, answer]) => answer.trim())
      .map(([question_id, answer]) => ({ profile_id: profile.id, question_id, answer: answer.trim() }));
    const cleared = Object.keys(answers).filter((id) => !answers[id].trim());
    const [saved, removed, updated] = await Promise.all([
      supabase.from('profile_answers').upsert(rows),
      supabase.from('profile_answers').delete().eq('profile_id', profile.id).in('question_id', cleared),
      supabase.from('profiles').update({ about: about.trim() }).eq('id', profile.id),
    ]);
    const failure = saved.error ?? removed.error ?? updated.error;
    if (failure) {
      setSaving(false);
      setError(failure.message);
      return;
    }
    // In onboarding this completes it, and the app takes over.
    await refresh();
    setSaving(false);
    onSaved?.();
  }

  if (!questions) {
    return (
      <FormScreen title={title} error={error} footer={null}>
        {!error && <ActivityIndicator />}
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={title}
      subtitle={`Answer at least ${MIN_ANSWERS} questions. These help others know your heart.`}
      error={error}
      footer={
        <Button
          title={answered < MIN_ANSWERS ? `Answer ${MIN_ANSWERS - answered} more` : submitLabel}
          onPress={finish}
          disabled={answered < MIN_ANSWERS}
          loading={saving}
        />
      }>
      <View style={styles.question}>
        <ThemedText type="smallBold">About you (optional)</ThemedText>
        <TextField
          accessibilityLabel="About you"
          placeholder="A few words about who you are"
          value={about}
          onChangeText={setAbout}
          multiline
          maxLength={1000}
          style={styles.multiline}
        />
      </View>

      {questions.map((question, i) => (
        <View key={question.id} style={styles.question}>
          {question.category !== questions[i - 1]?.category && (
            <ThemedText type="small" themeColor="textSecondary" style={styles.category}>
              {CATEGORY_TITLES[question.category]}
            </ThemedText>
          )}
          <ThemedText type="smallBold">{question.prompt}</ThemedText>
          <TextField
            accessibilityLabel={question.prompt}
            placeholder="Your answer"
            value={answers[question.id] ?? ''}
            onChangeText={(text) => setAnswers((a) => ({ ...a, [question.id]: text }))}
            multiline
            maxLength={1000}
            style={styles.multiline}
          />
        </View>
      ))}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  question: {
    gap: Spacing.two,
  },
  category: {
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: Spacing.two,
  },
  multiline: {
    minHeight: 96,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    textAlignVertical: 'top',
    fontSize: 16,
  },
});
