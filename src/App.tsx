import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import {
  Dices,
  Hash,
  Keyboard,
  LayoutDashboard,
  Maximize2,
  Settings as SettingsIcon,
  Share2,
  Users,
  X,
} from 'lucide-react';
import { AppMode, PersistedWorkspaceV2 } from './types';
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

const NAV_ITEMS: Array<{ mode: AppMode; label: string; Icon: typeof LayoutDashboard }> = [
  { mode: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { mode: 'wheel', label: 'Wheel', Icon: Dices },
  { mode: 'number', label: 'Number', Icon: Hash },
  { mode: 'group', label: 'Group', Icon: Users },
];

function ViewFallback() {
  return (
    <div className="min-h-[420px] flex items-center justify-center">
      <div className="w-8 h-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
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

  // Load shared setup from URL hash (#s=...) on initial open (Maya — Event MC)
  useEffect(() => {
    const shared = parseShareHash(window.location.hash);
    if (!shared) return;
    dispatch({ type: 'LOAD_SHARED_SETUP', payload: shared });
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    notify('Loaded shared setup from link.', { tone: 'success' });
  }, [dispatch, notify]);

  const handleShareSetup = async () => {
    const url = buildShareUrl(window.location.href, {
      contestants: workspace.contestants,
      prizes: workspace.prizes,
      groupRegistry: workspace.groupDraft.registryText,
      groupNames: workspace.groupDraft.groupNamesText,
    });
    if (await copyToClipboard(url)) {
      notify('Shareable setup link copied — open on any projector or laptop.', { tone: 'success' });
    } else {
      notify('Could not copy link to clipboard.', { tone: 'error' });
    }
  };

  // Global keyboard shortcuts (1-4 navigation, F display mode, ? shortcuts)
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
      title: 'Clear Recent Activity?',
      description: 'This removes all entries from the dashboard activity feed.',
      confirmLabel: 'Clear Feed',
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
      title: 'Clear All Contestants?',
      description: `Remove all ${workspace.contestants.length} contestants from the wheel?`,
      confirmLabel: 'Clear All',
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
      title: 'Clear Number History?',
      description: 'Clears all saved batches and resets the excluded drawn-number pool.',
      confirmLabel: 'Clear History',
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
      title: 'Clear Session Logs?',
      description: 'Clears winner history, saved number batches, and recent activities.',
      confirmLabel: 'Clear Logs',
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
      title: 'Reset Entire Workspace?',
      description:
        'Resets all contestants, rosters, groups, batches, logs, and settings back to factory defaults.',
      confirmLabel: 'Reset Everything',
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
    <div className="min-h-[100dvh] bg-background text-on-surface font-sans pb-24 md:pb-12 relative">
      <header className="fixed top-0 w-full z-40 bg-[#0f0f10]/92 backdrop-blur-md border-b border-white/[0.08] h-16">
        <div className="max-w-7xl mx-auto h-full px-5 flex justify-between items-center gap-4">
          <button
            type="button"
            onClick={() => setMode('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded px-1"
          >
            <span
              className="w-2.5 h-2.5 rounded-full bg-secondary shadow-[0_0_8px_rgba(232,82,46,0.85)]"
              aria-hidden="true"
            />
            <span className="text-base font-extrabold tracking-tight text-on-surface font-headline">
              LUCKY DRAW
            </span>
            <span className="hidden sm:inline-block text-[10px] font-mono uppercase tracking-[0.18em] text-primary/90 bg-primary/10 border border-primary/25 px-1.5 py-0.5 rounded-sm">
              STUDIO
            </span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 p-1 studio-well"
          >
            {NAV_ITEMS.map(({ mode: itemMode, label, Icon }, idx) => {
              const active = mode === itemMode;
              return (
                <button
                  key={itemMode}
                  type="button"
                  onClick={() => setMode(itemMode)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded text-xs font-semibold tracking-wide transition-all cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                  <span
                    className={`text-[10px] font-mono ${
                      active ? 'text-on-primary/70' : 'text-on-surface-variant/45'
                    }`}
                  >
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleShareSetup()}
              className="h-9 px-2.5 rounded-md border border-white/[0.08] bg-surface-container hover:border-primary/40 text-on-surface-variant hover:text-primary transition-colors active:translate-y-[1px] cursor-pointer flex items-center gap-1.5 text-xs font-mono font-semibold"
              title="Copy shareable setup link (#s=...)"
              aria-label="Share setup link"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              className="w-9 h-9 rounded-md border border-white/[0.08] bg-surface-container hover:border-primary/40 text-on-surface-variant hover:text-primary transition-colors active:translate-y-[1px] cursor-pointer flex items-center justify-center"
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={toggleDisplayMode}
              className="w-9 h-9 rounded-md border border-white/[0.08] bg-surface-container hover:border-primary/40 text-primary transition-colors active:translate-y-[1px] cursor-pointer flex items-center justify-center"
              title="Display Mode (F)"
              aria-label="Toggle display mode"
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`w-9 h-9 rounded-md border border-white/[0.08] bg-surface-container hover:border-primary/40 text-primary transition-all active:translate-y-[1px] cursor-pointer flex items-center justify-center ${
                showSettings ? 'border-primary/60 bg-primary/10' : ''
              }`}
              aria-label="Settings"
              aria-haspopup="dialog"
              aria-expanded={showSettings}
            >
              <SettingsIcon
                className={`w-4 h-4 transition-transform duration-300 ${showSettings ? 'rotate-45' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </header>

      <main className="pt-20 md:pt-24 px-5 max-w-7xl mx-auto">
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
              />
            </Suspense>
          )}
        </AnimatePresence>
      </main>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 w-full flex justify-around items-center px-3 py-2.5 bg-[#0f0f10]/95 backdrop-blur-xl z-40 border-t border-white/[0.08]"
      >
        {NAV_ITEMS.map(({ mode: itemMode, label, Icon }) => {
          const active = mode === itemMode;
          return (
            <button
              key={itemMode}
              type="button"
              onClick={() => setMode(itemMode)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                active
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-primary'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-wider font-bold mt-0.5">
                {label}
              </span>
            </button>
          );
        })}
      </nav>

      {isDisplayMode && (
        <button
          type="button"
          onClick={toggleDisplayMode}
          className="fixed top-4 right-4 z-[70] flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#131313]/85 backdrop-blur border border-primary/25 text-primary text-xs font-bold uppercase tracking-widest opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
          aria-label="Exit display mode"
        >
          <X className="w-4 h-4" aria-hidden="true" />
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
