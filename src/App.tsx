import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation, m } from 'motion/react';
import {
  Compass,
  CornersOut,
  GearSix,
  Hash,
  Keyboard,
  ShareNetwork,
  SquaresFour,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import { AppMode, AppMood, PersistedWorkspaceV2 } from './types';
import { useDisplayMode } from './hooks/useDisplayMode';
import { WorkspaceProvider, useWorkspace } from './store/workspaceStore';
import { ToastProvider, useToast } from './components/ui/ToastProvider';
import ConfirmDialog from './components/ui/ConfirmDialog';
import ShortcutsModal from './components/ui/ShortcutsModal';
import DashboardView from './components/DashboardView';
import SettingsDrawer from './components/SettingsDrawer';
import { STORAGE_KEYS } from './storageKeys';
import { buildShareUrl, parseShareHash } from './lib/shareLink';
import { copyToClipboard } from './utils';

const WheelView = lazy(() => import('./components/WheelView'));
const NumberView = lazy(() => import('./components/NumberView'));
const GroupView = lazy(() => import('./components/GroupView'));

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}

const NAV_ITEMS: Array<{ mode: AppMode; label: string; Icon: typeof SquaresFour }> = [
  { mode: 'dashboard', label: 'Dashboard', Icon: SquaresFour },
  { mode: 'wheel', label: 'Wheel', Icon: Compass },
  { mode: 'number', label: 'Number', Icon: Hash },
  { mode: 'group', label: 'Group', Icon: UsersThree },
];

function ViewFallback() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 animate-pulse" aria-busy="true">
      <div className="lg:col-span-4 space-y-4">
        <div className="h-32 rounded-xl bg-surface-container border border-white/[0.05]" />
        <div className="h-64 rounded-xl bg-surface-container border border-white/[0.05]" />
      </div>
      <div className="lg:col-span-8 h-[520px] rounded-2xl bg-surface-container-low border border-white/[0.06]" />
    </div>
  );
}

function AppContent() {
  const { workspace, dispatch, exportJson, importJson } = useWorkspace();
  const { notify } = useToast();

  const [mode, setMode] = useState<AppMode>(() => {
    const shared = parseShareHash(window.location.hash);
    if (shared?.contestants && shared.contestants.length > 0) return 'wheel';
    if (shared?.groupRegistry) return 'group';
    return 'dashboard';
  });
  const [showSettings, setShowSettings] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const hasOverlay = showSettings || showShortcuts || confirmState !== null;
  const { toggleDisplayMode, isDisplayMode } = useDisplayMode({ suspendEscape: hasOverlay });

  const lastWinner = workspace.winnerHistory[0];

  const restoreWithUndo = useCallback(
    (snapshot: PersistedWorkspaceV2, message: string) => {
      notify(message, {
        tone: 'info',
        action: {
          label: 'Undo',
          onClick: () => {
            dispatch({ type: 'RESTORE_SNAPSHOT', snapshot });
            notify('Changes undone.', { tone: 'success', durationMs: 2200 });
          },
        },
      });
    },
    [dispatch, notify]
  );

  useEffect(() => {
    const shared = parseShareHash(window.location.hash);
    if (!shared) return;
    dispatch({ type: 'LOAD_SHARED_SETUP', payload: shared });
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    notify('Loaded shared setup from link.', { tone: 'success' });
  }, [dispatch, notify]);

  // Sync Occasion Mood CSS variables & browser theme-color
  useEffect(() => {
    const mood = workspace.settings.mood ?? 'noir';
    document.documentElement.dataset.mood = mood;
    const themeColor =
      mood === 'daylight' ? '#f8f5ef' : mood === 'festive' ? '#1c070a' : '#090909';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', themeColor);
  }, [workspace.settings.mood]);

  const handleSetMood = (mood: AppMood) => {
    dispatch({
      type: 'UPDATE_SETTINGS',
      settings: { ...workspace.settings, mood },
    });
  };

  const handleUpdateEventTitle = (eventTitle: string) => {
    dispatch({
      type: 'UPDATE_SETTINGS',
      settings: { ...workspace.settings, eventTitle },
    });
  };

  const handleShareSetup = async () => {
    const url = buildShareUrl(window.location.href, {
      mood: workspace.settings.mood,
      eventTitle: workspace.settings.eventTitle,
      contestants: workspace.contestants,
      prizes: workspace.prizes,
      groupRegistry: workspace.groupDraft.registryText,
      groupNames: workspace.groupDraft.groupNamesText,
    });
    if (await copyToClipboard(url)) {
      notify('Shareable setup link copied.', { tone: 'success' });
    } else {
      notify('Could not copy link to clipboard.', { tone: 'error' });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleDisplayMode();
      } else if (e.key === '1') {
        setMode('dashboard');
      } else if (e.key === '2') {
        setMode('wheel');
      } else if (e.key === '3') {
        setMode('number');
      } else if (e.key === '4') {
        setMode('group');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleDisplayMode]);

  const requestClearActivities = () => {
    const snapshot = workspace;
    setConfirmState({
      title: 'Clear recent activity?',
      description: 'This removes all entries from the dashboard activity feed.',
      confirmLabel: 'Clear feed',
      destructive: true,
      onConfirm: () => {
        dispatch({ type: 'CLEAR_ACTIVITIES' });
        setConfirmState(null);
        restoreWithUndo(snapshot, 'Activity feed cleared.');
      },
    });
  };

  const requestClearContestants = () => {
    const snapshot = workspace;
    setConfirmState({
      title: 'Clear all contestants?',
      description: `Remove all ${workspace.contestants.length} contestants from the wheel?`,
      confirmLabel: 'Clear all',
      destructive: true,
      onConfirm: () => {
        dispatch({ type: 'CLEAR_CONTESTANTS' });
        setConfirmState(null);
        restoreWithUndo(snapshot, 'All wheel contestants removed.');
      },
    });
  };

  const requestClearNumberHistory = () => {
    const snapshot = workspace;
    setConfirmState({
      title: 'Clear number history?',
      description: 'Clears all saved batches and resets the excluded drawn-number pool.',
      confirmLabel: 'Clear history',
      destructive: true,
      onConfirm: () => {
        dispatch({ type: 'CLEAR_NUMBER_HISTORY' });
        setConfirmState(null);
        restoreWithUndo(snapshot, 'Number batches and drawn pool cleared.');
      },
    });
  };

  const requestClearAllHistory = () => {
    const snapshot = workspace;
    setConfirmState({
      title: 'Clear session logs?',
      description: 'Clears winner history, saved number batches, and recent activities.',
      confirmLabel: 'Clear logs',
      destructive: true,
      onConfirm: () => {
        dispatch({ type: 'CLEAR_ALL_HISTORY' });
        setConfirmState(null);
        setShowSettings(false);
        restoreWithUndo(snapshot, 'Session logs cleared.');
      },
    });
  };

  const requestResetAll = () => {
    const snapshot = workspace;
    setConfirmState({
      title: 'Reset entire workspace?',
      description:
        'Resets all contestants, rosters, groups, batches, logs, and settings back to defaults.',
      confirmLabel: 'Reset everything',
      destructive: true,
      onConfirm: () => {
        dispatch({ type: 'RESET_ALL' });
        Object.values(STORAGE_KEYS).forEach((key) => {
          try {
            localStorage.removeItem(key);
          } catch {
            // ignore
          }
        });
        setConfirmState(null);
        setShowSettings(false);
        setMode('dashboard');
        restoreWithUndo(snapshot, 'Workspace reset to defaults.');
      },
    });
  };

  const handleExportBackup = () => {
    const json = exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lucky-draw-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('Workspace backup exported.', { tone: 'success' });
  };

  const handleImportBackup = async (file: File) => {
    const text = await file.text();
    const result = importJson(text);
    if (result.ok) {
      notify('Workspace backup imported.', { tone: 'success' });
      setShowSettings(false);
    } else {
      notify(result.error ?? 'Import failed.', { tone: 'error' });
    }
  };

  return (
    <div className="app-shell min-h-[100dvh] bg-background text-on-surface font-sans pb-24 md:pb-14 relative">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-on-primary focus:text-xs focus:font-semibold"
      >
        Skip to content
      </a>

      {/* Minimal Gallery Masthead */}
      <header className="fixed top-0 inset-x-0 z-40 h-16 editorial-header backdrop-blur-md">
        <div className="max-w-[1380px] mx-auto h-full px-6 md:px-10 flex justify-between items-center gap-6">
          <button
            type="button"
            onClick={() => setMode('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-secondary px-1"
          >
            <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
            <span className="text-xs font-headline font-extrabold tracking-[0.18em] uppercase text-on-surface">
              Lucky Draw
            </span>
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8">
            {NAV_ITEMS.map(({ mode: itemMode, label }, idx) => {
              const active = mode === itemMode;
              return (
                <button
                  key={itemMode}
                  type="button"
                  onClick={() => setMode(itemMode)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-5 text-xs font-mono uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                    active ? 'text-on-surface font-semibold' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="text-[10px] text-on-surface-variant/45 mr-1.5">0{idx + 1}</span>
                  {label}
                  {active && (
                    <m.span
                      layoutId="nav-active-line"
                      transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-secondary"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-4">
            {/* 1-Click Occasion Mood Switcher */}
            <div
              role="group"
              aria-label="Occasion mood"
              className="hidden sm:flex items-center gap-1.5 pr-3 border-r editorial-divider"
            >
              {(
                [
                  { id: 'noir', label: 'Editorial Noir', dot: '#18181b', ring: '#ff4d2e' },
                  { id: 'festive', label: 'Festive Gala', dot: '#8f1d24', ring: '#f5c451' },
                  { id: 'daylight', label: 'Daylight Team', dot: '#f8f5ef', ring: '#f05236' },
                ] as const
              ).map((mItem) => {
                const active = workspace.settings.mood === mItem.id;
                return (
                  <button
                    key={mItem.id}
                    type="button"
                    onClick={() => handleSetMood(mItem.id)}
                    aria-label={`Switch mood to ${mItem.label}`}
                    aria-pressed={active}
                    title={mItem.label}
                    className={`w-5 h-5 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                      active ? 'scale-110 ring-2 ring-secondary ring-offset-2 ring-offset-background' : 'opacity-65 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: mItem.dot, border: `1.5px solid ${mItem.ring}` }}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void handleShareSetup()}
              className="text-xs font-mono uppercase tracking-[0.14em] text-on-surface-variant hover:text-secondary transition-colors cursor-pointer inline-flex items-center gap-1.5"
              title="Copy shareable setup link"
              aria-label="Share setup link"
            >
              <ShareNetwork size={15} weight="regular" aria-hidden="true" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              className="text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer p-1"
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard size={16} weight="regular" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={toggleDisplayMode}
              className="text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer p-1"
              title="Display Mode (F)"
              aria-label="Toggle display mode"
            >
              <CornersOut size={16} weight="regular" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`transition-colors cursor-pointer p-1 ${
                showSettings ? 'text-secondary' : 'text-on-surface-variant hover:text-on-surface'
              }`}
              aria-label="Settings"
              aria-haspopup="dialog"
              aria-expanded={showSettings}
            >
              <GearSix
                size={16}
                weight="regular"
                className={`transition-transform duration-300 ${showSettings ? 'rotate-45' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="pt-20 md:pt-24 px-6 md:px-10 max-w-[1380px] mx-auto">
        <AnimatePresence mode="wait">
          {mode === 'dashboard' && (
            <DashboardView
              key="dashboard"
              onNavigate={setMode}
              activities={workspace.activities}
              lastWinnerName={lastWinner?.name}
              lastWinnerTimestamp={lastWinner?.timestamp ?? null}
              contestantCount={workspace.contestants.length}
              rosterCount={workspace.rosters.length}
              totalSpins={workspace.totalSpins}
              batchCount={workspace.numberBatches.length}
              onClearActivities={requestClearActivities}
            />
          )}
          {mode === 'wheel' && (
            <Suspense key="wheel" fallback={<ViewFallback />}>
              <WheelView
                contestants={workspace.contestants}
                prizes={workspace.prizes}
                winnerHistory={workspace.winnerHistory}
                totalSpins={workspace.totalSpins}
                rosters={workspace.rosters}
                settings={workspace.settings}
                onAddContestant={(name, weight) =>
                  dispatch({ type: 'ADD_CONTESTANT', name, weight })
                }
                onAddContestants={(entries) => dispatch({ type: 'ADD_CONTESTANTS', entries })}
                onUpdateWeight={(id, weight) =>
                  dispatch({ type: 'UPDATE_CONTESTANT_WEIGHT', id, weight })
                }
                onToggleAbsent={(id) => dispatch({ type: 'TOGGLE_CONTESTANT_ABSENT', id })}
                onRestoreEliminated={() => {
                  dispatch({ type: 'RESTORE_ELIMINATED' });
                  notify('Restored all drawn winners back onto the wheel.', { tone: 'success' });
                }}
                onDeleteContestant={(id) => dispatch({ type: 'DELETE_CONTESTANT', id })}
                onClearContestants={requestClearContestants}
                onReplaceContestants={(names, rosterName) => {
                  dispatch({ type: 'REPLACE_CONTESTANTS', names });
                  notify(`Loaded "${rosterName}" onto the wheel.`, { tone: 'success' });
                }}
                onAddPrize={(title, quantity) => dispatch({ type: 'ADD_PRIZE', title, quantity })}
                onDeletePrize={(id) => dispatch({ type: 'DELETE_PRIZE', id })}
                onResetPrizes={() => dispatch({ type: 'RESET_PRIZE_PROGRESS' })}
                onSaveRoster={(name, members) => {
                  dispatch({ type: 'SAVE_ROSTER', name, members });
                  notify(`Saved roster "${name}".`, { tone: 'success' });
                }}
                onDeleteRoster={(id) => dispatch({ type: 'DELETE_ROSTER', id })}
                onRecordWin={(params) => dispatch({ type: 'RECORD_WHEEL_WIN', ...params })}
                onToggleRemoveWinner={(checked) =>
                  dispatch({
                    type: 'UPDATE_SETTINGS',
                    settings: { ...workspace.settings, removeWinnerAfterDraw: checked },
                  })
                }
                onUpdateEventTitle={handleUpdateEventTitle}
              />
            </Suspense>
          )}
          {mode === 'number' && (
            <Suspense key="number" fallback={<ViewFallback />}>
              <NumberView
                batches={workspace.numberBatches}
                drawnNumbers={workspace.drawnNumbers}
                settings={workspace.settings}
                onAddBatch={(batch) => dispatch({ type: 'ADD_NUMBER_BATCH', batch })}
                onDeleteBatch={(id) => dispatch({ type: 'DELETE_NUMBER_BATCH', id })}
                onAddDrawnNumbers={(numbers) => dispatch({ type: 'ADD_DRAWN_NUMBERS', numbers })}
                onClearDrawnNumbers={() => {
                  dispatch({ type: 'CLEAR_DRAWN_NUMBERS' });
                  notify('Drawn number pool reset.', { tone: 'info' });
                }}
                onClearHistory={requestClearNumberHistory}
                onAddActivity={(activity) => dispatch({ type: 'ADD_ACTIVITY', activity })}
                onUpdateEventTitle={handleUpdateEventTitle}
              />
            </Suspense>
          )}
          {mode === 'group' && (
            <Suspense key="group" fallback={<ViewFallback />}>
              <GroupView
                groups={workspace.groups}
                draft={workspace.groupDraft}
                rosters={workspace.rosters}
                wheelContestants={workspace.contestants}
                settings={workspace.settings}
                onSetGroups={(groups) => dispatch({ type: 'SET_GROUPS', groups })}
                onUpdateDraft={(patch) => dispatch({ type: 'UPDATE_GROUP_DRAFT', patch })}
                onTogglePinMember={(groupId, memberName) =>
                  dispatch({ type: 'TOGGLE_PIN_GROUP_MEMBER', groupId, memberName })
                }
                onMoveMember={(fromGroupId, memberIndex, toGroupId) =>
                  dispatch({
                    type: 'MOVE_GROUP_MEMBER',
                    fromGroupId,
                    memberIndex,
                    toGroupId,
                  })
                }
                onSaveRoster={(name, members) => {
                  dispatch({ type: 'SAVE_ROSTER', name, members });
                  notify(`Saved roster "${name}".`, { tone: 'success' });
                }}
                onDeleteRoster={(id) => dispatch({ type: 'DELETE_ROSTER', id })}
                onAddActivity={(activity) => dispatch({ type: 'ADD_ACTIVITY', activity })}
                onNotify={(message, tone) => notify(message, { tone })}
                onUpdateEventTitle={handleUpdateEventTitle}
              />
            </Suspense>
          )}
        </AnimatePresence>
      </main>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 flex justify-around items-center px-3 py-2 bg-surface-container/95 backdrop-blur-xl z-40 border-t border-white/[0.08]"
      >
        {NAV_ITEMS.map(({ mode: itemMode, label, Icon }) => {
          const active = mode === itemMode;
          return (
            <button
              key={itemMode}
              type="button"
              onClick={() => setMode(itemMode)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Icon size={18} weight={active ? 'bold' : 'regular'} aria-hidden="true" />
              <span className="text-[10px] font-medium mt-0.5">{label}</span>
            </button>
          );
        })}
      </nav>

      {isDisplayMode && (
        <button
          type="button"
          onClick={toggleDisplayMode}
          className="fixed top-4 right-4 z-[70] flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container/90 backdrop-blur-md border border-white/[0.12] text-on-surface text-xs font-medium opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
          aria-label="Exit display mode"
        >
          <X size={14} weight="bold" aria-hidden="true" />
          Exit
        </button>
      )}

      <SettingsDrawer
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        settings={workspace.settings}
        onSettingsChange={(settings) => dispatch({ type: 'UPDATE_SETTINGS', settings })}
        onRequestResetAll={requestResetAll}
        onRequestClearHistory={requestClearAllHistory}
        onExportBackup={handleExportBackup}
        onImportBackup={(file) => void handleImportBackup(file)}
      />

      <ShortcutsModal isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />

      <ConfirmDialog
        isOpen={confirmState !== null}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <WorkspaceProvider>
          <ToastProvider>
            <AppContent />
          </ToastProvider>
        </WorkspaceProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
