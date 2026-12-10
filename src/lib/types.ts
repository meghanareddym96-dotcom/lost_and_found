export type ItemType = 'lost' | 'found';
export type ItemStatus = 'open' | 'matched' | 'resolved';
export type MatchStatus = 'pending' | 'claimed' | 'confirmed' | 'rejected';

export interface Profile {
  id: string;
  user_id: string;
  display_name: string;
  phone: string;
  created_at: string;
}

export interface Item {
  id: string;
  user_id: string;
  type: ItemType;
  title: string;
  description: string;
  category: string;
  colors: string[];
  image_url: string | null;
  location_name: string;
  latitude: number | null;
  longitude: number | null;
  incident_date: string;
  incident_time: string;
  status: ItemStatus;
  created_at: string;
}

export interface Match {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  score: number;
  status: MatchStatus;
  claimed_by: string | null;
  verification_answer: string | null;
  claimed_at: string | null;
  confirmed_at: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  link_item_id: string | null;
  read: boolean;
  created_at: string;
}

export interface MatchCandidate {
  match: Match | null;
  other: Item;
  score: number;
}

export const CATEGORIES = [
  'Electronics',
  'Bags & Wallets',
  'Keys',
  'Jewelry',
  'Clothing',
  'Documents',
  'Pets',
  'Sports Equipment',
  'Books',
  'Other',
] as const;

export const COLOR_OPTIONS = [
  'Black',
  'White',
  'Gray',
  'Red',
  'Blue',
  'Green',
  'Yellow',
  'Orange',
  'Purple',
  'Pink',
  'Brown',
  'Silver',
  'Gold',
] as const;
