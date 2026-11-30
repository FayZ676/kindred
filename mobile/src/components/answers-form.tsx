import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { FormScreen } from "@/components/form-screen";
import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
import { Choices } from "@/components/ui/choices";
import { TextField } from "@/components/ui/text-field";
import { Spacing, Type } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { Enums, Tables } from "@/lib/database.types";
import { useMember } from "@/lib/member";
import { MIN_ANSWERS } from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";

type Question = Pick<Tables<"questions">, "id" | "prompt" | "category">;
type Category = Enums<"question_category">;

const CATEGORY_TITLES: Record<Category, string> = {
  faith: "Faith",
  family: "Family",
  life_goals: "Life goals",
  partnership: "Partnership",
};

const TOPICS: readonly { value: Category | "all"; label: string }[] = [
  { value: "all", label: "All" },
  ...(Object.keys(CATEGORY_TITLES) as Category[]).map((value) => ({
    value,
    label: CATEGORY_TITLES[value],
  })),
];

type AnswersFormProps = {
  title: string;
  // Defaults to the finish label once enough questions are answered.
  submitLabel: string;
  onSaved?: () => void;
};

// "About you" and answers to the questions, at least MIN_ANSWERS of them.
// The questions are a list to browse, narrowed by topic; tapping one opens a
// box to answer it. Onboarding's last step and the settings editor both use it.
export function AnswersForm({ title, submitLabel, onSaved }: AnswersFormProps) {
  const { profile, refresh } = useMember();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [about, setAbout] = useState(profile?.about ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [topic, setTopic] = useState<Category | "all">("all");
  const [editing, setEditing] = useState<string | null>(null);

  const profileId = profile?.id;

  useEffect(() => {
    if (!profileId) return;
    let current = true;
    Promise.all([
      supabase
        .from("questions")
        .select("id, prompt, category")
        .eq("is_active", true)
        .order("sort_order"),
      supabase
        .from("profile_answers")
        .select("question_id, answer")
        .eq("profile_id", profileId),
    ]).then(([q, a]) => {
      if (!current) return;
      if (q.error || a.error) {
        setError((q.error ?? a.error)!.message);
        return;
      }
      setQuestions(q.data);
      setAnswers(
        Object.fromEntries(a.data.map((row) => [row.question_id, row.answer])),
      );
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
      .map(([question_id, answer]) => ({
        profile_id: profile.id,
        question_id,
        answer: answer.trim(),
      }));
    const cleared = Object.keys(answers).filter((id) => !answers[id].trim());
    const [saved, removed, updated] = await Promise.all([
      supabase.from("profile_answers").upsert(rows),
      supabase
        .from("profile_answers")
        .delete()
        .eq("profile_id", profile.id)
        .in("question_id", cleared),
      supabase
        .from("profiles")
        .update({ about: about.trim() })
        .eq("id", profile.id),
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
      subtitle={`Pick at least ${MIN_ANSWERS} questions to answer. These help others know your heart.`}
      error={error}
      footer={
        <Button
          title={
            answered < MIN_ANSWERS
              ? `Answer ${MIN_ANSWERS - answered} more`
              : submitLabel
          }
          onPress={finish}
          disabled={answered < MIN_ANSWERS}
          loading={saving}
        />
      }
    >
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

      <View style={styles.question}>
        <Choices
          options={TOPICS}
          selected={topic}
          onSelect={setTopic}
          accessibilityLabel="Topic"
        />
        <View>
          {questions
            .filter((q) => topic === "all" || q.category === topic)
            .map((question) => (
              <QuestionRow
                key={question.id}
                question={question}
                showCategory={topic === "all"}
                answer={answers[question.id] ?? ""}
                open={editing === question.id}
                onToggle={() =>
                  setEditing((id) => (id === question.id ? null : question.id))
                }
                onChange={(text) =>
                  setAnswers((a) => ({ ...a, [question.id]: text }))
                }
              />
            ))}
        </View>
      </View>
    </FormScreen>
  );
}

type QuestionRowProps = {
  question: Question;
  showCategory: boolean;
  answer: string;
  open: boolean;
  onToggle: () => void;
  onChange: (text: string) => void;
};

// One question: its prompt and, once answered, the answer beneath it. Tapping
// opens the answer box in place; tapping again closes it.
function QuestionRow({
  question,
  showCategory,
  answer,
  open,
  onToggle,
  onChange,
}: QuestionRowProps) {
  const theme = useTheme();
  const answered = answer.trim().length > 0;

  return (
    <View style={[styles.row, { borderBottomColor: theme.backgroundSelected }]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={
          answered ? "Edit your answer" : "Answer this question"
        }
        style={({ pressed }) => [
          styles.rowHeader,
          { opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <View style={styles.rowText}>
          {showCategory && (
            <ThemedText type="small" themeColor="textSecondary">
              {CATEGORY_TITLES[question.category]}
            </ThemedText>
          )}
          <ThemedText type="smallBold">{question.prompt}</ThemedText>
          {answered && !open && (
            <ThemedText
              type="small"
              themeColor="textSecondary"
              numberOfLines={2}
              style={styles.preview}
            >
              {answer.trim()}
            </ThemedText>
          )}
        </View>
        <SymbolView
          name={
            answered
              ? {
                  ios: "checkmark.circle.fill",
                  android: "check_circle",
                  web: "check_circle",
                }
              : { ios: "plus.circle", android: "add_circle", web: "add_circle" }
          }
          tintColor={answered ? theme.text : theme.textSecondary}
          size={22}
        />
      </Pressable>
      {open && (
        <TextField
          accessibilityLabel={question.prompt}
          placeholder="Your answer"
          value={answer}
          onChangeText={onChange}
          autoFocus
          multiline
          maxLength={1000}
          style={styles.multiline}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: Spacing.three,
    gap: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
  },
  rowText: {
    flex: 1,
    gap: Spacing.one,
  },
  preview: {
    fontFamily: Type.italic,
  },
  question: {
    gap: Spacing.two,
  },
  multiline: {
    minHeight: 96,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    textAlignVertical: "top",
    fontSize: 16,
  },
});
