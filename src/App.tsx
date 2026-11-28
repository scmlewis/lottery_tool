import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AppMode, Contestant, WinnerHistoryEntry, NumberBatchEntry, ActivityEntry, Settings } from './types';
import { useDisplayMode } from './hooks/useDisplayMode';
import { usePersistedState } from './hooks/usePersistedState';
import { loadSettings, saveSettings, defaultSettings } from './state';
import { STORAGE_KEYS } from './storageKeys';
import DashboardView from './components/DashboardView';
import WheelView from './components/WheelView';
import NumberView from './components/NumberView';
import GroupView from './components/GroupView';
import SettingsDrawer from './components/SettingsDrawer';

export default function App() {
  const [mode, setMode] = useState<AppMode>('dashboard');
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [contestants, setContestants] = usePersistedState<Contestant[]>(STORAGE_KEYS.contestants, []);
  const [winnerHistory, setWinnerHistory] = usePersistedState<WinnerHistoryEntry[]>(
    STORAGE_KEYS.winnerHistory,
    []
  );
  const [numberBatches, setNumberBatches] = usePersistedState<NumberBatchEntry[]>(
    STORAGE_KEYS.numberBatches,
    []
  );
  const [activities, setActivities] = usePersistedState<ActivityEntry[]>(STORAGE_KEYS.activities, []);
  const lastWinner = winnerHistory[0];

  const { toggleDisplayMode, isDisplayMode } = useDisplayMode();

  const handleSettingsChange = (newSettings: Settings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleAddContestant = (name: string) => {
    const newContestant: Contestant = {
      id: 'item-' + Date.now(),
      name,
    };
    setContestants((prev) => [...prev, newContestant]);
  };

  const handleAddContestants = (names: string[]) => {
    const stamp = Date.now();
    const created: Contestant[] = names.map((name, i) => ({
      id: `item-${stamp}-${i}`,
      name,
    }));
    setContestants((prev) => [...prev, ...created]);
  };

  const handleClearContestants = () => {
    setContestants([]);
  };

  const handleDeleteContestant = (id: string) => {
    setContestants((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddWinner = (name: string) => {
    const newEntry: WinnerHistoryEntry = {
      id: 'win-' + Date.now(),
      name,
      timestamp: Date.now(),
    };
    setWinnerHistory((prev) => [newEntry, ...prev]);
  };

  const handleAddBatch = (batch: NumberBatchEntry) => {
    setNumberBatches((prev) => [batch, ...prev]);
  };

  const handleAddActivity = (act: ActivityEntry) => {
    setActivities((prev) => [act, ...prev].slice(0, 50));
  };

  const handleClearActivities = () => {
    if (confirm('Clear recent activity feed?')) {
      setActivities([]);
    }
  };

  const handleResetPresets = () => {
    if (confirm('Are you sure you want to reset all data?')) {
      setContestants([]);
      setWinnerHistory([]);
      setNumberBatches([]);
      setActivities([]);
      setSettings(defaultSettings);
      saveSettings(defaultSettings);
      setMode('dashboard');
      setShowSettings(false);

      // State owned by child views lives in localStorage; clearing it here means
      // the views start fresh the next time they mount.
      [STORAGE_KEYS.drawnNumbers, STORAGE_KEYS.groups, STORAGE_KEYS.totalSpins].forEach((key) => {
        try {
          localStorage.removeItem(key);
        } catch {
          // ignore storage availability errors
        }
      });
    }
  };

  const handleClearHistory = () => {
    if (confirm('Clear winner log, batch log, and recent activities?')) {
      setWinnerHistory([]);
      setNumberBatches([]);
      setActivities([]);
      setShowSettings(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-surface font-sans pb-36 relative">
      <header className="fixed top-0 w-full z-40 bg-[#131313]/90 backdrop-blur-md border-b border-white/5 flex justify-between items-center px-6 h-16 shadow-lg">
        <div className="flex items-center gap-4">
          <h1
            onClick={() => setMode('dashboard')}
            className="text-xl font-bold tracking-tighter text-primary font-headline cursor-pointer select-none"
          >
            Lucky Draw
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleDisplayMode}
            className="text-primary hover:opacity-85 transition-opacity active:scale-95 cursor-pointer flex items-center justify-center p-1 rounded"
            title="Display Mode"
            aria-label="Toggle display mode"
          >
            <span className="material-symbols-outlined text-2xl" aria-hidden="true">fullscreen</span>
          </button>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`text-primary hover:opacity-85 transition-opacity active:scale-95 cursor-pointer flex items-center justify-center p-1 rounded ${showSettings ? 'rotate-45' : ''} transition-transform duration-300`}
            aria-label="Settings"
            aria-haspopup="dialog"
            aria-expanded={showSettings}
          >
            <span className="material-symbols-outlined text-2xl" aria-hidden="true">settings</span>
          </button>
        </div>
      </header>

      <main className="pt-24 px-6 max-w-7xl mx-auto">
        <AnimatePresence mode="wait">
          {mode === 'dashboard' && (
            <DashboardView
              key="dashboard"
              onNavigate={(dest) => setMode(dest)}
              activities={activities}
              lastWinnerName={lastWinner?.name}
              lastWinnerTimestamp={lastWinner?.timestamp ?? null}
              onClearActivities={handleClearActivities}
            />
          )}
          {mode === 'wheel' && (
            <WheelView
            key="wheel"
            contestants={contestants}
            onAddContestant={handleAddContestant}
            onAddContestants={handleAddContestants}
            onDeleteContestant={handleDeleteContestant}
            onClearContestants={handleClearContestants}
            winnerHistory={winnerHistory}
              onAddWinner={handleAddWinner}
              onAddActivity={handleAddActivity}
              settings={settings}
            />
          )}
          {mode === 'number' && (
            <NumberView
              key="number"
              batches={numberBatches}
              onAddBatch={handleAddBatch}
              onAddActivity={handleAddActivity}
              onClearBatches={() => setNumberBatches([])}
              settings={settings}
            />
          )}
          {mode === 'group' && (
            <GroupView
              key="group"
              onAddActivity={handleAddActivity}
            />
          )}
        </AnimatePresence>
      </main>

      <nav className="fixed bottom-0 left-0 w-full flex justify-around items-center px-4 py-4 pb-8 bg-[#131313]/90 backdrop-blur-xl z-40 rounded-t-[2rem] shadow-[0_-10px_30px_rgba(0,0,0,0.6)] border-t border-white/5">
        {(['dashboard', 'wheel', 'number', 'group'] as AppMode[]).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex flex-col items-center justify-center transition-all duration-300 cursor-pointer ${
              mode === m
                ? 'bg-gradient-to-br from-[#f2ca50] to-[#d4af37] text-[#131313] rounded-full px-5 py-2 active:scale-95 shadow-md shadow-primary/10'
                : 'text-[#d0c5af] opacity-65 hover:text-[#f2ca50] hover:opacity-100'
            }`}
          >
            <span
              className="material-symbols-outlined"
              style={{ fontVariationSettings: mode === m ? "'FILL' 1" : "'FILL' 0" }}
            >
              {m === 'dashboard' ? 'dashboard' : m === 'wheel' ? 'casino' : m === 'number' ? 'filter_7' : 'group'}
            </span>
            <span className="font-sans text-[11px] uppercase tracking-wider font-extrabold mt-0.5">
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </span>
          </button>
        ))}
      </nav>

      {isDisplayMode && (
        <button
          onClick={toggleDisplayMode}
          className="fixed top-4 right-4 z-[70] flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#131313]/80 backdrop-blur border border-primary/20 text-primary text-xs font-bold uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity cursor-pointer"
          aria-label="Exit display mode"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">close</span>
          Exit
        </button>
      )}

      <SettingsDrawer
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onSettingsChange={handleSettingsChange}
        onResetPresets={handleResetPresets}
        onClearHistory={handleClearHistory}
      />
    </div>
  );
}
