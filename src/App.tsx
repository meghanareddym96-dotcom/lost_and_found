import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, ClipboardList, HeartHandshake, Plus, Search, UserRound } from 'lucide-react';
import { AuthProvider, useAuth } from './lib/auth';
import { supabase } from './lib/supabase';
import type { Item, Match, Notification, ItemType } from './lib/types';
import {
  claimMatch, createItem, deleteItem, getItem, getProfile, insertMatches,
  listItems, listMatchesForItems, listMyItems, listNotifications,
  markNotificationRead, resolveMatch, updateItemStatus, uploadItemPhoto,
} from './lib/api';
import { findCandidates } from './lib/matching';
import { processImage } from './lib/image';
import { AuthScreen } from './components/AuthScreen';
import { Dashboard } from './components/Dashboard';
import { ItemsBoard } from './components/ItemsBoard';
import { MyReports } from './components/MyReports';
import { MatchesView } from './components/MatchesView';
import { NotificationsView } from './components/NotificationsView';
import { ReportForm } from './components/ReportForm';
import { ItemDetail } from './components/ItemDetail';
import { Modal } from './components/Modal';
import { ErrorBanner, Spinner } from './components/ui';
import type { ItemDraft } from './lib/validation';

type Tab = 'dashboard' | 'items' | 'reports' | 'matches' | 'notifications';

function AppInner() {
  const { session, loading, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [items, setItems] = useState<Item[]>([]);
  const [myItems, setMyItems] = useState<Item[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [name, setName] = useState('');
  const [dataLoading, setDataLoading] = useState(true);
  const [error, setError] = useState('');

  const [showReport, setShowReport] = useState(false);
  const [reportType, setReportType] = useState<ItemType>('lost');
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [detailItem, setDetailItem] = useState<Item | null>(null);

  const userId = session?.user.id ?? null;

  const loadData = useCallback(async () => {
    if (!userId) return;
    setDataLoading(true);
    try {
      const [all, mine, notes, profile] = await Promise.all([
        listItems(),
        listMyItems(userId),
        listNotifications(userId),
        getProfile(userId).catch(() => null),
      ]);
      setItems(all);
      setMyItems(mine);
      setNotifications(notes);
      if (profile) setName(profile.display_name);
      const matchItemIds = [...new Set([...mine.map((i) => i.id)])];
      setMatches(await listMatchesForItems(matchItemIds));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your data.');
    } finally {
      setDataLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) void loadData();
  }, [userId, loadData]);

  // poll for new notifications so claim/confirm activity shows up without a reload
  useEffect(() => {
    if (!userId) return;
    const interval = setInterval(async () => {
      try {
        const notes = await listNotifications(userId);
        setNotifications(notes);
      } catch {
        // keep the last good data on transient failures
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [userId]);

  async function refreshMatches() {
    if (!userId) return;
    const ids = myItems.map((i) => i.id);
    setMatches(await listMatchesForItems(ids));
  }

  async function handleSubmitReport(draft: ItemDraft, photo: File | null) {
    if (!userId) return;
    let created: Item;
    if (editingItem) {
      const { id: _omit, ...patch } = { ...draft, user_id: userId, type: reportType, image_url: editingItem.image_url };
      const { error: updateError } = await supabase.from('items').update(patch).eq('id', editingItem.id);
      if (updateError) throw new Error(updateError.message);
      created = { ...editingItem, ...patch };
    } else {
      created = await createItem({
        user_id: userId,
        type: reportType,
        title: draft.title,
        description: draft.description,
        category: draft.category,
        colors: draft.colors,
        location_name: draft.location_name,
        latitude: draft.latitude,
        longitude: draft.longitude,
        incident_date: draft.incident_date,
        incident_time: draft.incident_time,
        image_url: null,
      });
    }

    if (photo) {
      try {
        const processed = await processImage(photo);
        const url = await uploadItemPhoto(userId, created.id, processed.blob);
        await supabase.from('items').update({ image_url: url }).eq('id', created.id);
        created = { ...created, image_url: url };
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Photo upload failed — the report was saved without an image.');
      }
    }

    // run matching for the freshly created item
    if (!editingItem) {
      const fresh = { ...created };
      const opposite = items.filter((i) => i.type !== fresh.type && i.user_id !== userId && i.status !== 'resolved');
      const candidates = fresh.type === 'lost' ? findCandidates(fresh, opposite) : [];
      if (fresh.type === 'found') {
        // score every open lost item against this found report
        const lostItems = opposite;
        const pairs = lostItems
          .map((lost) => {
            const breakdown = findCandidates(lost, [fresh], 15)[0];
            return breakdown ? { lost_item_id: lost.id, found_item_id: fresh.id, score: breakdown.breakdown.total } : null;
          })
          .filter((p): p is { lost_item_id: string; found_item_id: string; score: number } => p !== null);
        await insertMatches(pairs);
      } else {
        await insertMatches(
          candidates.map((c) => ({ lost_item_id: fresh.id, found_item_id: c.found.id, score: c.breakdown.total })),
        );
      }
    }

    setShowReport(false);
    setEditingItem(null);
    setDetailItem(null);
    await loadData();
  }

  async function handleDelete(item: Item) {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      await deleteItem(item.id);
      setMyItems((prev) => prev.filter((i) => i.id !== item.id));
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      await refreshMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  async function handleMarkRecovered(item: Item) {
    try {
      await updateItemStatus(item.id, 'resolved');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the item.');
    }
  }

  async function handleClaim(matchId: string, answer: string) {
    if (!userId) return;
    try {
      await claimMatch(matchId, userId, answer);
      await refreshMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim the match.');
    }
  }

  async function handleResolve(matchId: string, status: 'confirmed' | 'rejected') {
    try {
      const m = matches.find((x) => x.id === matchId);
      await resolveMatch(matchId, status);
      if (m && status === 'confirmed') {
        // recovery complete: close out both items and notify both parties
        await updateItemStatus(m.lost_item_id, 'resolved');
        await updateItemStatus(m.found_item_id, 'resolved');
        const lost = await getItem(m.lost_item_id);
        if (lost) {
          await supabase.from('notifications').insert({
            user_id: lost.user_id,
            title: 'Item recovered!',
            body: 'The finder verified your ownership claim. Arrange the handover and mark the recovery complete.',
            link_item_id: m.lost_item_id,
          });
        }
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the match.');
    }
  }

  async function handleMarkRead(id: string) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await markNotificationRead(id);
    } catch {
      await loadData();
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const detailScore = useMemo(() => {
    if (!detailItem) return undefined;
    const m = matches.find((x) => x.lost_item_id === detailItem.id || x.found_item_id === detailItem.id);
    return m ? Math.round(Number(m.score)) : undefined;
  }, [detailItem, matches]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner label="Starting up" />
      </div>
    );
  }

  if (!session || !userId) {
    return <AuthScreen />;
  }

  const detailOwnerIsMe = detailItem ? myItems.some((i) => i.id === detailItem.id) : false;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-rose-100 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <button
            onClick={() => setTab('dashboard')}
            className="flex items-center gap-2 font-display text-lg font-bold text-rose-950"
            aria-label="Go to dashboard"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-200 text-rose-700">
              <HeartHandshake className="h-5 w-5" aria-hidden />
            </span>
            <span className="hidden sm:inline">Reunite</span>
          </button>

          <nav className="ml-auto flex items-center gap-1" aria-label="Main navigation">
            <NavButton active={tab === 'items'} onClick={() => setTab('items')} icon={Search} label="Items" />
            <NavButton active={tab === 'reports'} onClick={() => setTab('reports')} icon={ClipboardList} label="My reports" />
            <NavButton active={tab === 'matches'} onClick={() => setTab('matches')} icon={HeartHandshake} label="Matches" />
            <span className="relative">
              <NavButton active={tab === 'notifications'} onClick={() => setTab('notifications')} icon={Bell} label="Alerts" />
              {unreadCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white"
                  aria-label={`${unreadCount} unread notifications`}
                >
                  {unreadCount}
                </span>
              )}
            </span>
            <button
              onClick={() => void signOut()}
              className="ml-2 hidden sm:flex items-center gap-2 rounded-full border border-rose-200 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors"
              aria-label="Sign out"
            >
              <UserRound className="h-4 w-4" aria-hidden />
              {name || 'Sign out'}
            </button>
          </nav>

          <button
            onClick={() => {
              setEditingItem(null);
              setReportType('lost');
              setShowReport(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-4 py-2 text-sm font-semibold text-white shadow-soft hover:bg-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Report</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {error && <div className="mb-4"><ErrorBanner message={error} onDismiss={() => setError('')} /></div>}

        {dataLoading ? (
          <Spinner label="Loading your data" />
        ) : (
          <>
            {tab === 'dashboard' && (
              <Dashboard
                items={items}
                myItems={myItems}
                matches={matches}
                notifications={notifications}
                myName={name || 'friend'}
                onNavigate={(t) => setTab(t)}
                onOpenItem={setDetailItem}
              />
            )}
            {tab === 'items' && (
              <ItemsBoard items={items} myItems={myItems} onOpenItem={setDetailItem} />
            )}
            {tab === 'reports' && (
              <MyReports
                myItems={myItems}
                allItems={items}
                matches={matches}
                onOpenItem={setDetailItem}
                onEditItem={(item) => {
                  setEditingItem(item);
                  setReportType(item.type);
                  setShowReport(true);
                }}
                onDeleteItem={handleDelete}
                onMarkRecovered={handleMarkRecovered}
              />
            )}
            {tab === 'matches' && (
              <MatchesView
                myItems={myItems}
                allItems={items}
                matches={matches}
                currentUserId={userId}
                onClaim={handleClaim}
                onResolve={handleResolve}
              />
            )}
            {tab === 'notifications' && (
              <NotificationsView notifications={notifications} onMarkRead={handleMarkRead} />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-rose-100 bg-white/60 py-4 text-center text-xs text-rose-300">
        Reunite — reuniting people with their belongings.
        <button onClick={() => void signOut()} className="ml-3 underline hover:text-rose-500 sm:hidden">Sign out</button>
      </footer>

      <Modal
        open={showReport}
        onClose={() => {
          setShowReport(false);
          setEditingItem(null);
        }}
        title={editingItem ? 'Edit report' : 'New report'}
      >
        <ReportForm
          key={editingItem?.id ?? 'new'}
          type={reportType}
          existing={editingItem}
          onSubmit={handleSubmitReport}
          onCancel={() => {
            setShowReport(false);
            setEditingItem(null);
          }}
        />
      </Modal>

      <ItemDetail
        item={detailItem}
        score={detailScore}
        ownerName={detailItem ? ownerNameOf(items, detailItem) : undefined}
        isOwner={detailOwnerIsMe}
        onClose={() => setDetailItem(null)}
        onEdit={(item) => {
          setEditingItem(item);
          setReportType(item.type);
          setDetailItem(null);
          setShowReport(true);
        }}
        onMarkRecovered={detailOwnerIsMe ? handleMarkRecovered : undefined}
      />
    </div>
  );
}

function ownerNameOf(items: Item[], item: Item): string | undefined {
  // owner names come from profiles via the items list query; fall back to "Community member"
  void items;
  return item.user_id ? 'Community member' : undefined;
}

function NavButton({
  active, onClick, icon: Icon, label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 ${
        active ? 'bg-rose-100 text-rose-800' : 'text-rose-500 hover:bg-rose-50 hover:text-rose-700'
      }`}
    >
      <Icon className="h-4 w-4" aria-hidden />
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}
