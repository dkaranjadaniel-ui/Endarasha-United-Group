import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CloudOff,
  Compass,
  FileBarChart,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react';
import { AgmPartyTab } from './components/AgmPartyTab';
import { BylawsTab } from './components/BylawsTab';
import { ContributionsTab } from './components/ContributionsTab';
import { LoginScreen } from './components/LoginScreen';
import { MembersTab } from './components/MembersTab';
import { OrbitalHub } from './components/OrbitalHub';
import { OverviewTab, type NavTab } from './components/OverviewTab';
import { ReportsTab } from './components/ReportsTab';
import { WelfareCasesTab } from './components/WelfareCasesTab';
import {
  apiRequest,
  getCachedState,
  getOfflineQueue,
  getStoredToken,
  saveOfflineQueue,
  setCachedState,
  setStoredToken,
} from './lib/api';
import type { ContributionPayment, Member, OfflineQueueItem, SystemState } from './types';

type AppView = 'hub' | NavTab;

const NAV_ITEMS: Array<{ id: NavTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'welfare', label: 'Welfare Cases', shortLabel: 'Welfare', icon: HeartHandshake },
  { id: 'contributions', label: 'Contributions', shortLabel: 'Pay', icon: Wallet },
  { id: 'members', label: 'Members & Roles', shortLabel: 'Members', icon: Users },
  { id: 'reports', label: 'Financial Reports', shortLabel: 'Reports', icon: FileBarChart },
  { id: 'agm', label: 'AGM & Party', shortLabel: 'AGM', icon: CalendarDays },
  { id: 'bylaws', label: 'By-Laws', shortLabel: 'By-Laws', icon: BookOpen },
];

export default function App() {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [currentUser, setCurrentUser] = useState<Member | null>(() => getCachedState().user);
  const [state, setState] = useState<SystemState | null>(() => getCachedState().state);
  const [loading, setLoading] = useState(Boolean(token));
  const [activeView, setActiveView] = useState<AppView>('hub');

  // Offline & Sync Engine
  const [browserOffline, setBrowserOffline] = useState<boolean>(() => !navigator.onLine);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() => getOfflineQueue());
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');

  // Cross-tab modals
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [payModalTarget, setPayModalTarget] = useState<ContributionPayment | null>(null);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const isOffline = browserOffline || simulatedOffline;

  const handleStateUpdate = useCallback(
    (nextState: SystemState, userOverride?: Member) => {
      setState(nextState);
      const u = userOverride || currentUser;
      if (u) setCachedState(u, nextState);
    },
    [currentUser]
  );

  const fetchLatestState = useCallback(async () => {
    if (!getStoredToken()) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{ currentUser: Member; state: SystemState }>('/api/state');
      setCurrentUser(res.currentUser);
      setState(res.state);
      setCachedState(res.currentUser, res.state);
    } catch {
      if (!isOffline) {
        setStoredToken(null);
        setToken(null);
        setCurrentUser(null);
        setState(null);
        setCachedState(null, null);
      }
    } finally {
      setLoading(false);
    }
  }, [isOffline]);

  const syncOfflineQueue = useCallback(async () => {
    const pending = getOfflineQueue();
    if (pending.length === 0 || isOffline || !getStoredToken()) return;
    setSyncing(true);
    let syncedCount = 0;
    const remaining: OfflineQueueItem[] = [];

    for (const item of pending) {
      try {
        if (item.type === 'REPORT_CASE') {
          await apiRequest('/api/cases', {
            method: 'POST',
            body: JSON.stringify({ ...item.payload, idempotencyKey: item.idempotencyKey }),
          });
        } else if (item.type === 'SUBMIT_MPESA') {
          await apiRequest('/api/payments/submit-mpesa', {
            method: 'POST',
            body: JSON.stringify({ ...item.payload, idempotencyKey: item.idempotencyKey }),
          });
        } else if (item.type === 'RECORD_PAYMENT') {
          await apiRequest('/api/payments/confirm', {
            method: 'POST',
            body: JSON.stringify({ ...item.payload, idempotencyKey: item.idempotencyKey }),
          });
        }
        syncedCount += 1;
      } catch {
        remaining.push(item);
      }
    }

    saveOfflineQueue(remaining);
    setOfflineQueue(remaining);
    if (syncedCount > 0) {
      await fetchLatestState();
      setSyncNotice(`Synchronised ${syncedCount} offline record(s) with zero duplicates.`);
    }
    setSyncing(false);
  }, [fetchLatestState, isOffline]);

  useEffect(() => {
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (token && !isOffline) {
      fetchLatestState();
    } else {
      setLoading(false);
    }
  }, [token, isOffline, fetchLatestState]);

  useEffect(() => {
    if (!isOffline && offlineQueue.length > 0 && token) {
      syncOfflineQueue();
    }
  }, [isOffline, offlineQueue.length, token, syncOfflineQueue]);

  const handleAuthenticated = (newToken: string, member: Member) => {
    setStoredToken(newToken);
    setToken(newToken);
    setCurrentUser(member);
    setActiveView('hub');
    setLoading(true);
  };

  const handleLogout = () => {
    setStoredToken(null);
    setToken(null);
    setCurrentUser(null);
    setState(null);
    setCachedState(null, null);
    setActiveView('hub');
  };

  if (!token || !currentUser) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  if (loading || !state) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0047AB] via-[#005CE6] to-[#02388A] flex items-center justify-center p-6">
        <div className="text-center space-y-2 text-white">
          <p className="text-sm font-semibold tracking-wide">ENDARASHA UNITED GROUP</p>
          <p className="text-xs text-blue-100/80">Loading group welfare records...</p>
        </div>
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeView);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0047AB] via-[#005CE6] to-[#02388A] text-slate-900 flex flex-col">
      {/* Top Bar Contract: Brand Left — Module Links Center — Primary Controls Right */}
      <header className="sticky top-0 z-30 bg-[#023482]/90 backdrop-blur-md border-b border-blue-200/20 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6 no-print">
        {/* Zone 1: Brand Title */}
        <button
          type="button"
          onClick={() => setActiveView('hub')}
          className="text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-amber-200 transition-colors cursor-pointer"
        >
          ENDARASHA UNITED
        </button>

        {/* Zone 2: Concise Single-Line Module Navigation */}
        <nav className="hidden xl:flex items-center gap-5 text-xs font-medium text-blue-100/90">
          <button
            type="button"
            onClick={() => setActiveView('hub')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
              activeView === 'hub'
                ? 'text-amber-300 border-b-2 border-amber-300 font-semibold'
                : 'hover:text-white'
            }`}
          >
            Orbital Hub
          </button>
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
                activeView === item.id
                  ? 'text-amber-300 border-b-2 border-amber-300 font-semibold'
                  : 'hover:text-white'
              }`}
            >
              {item.shortLabel}
            </button>
          ))}
        </nav>

        {/* Zone 3: Actions & Session Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSimulatedOffline((v) => !v)}
            title="Toggle offline simulation to test queued reports and payments"
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              isOffline
                ? 'bg-amber-500/20 border-amber-300 text-amber-100'
                : 'border-blue-200/25 text-blue-100 hover:bg-white/10'
            }`}
          >
            {isOffline ? <CloudOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5 text-blue-200" />}
            <span className="hidden sm:inline">{isOffline ? 'Offline' : 'Online'}</span>
          </button>

          {offlineQueue.length > 0 && (
            <button
              type="button"
              disabled={isOffline || syncing}
              onClick={syncOfflineQueue}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync ({offlineQueue.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveView('welfare');
              setReportModalOpen(true);
            }}
            className="px-3.5 py-1.5 bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Report Incident
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 border border-blue-200/25 hover:bg-white/10 text-blue-100 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto space-y-5 relative z-10">
        {syncNotice && (
          <div className="p-3.5 rounded-xl bg-white/95 border border-blue-200 text-xs text-blue-950 flex items-center justify-between shadow-sm">
            <span>{syncNotice}</span>
            <button onClick={() => setSyncNotice('')} className="underline cursor-pointer font-medium">
              Dismiss
            </button>
          </div>
        )}

        {activeView === 'hub' ? (
          <OrbitalHub
            state={state}
            currentUser={currentUser}
            onSelectTab={(tab) => setActiveView(tab)}
            onOpenPayModal={(payment) => {
              setActiveView('contributions');
              setPayModalTarget(payment);
            }}
            onOpenReportCase={() => {
              setActiveView('welfare');
              setReportModalOpen(true);
            }}
          />
        ) : (
          <div className="space-y-4">
            {/* Module Header Strip on Deep Blue */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-white no-print">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveView('hub')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Orbital Hub
                </button>
                <div>
                  <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
                    {activeNav?.label}
                  </h1>
                  <p className="text-xs text-blue-100/80">
                    {currentUser.fullName} · {currentUser.membershipNumber} · {currentUser.role}
                  </p>
                </div>
              </div>

              {/* Compact Tablet/Desktop Module Switcher */}
              <div className="hidden md:flex xl:hidden items-center gap-1.5 bg-[#022C70]/55 p-1 rounded-lg border border-blue-200/20">
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveView(item.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                      activeView === item.id
                        ? 'bg-[#F59E0B] text-white'
                        : 'text-blue-100 hover:bg-white/10'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Crisp High-Contrast Workspace Surface */}
            <div className="bg-slate-50 rounded-2xl border border-blue-200/30 shadow-[0_20px_50px_rgba(2,24,68,0.35)] p-4 sm:p-6 lg:p-7">
              {activeView === 'overview' && (
                <OverviewTab
                  state={state}
                  currentUser={currentUser}
                  onNavigate={(tab) => setActiveView(tab)}
                  onOpenPayModal={(payment) => {
                    setActiveView('contributions');
                    setPayModalTarget(payment);
                  }}
                  onOpenReportCase={() => {
                    setActiveView('welfare');
                    setReportModalOpen(true);
                  }}
                  onStateUpdate={(next) => handleStateUpdate(next)}
                />
              )}

              {activeView === 'welfare' && (
                <WelfareCasesTab
                  state={state}
                  currentUser={currentUser}
                  isOffline={isOffline}
                  onStateUpdate={(next) => handleStateUpdate(next)}
                  onOfflineQueued={() => setOfflineQueue(getOfflineQueue())}
                  reportModalOpen={reportModalOpen}
                  setReportModalOpen={setReportModalOpen}
                />
              )}

              {activeView === 'contributions' && (
                <ContributionsTab
                  state={state}
                  currentUser={currentUser}
                  isOffline={isOffline}
                  onStateUpdate={(next) => handleStateUpdate(next)}
                  onOfflineQueued={() => setOfflineQueue(getOfflineQueue())}
                  payModalTarget={payModalTarget}
                  setPayModalTarget={setPayModalTarget}
                />
              )}

              {activeView === 'members' && (
                <MembersTab
                  state={state}
                  currentUser={currentUser}
                  onStateUpdate={(next) => handleStateUpdate(next)}
                />
              )}

              {activeView === 'reports' && (
                <ReportsTab
                  state={state}
                  currentUser={currentUser}
                  onStateUpdate={(next) => handleStateUpdate(next)}
                />
              )}

              {activeView === 'agm' && (
                <AgmPartyTab
                  state={state}
                  currentUser={currentUser}
                  onStateUpdate={(next) => handleStateUpdate(next)}
                />
              )}

              {activeView === 'bylaws' && (
                <BylawsTab
                  state={state}
                  currentUser={currentUser}
                  onStateUpdate={(next) => handleStateUpdate(next)}
                />
              )}
            </div>
          </div>
        )}
      </main>

      {/* Mobile More Drawer */}
      {mobileMoreOpen && (
        <div
          className="xl:hidden fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs flex items-end no-print"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-2xl border-t border-slate-200 p-4 pb-20 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-semibold text-slate-500 px-2 pb-1">All Modules</p>
            {NAV_ITEMS.slice(3).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileMoreOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium ${
                    activeView === item.id ? 'bg-blue-950 text-white' : 'text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="xl:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#023482]/95 backdrop-blur-md border-t border-blue-200/20 grid grid-cols-5 h-16 no-print">
        <button
          type="button"
          onClick={() => {
            setActiveView('hub');
            setMobileMoreOpen(false);
          }}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium cursor-pointer ${
            activeView === 'hub' && !mobileMoreOpen ? 'text-amber-300' : 'text-blue-100/80'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span className="mt-0.5">Hub</span>
        </button>

        {NAV_ITEMS.slice(0, 3).map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id && !mobileMoreOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileMoreOpen(false);
              }}
              className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium cursor-pointer ${
                active ? 'text-amber-300' : 'text-blue-100/80'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="mt-0.5">{item.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen((v) => !v)}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium cursor-pointer ${
            mobileMoreOpen || ['members', 'reports', 'agm', 'bylaws'].includes(activeView)
              ? 'text-amber-300'
              : 'text-blue-100/80'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="mt-0.5">More</span>
        </button>
      </nav>
    </div>
  );
}

