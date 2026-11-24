// What the member enters across the about-you, location and preferences
// screens. A profile needs all of it at once, so it is held here until the
// last of those screens creates the profile.
import { createContext, use, useState, type PropsWithChildren } from 'react';

import type { Enums } from '@/lib/database.types';

export type Draft = {
  name: string;
  birthday: Date | null;
  gender: Enums<'gender'> | null;
  // Rounded before it is stored; see the location screen.
  latitude: number | null;
  longitude: number | null;
  placeName: string | null;
};

const empty: Draft = {
  name: '',
  birthday: null,
  gender: null,
  latitude: null,
  longitude: null,
  placeName: null,
};

type DraftContextValue = { draft: Draft; update: (changes: Partial<Draft>) => void };

const DraftContext = createContext<DraftContextValue>({ draft: empty, update: () => {} });

export function DraftProvider({ children }: PropsWithChildren) {
  const [draft, setDraft] = useState(empty);
  const update = (changes: Partial<Draft>) => setDraft((d) => ({ ...d, ...changes }));
  return <DraftContext value={{ draft, update }}>{children}</DraftContext>;
}

export function useDraft() {
  return use(DraftContext);
}

export function ageOn(birthday: Date, today = new Date()): number {
  const age = today.getFullYear() - birthday.getFullYear();
  const hadBirthday =
    today.getMonth() > birthday.getMonth() ||
    (today.getMonth() === birthday.getMonth() && today.getDate() >= birthday.getDate());
  return hadBirthday ? age : age - 1;
}

// A calendar date as Postgres expects it, in the member's own time zone.
export function toDateString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
