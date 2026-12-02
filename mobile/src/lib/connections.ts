// Connections and conversations: the inbox, requests, messages, and the
// actions that change a connection (respond, part ways, block, report).
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import type { Database, Enums, Tables } from '@/lib/database.types';
import { matchesKey } from '@/lib/profiles';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { deleteVoiceMessage, storedLevels, uploadVoiceMessage } from '@/lib/voice';

export type Connection = Database['public']['Functions']['get_connections']['Returns'][number];
// Text (body) or a voice recording (audio_path, audio_duration_ms and, for
// its waveform, audio_levels), never both.
export type Message = Pick<
  Tables<'messages'>,
  'id' | 'created_at' | 'connection_id' | 'sender_id' | 'body' | 'audio_path' | 'audio_duration_ms' | 'audio_levels'
>;
const MESSAGE_COLUMNS = 'id, created_at, connection_id, sender_id, body, audio_path, audio_duration_ms, audio_levels';

export const connectionsKey = ['connections'] as const;
export const messagesKey = (connectionId: string) => ['messages', connectionId] as const;

const MESSAGE_LIMIT = 500;

export function useConnections() {
  return useQuery({
    queryKey: connectionsKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_connections');
      if (error) throw error;
      return data;
    },
  });
}

export function useConnection(connectionId: string) {
  const query = useConnections();
  return { ...query, data: query.data?.find((c) => c.connection_id === connectionId) };
}

// What the header icons show: whether anyone is waiting on a reply to their
// request, and whether any conversation has unread messages.
export function useInboxBadges() {
  const { data } = useConnections();
  return {
    requests: data?.filter((c) => c.status === 'pending' && c.is_incoming).length ?? 0,
    unread: data?.reduce((sum, c) => sum + c.unread, 0) ?? 0,
  };
}

// The newest MESSAGE_LIMIT messages of a conversation, oldest first.
export function useMessages(connectionId: string) {
  return useQuery({
    queryKey: messagesKey(connectionId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('messages')
        .select(MESSAGE_COLUMNS)
        .eq('connection_id', connectionId)
        .order('created_at', { ascending: false })
        .limit(MESSAGE_LIMIT);
      if (error) throw error;
      return data.reverse();
    },
  });
}

function addMessage(queryClient: QueryClient, message: Message) {
  queryClient.setQueryData<Message[]>(messagesKey(message.connection_id), (messages) =>
    messages && !messages.some((m) => m.id === message.id) ? [...messages, message] : messages,
  );
}

export function useSendMessage(connectionId: string) {
  const queryClient = useQueryClient();
  const { session } = useSession();
  return useMutation({
    mutationFn: async (body: string) => {
      const { data, error } = await supabase
        .from('messages')
        .insert({ connection_id: connectionId, sender_id: session!.user.id, body })
        .select(MESSAGE_COLUMNS)
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (message) => {
      addMessage(queryClient, message);
      queryClient.invalidateQueries({ queryKey: connectionsKey });
    },
  });
}

// Uploads a finished recording and sends it as a message.
export function useSendVoiceMessage(connectionId: string) {
  const queryClient = useQueryClient();
  const { session } = useSession();
  return useMutation({
    mutationFn: async (recording: { uri: string; durationMs: number; levels: number[] }) => {
      const senderId = session!.user.id;
      const audioPath = await uploadVoiceMessage(connectionId, senderId, recording.uri);
      const { data, error } = await supabase
        .from('messages')
        .insert({
          connection_id: connectionId,
          sender_id: senderId,
          audio_path: audioPath,
          audio_duration_ms: recording.durationMs,
          audio_levels: storedLevels(recording.levels),
        })
        .select(MESSAGE_COLUMNS)
        .single();
      if (error) {
        await deleteVoiceMessage(audioPath);
        throw error;
      }
      return data;
    },
    onSuccess: (message) => {
      addMessage(queryClient, message);
      queryClient.invalidateQueries({ queryKey: connectionsKey });
    },
  });
}

export async function markRead(queryClient: QueryClient, connectionId: string) {
  const { error } = await supabase.rpc('mark_read', { connection_id: connectionId });
  if (!error) queryClient.invalidateQueries({ queryKey: connectionsKey });
}

// Keeps the inbox and open conversations current while the app is open.
// Realtime applies the same row-level security, so only the member's own
// connections and messages arrive. Mount once, inside the signed-in app.
export function useLiveUpdates() {
  const queryClient = useQueryClient();
  const userId = useSession().session?.user.id;

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`inbox:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        addMessage(queryClient, payload.new as Message);
        queryClient.invalidateQueries({ queryKey: connectionsKey });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'connections' }, () => {
        queryClient.invalidateQueries({ queryKey: connectionsKey });
        queryClient.invalidateQueries({ queryKey: matchesKey });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, userId]);
}

// After any change to a connection, everything that lists connections or
// matches is out of date.
function useInvalidateConnections() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['blocked-members'] });
    queryClient.invalidateQueries({ queryKey: connectionsKey });
    queryClient.invalidateQueries({ queryKey: matchesKey });
    queryClient.invalidateQueries({ queryKey: ['connection-with'] });
  };
}

export function useRespondToRequest() {
  const onSuccess = useInvalidateConnections();
  return useMutation({
    mutationFn: async ({ connectionId, accept }: { connectionId: string; accept: boolean }) => {
      const { error } = await supabase.rpc('respond_to_connection', { connection_id: connectionId, accept });
      if (error) throw error;
    },
    onSuccess,
  });
}

export function usePartWays() {
  const onSuccess = useInvalidateConnections();
  return useMutation({
    mutationFn: async ({ connectionId, note }: { connectionId: string; note: string }) => {
      const { error } = await supabase.rpc('part_ways', { connection_id: connectionId, note });
      if (error) throw error;
    },
    onSuccess,
  });
}

export function useBlock() {
  const onSuccess = useInvalidateConnections();
  const { session } = useSession();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase
        .from('blocks')
        .upsert({ blocker_id: session!.user.id, blocked_id: memberId }, { ignoreDuplicates: true });
      if (error) throw error;
    },
    onSuccess,
  });
}

export const blockedKey = ['blocked-members'] as const;

export function useBlockedMembers() {
  return useQuery({
    queryKey: blockedKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_blocked_members');
      if (error) throw error;
      return data;
    },
  });
}

// Lifting a block lets the two see each other again, and reopens any
// conversation they had.
export function useUnblock() {
  const invalidate = useInvalidateConnections();
  const { session } = useSession();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase
        .from('blocks')
        .delete()
        .eq('blocker_id', session!.user.id)
        .eq('blocked_id', memberId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export type ReportReason = Enums<'report_reason'>;

export function useReport() {
  const onSuccess = useInvalidateConnections();
  return useMutation({
    mutationFn: async (report: {
      memberId: string;
      reason: ReportReason;
      details: string;
      messageId?: string;
    }) => {
      const { error } = await supabase.rpc('report_member', {
        member_id: report.memberId,
        reason: report.reason,
        details: report.details || undefined,
        message_id: report.messageId,
      });
      if (error) throw error;
    },
    onSuccess,
  });
}

export function useConversationStarters() {
  return useQuery({
    queryKey: ['conversation-starters'],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('conversation_starters')
        .select('id, prompt')
        .eq('is_active', true);
      if (error) throw error;
      return data;
    },
  });
}

// "3:42 PM" today, "Mon" this week, otherwise "Nov 3".
export function formatWhen(iso: string, now = new Date()) {
  const date = new Date(iso);
  const days = (now.getTime() - date.getTime()) / 86_400_000;
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  if (days < 6) return date.toLocaleDateString(undefined, { weekday: 'short' });
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
