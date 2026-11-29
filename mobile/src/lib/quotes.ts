// The quote that opens each session. Quotes are curated by the team in the
// quotes table; the app keeps a copy so the quote appears instantly (and
// offline), and steps through them in order so each launch shows the next.
import { supabase } from '@/lib/supabase';

export type Quote = { id: string; body: string; source: string | null };

const QUOTES_KEY = 'kindred.quotes';
const NEXT_KEY = 'kindred.nextQuote';

function cachedQuotes(): Quote[] {
  try {
    const raw = localStorage.getItem(QUOTES_KEY);
    return raw ? (JSON.parse(raw) as Quote[]) : [];
  } catch {
    return [];
  }
}

// Fetches the active quotes and refreshes the copy kept on the device.
async function refreshQuotes(): Promise<Quote[]> {
  const { data, error } = await supabase
    .from('quotes')
    .select('id, body, source')
    .eq('is_active', true)
    .order('id');
  if (error || !data) return cachedQuotes();
  localStorage.setItem(QUOTES_KEY, JSON.stringify(data));
  return data;
}

// The quote for this session, or null if there are none. Uses the copy on
// the device when there is one (refreshing it in the background for next
// time), and waits for the network only on the very first launch.
export async function nextQuote(): Promise<Quote | null> {
  let quotes = cachedQuotes();
  if (quotes.length === 0) quotes = await refreshQuotes();
  else refreshQuotes().catch(() => {});
  if (quotes.length === 0) return null;

  const next = Number(localStorage.getItem(NEXT_KEY) ?? 0) || 0;
  localStorage.setItem(NEXT_KEY, String(next + 1));
  return quotes[next % quotes.length];
}

// Long enough to read it unhurried: a base plus time per character, within limits.
export function readingTimeMs(quote: Quote) {
  return Math.min(8000, Math.max(3500, 2000 + quote.body.length * 45));
}

// Straight apostrophes as typeset ones: ‘ opening a word (‘Abdu’l-Bahá),
// ’ everywhere else (Bahá’u’lláh).
export function typeset(text: string) {
  return text.replace(/(^|[\s(—–-])'/g, '$1‘').replace(/'/g, '’');
}

// Who said it, without the book: "‘Abdu’l-Bahá, Selections from…" → "‘Abdu’l-Bahá".
export function author(source: string) {
  return typeset(source.split(',')[0].trim());
}
