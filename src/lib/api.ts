import { supabase } from './supabase';
import type { Item, ItemType, Match, Notification, Profile } from './types';

function message(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(message(error));
  return data;
}

export async function updateProfile(userId: string, patch: { display_name?: string; phone?: string }): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('user_id', userId);
  if (error) throw new Error(message(error));
}

export interface ListItemsFilters {
  type?: ItemType;
  category?: string;
  search?: string;
}

export async function listItems(filters: ListItemsFilters = {}): Promise<Item[]> {
  let query = supabase
    .from('items')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);
  if (filters.type) query = query.eq('type', filters.type);
  if (filters.category) query = query.eq('category', filters.category);
  if (filters.search) {
    const term = filters.search.replace(/[%,]/g, '');
    if (term) query = query.or(`title.ilike.%${term}%,location_name.ilike.%${term}%`);
  }
  const { data, error } = await query;
  if (error) throw new Error(message(error));
  return data ?? [];
}

export async function listMyItems(userId: string): Promise<Item[]> {
  const { data, error } = await supabase
    .from('items')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(message(error));
  return data ?? [];
}

export async function getItem(id: string): Promise<Item | null> {
  const { data, error } = await supabase.from('items').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(message(error));
  return data;
}

export async function createItem(draft: Omit<Item, 'id' | 'created_at' | 'status'>): Promise<Item> {
  const { data, error } = await supabase.from('items').insert(draft).select().single();
  if (error) throw new Error(message(error));
  return data;
}

export async function updateItemStatus(id: string, status: Item['status']): Promise<void> {
  const { error } = await supabase.from('items').update({ status }).eq('id', id);
  if (error) throw new Error(message(error));
}

export async function deleteItem(id: string): Promise<void> {
  const { error } = await supabase.from('items').delete().eq('id', id);
  if (error) throw new Error(message(error));
}

export async function uploadItemPhoto(userId: string, itemId: string, blob: Blob): Promise<string> {
  const path = `${userId}/${itemId}.jpg`;
  const { error } = await supabase.storage
    .from('item-photos')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error(message(error));
  const { data } = supabase.storage.from('item-photos').getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function listMatchesForItems(itemIds: string[]): Promise<Match[]> {
  if (itemIds.length === 0) return [];
  const { data, error } = await supabase
    .from('matches')
    .select('*')
    .or(`lost_item_id=in.(${itemIds.join(',')}),found_item_id=in.(${itemIds.join(',')})`)
    .order('created_at', { ascending: false });
  if (error) throw new Error(message(error));
  return data ?? [];
}

/** Insert candidate matches (deduped) for a newly created lost or found item. */
export async function insertMatches(pairs: { lost_item_id: string; found_item_id: string; score: number }[]): Promise<void> {
  if (pairs.length === 0) return;
  const { error } = await supabase.from('matches').insert(pairs);
  if (error) throw new Error(message(error));
}

export async function claimMatch(matchId: string, userId: string, verificationAnswer: string): Promise<void> {
  const { error } = await supabase
    .from('matches')
    .update({
      status: 'claimed',
      claimed_by: userId,
      verification_answer: verificationAnswer.slice(0, 500),
      claimed_at: new Date().toISOString(),
    })
    .eq('id', matchId)
    .eq('status', 'pending');
  if (error) throw new Error(message(error));
}

export async function resolveMatch(matchId: string, status: 'confirmed' | 'rejected'): Promise<void> {
  const { error } = await supabase
    .from('matches')
    .update({ status, confirmed_at: new Date().toISOString() })
    .eq('id', matchId);
  if (error) throw new Error(message(error));
}

export async function listNotifications(userId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(message(error));
  return data ?? [];
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ read: true }).eq('id', id);
  if (error) throw new Error(message(error));
}
