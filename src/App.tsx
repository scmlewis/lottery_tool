import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import {
  Dices,
  Hash,
  Keyboard,
  LayoutDashboard,
  Maximize2,
  Settings as SettingsIcon,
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

  const [mode, setMode] = useState<AppMode>('dashboard');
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
    <div className="min-h-screen bg-background text-on-surface font-sans pb-36 relative">
      <header className="fixed top-0 w-full z-40 bg-[#131313]/90 backdrop-blur-md border-b border-white/5 flex justify-between items-center px-6 h-16 shadow-lg">
        <button
          type="button"
          onClick={() => setMode('dashboard')}
          className="text-xl font-bold tracking-tighter text-primary font-headline cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 rounded px-1"
        >
          Lucky Draw
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            className="text-on-surface-variant hover:text-primary transition-colors active:scale-95 cursor-pointer flex items-center justify-center p-2 rounded-lg"
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
          >
            <Keyboard className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={toggleDisplayMode}
            className="text-primary hover:opacity-85 transition-opacity active:scale-95 cursor-pointer flex items-center justify-center p-2 rounded-lg"
            title="Display Mode (F)"
            aria-label="Toggle display mode"
          >
            <Maximize2 className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className={`text-primary hover:opacity-85 transition-transform duration-300 active:scale-95 cursor-pointer flex items-center justify-center p-2 rounded-lg ${
              showSettings ? 'rotate-45' : ''
            }`}
            aria-label="Settings"
            aria-haspopup="dialog"
            aria-expanded={showSettings}
          >
            <SettingsIcon className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="pt-24 px-6 max-w-7xl mx-auto">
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
                onDeleteContestant={(id) => dispatch({ type: 'DELETE_CONTESTANT', id })}
                onClearContestants={requestClearContestants}
                onReplaceContestants={(names, rosterName) => {
                  dispatch({ type: 'REPLACE_CONTESTANTS', names });
                  notify(`Loaded roster "${rosterName}" onto the wheel.`, { tone: 'success' });
                }}
                onSaveRoster={(name, members) => {
                  dispatch({ type: 'SAVE_ROSTER', name, members });
                  notify(`Saved roster "${name}".`, { tone: 'success' });
                }}
                onDeleteRoster={(id) => dispatch({ type: 'DELETE_ROSTER', id })}
                onRecordWin={(winnerId, winnerName, removeAfterDraw, activity) =>
                  dispatch({
                    type: 'RECORD_WHEEL_WIN',
                    winnerId,
                    winnerName,
                    removeAfterDraw,
                    activity,
                  })
                }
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
        aria-label="Main navigation"
        className="fixed bottom-0 left-0 w-full flex justify-around items-center px-4 py-3.5 pb-6 bg-[#131313]/92 backdrop-blur-xl z-40 rounded-t-[2rem] shadow-[0_-10px_30px_rgba(0,0,0,0.6)] border-t border-white/5"
      >
        {NAV_ITEMS.map(({ mode: itemMode, label, Icon }) => {
          const active = mode === itemMode;
          return (
            <button
              key={itemMode}
              type="button"
              onClick={() => setMode(itemMode)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-gradient-to-br from-[#f2ca50] to-[#d4af37] text-[#131313] rounded-full px-5 py-2 active:scale-95 shadow-md shadow-primary/15'
                  : 'text-[#d0c5af] opacity-70 hover:text-[#f2ca50] hover:opacity-100 px-3 py-1'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="font-sans text-[11px] uppercase tracking-wider font-extrabold mt-0.5">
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
