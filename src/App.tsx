import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  Bookmark,
  Briefcase,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { auth } from './lib/firebase';
import { apiRequest } from './lib/api';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { ResumeStudioView } from './components/ResumeStudioView';
import { JobExplorerView, type JobFiltersState } from './components/JobExplorerView';
import { JobDetailModal } from './components/JobDetailModal';
import { ResumeOptimizerView } from './components/ResumeOptimizerView';
import { TrackerAlertsView } from './components/TrackerAlertsView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import type {
  ApplicationStatus,
  JobAlertRecord,
  MatchedJob,
  ResumeOptimizationResult,
  ResumeRecord,
  SavedJobRecord,
  TailoredResumeDraft,
  UserProfileRecord,
} from './types/hireme';

type NavTab = 'dashboard' | 'resume' | 'jobs' | 'optimizer' | 'tracker' | 'settings';

interface OptimizationArchiveItem {
  id: number;
  jobTitle: string;
  companyName: string;
  updatedAt: string;
  optimizationData: ResumeOptimizationResult;
  tailoredResumeDraft: TailoredResumeDraft | null;
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [dbUser, setDbUser] = useState<UserProfileRecord | null>(null);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [activeResume, setActiveResume] = useState<ResumeRecord | null>(null);

  const [jobs, setJobs] = useState<MatchedJob[]>([]);
  const [distribution, setDistribution] = useState({
    excellent: 0,
    strong: 0,
    moderate: 0,
    gap: 0,
  });
  const [skillGaps, setSkillGaps] = useState<Array<{ skill: string; demandCount: number }>>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [jobsError, setJobsError] = useState<string | null>(null);

  const [savedJobs, setSavedJobs] = useState<SavedJobRecord[]>([]);
  const [alerts, setAlerts] = useState<Array<JobAlertRecord & { matchingCount?: number }>>([]);
  const [optimizations, setOptimizations] = useState<OptimizationArchiveItem[]>([]);

  const [detailJob, setDetailJob] = useState<MatchedJob | null>(null);
  const [optimizerJob, setOptimizerJob] = useState<MatchedJob | null>(null);

  const [filters, setFilters] = useState<JobFiltersState>({
    q: '',
    location: '',
    company: '',
    requiredSkill: '',
    workMode: 'All',
    jobType: 'All',
    experienceLevel: 'All',
    fresherOnly: false,
    minSalary: 0,
    sort: 'best_match',
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const loadAccountAndResumes = useCallback(async () => {
    const [meRes, resumesRes] = await Promise.all([
      apiRequest<{ user: UserProfileRecord; activeResume: ResumeRecord | null }>('/api/me'),
      apiRequest<{ resumes: ResumeRecord[] }>('/api/resumes'),
    ]);
    setDbUser(meRes.user);
    setActiveResume(meRes.activeResume);
    setResumes(resumesRes.resumes);
  }, []);

  const loadJobs = useCallback(async (forceRefresh = false) => {
    setLoadingJobs(true);
    setJobsError(null);
    try {
      const res = await apiRequest<{
        jobs: MatchedJob[];
        distribution: { excellent: number; strong: number; moderate: number; gap: number };
        skillGaps: Array<{ skill: string; demandCount: number }>;
      }>(`/api/jobs${forceRefresh ? '?refresh=1' : ''}`);
      setJobs(res.jobs);
      setDistribution(res.distribution);
      setSkillGaps(res.skillGaps);
    } catch (err: unknown) {
      setJobsError(err instanceof Error ? err.message : 'Unable to load live jobs.');
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  const loadSavedJobs = useCallback(async () => {
    const res = await apiRequest<{ items: SavedJobRecord[] }>('/api/saved-jobs');
    setSavedJobs(res.items);
  }, []);

  const loadAlerts = useCallback(async () => {
    const res = await apiRequest<{ alerts: Array<JobAlertRecord & { matchingCount?: number }> }>(
      '/api/alerts'
    );
    setAlerts(res.alerts);
  }, []);

  const loadOptimizations = useCallback(async () => {
    const res = await apiRequest<{ optimizations: OptimizationArchiveItem[] }>('/api/optimizations');
    setOptimizations(res.optimizations);
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;
    const bootstrap = async () => {
      await loadAccountAndResumes();
      await Promise.all([loadJobs(false), loadSavedJobs(), loadAlerts(), loadOptimizations()]);
    };
    void bootstrap();
  }, [firebaseUser, loadAccountAndResumes, loadJobs, loadSavedJobs, loadAlerts, loadOptimizations]);

  const savedJobsMap = useMemo(() => {
    const map = new Map<string, SavedJobRecord>();
    for (const item of savedJobs) {
      map.set(item.externalJobId, item);
    }
    return map;
  }, [savedJobs]);

  const handleOpenJobDetail = (job: MatchedJob) => {
    const existingWithScore = jobs.find((j) => j.id === job.id) || job;
    setDetailJob(existingWithScore);
    void apiRequest('/api/jobs/view', {
      method: 'POST',
      body: JSON.stringify({
        job: existingWithScore,
        matchScore: existingWithScore.compatibility?.overallScore ?? null,
      }),
    }).then(() => loadSavedJobs());
  };

  const handleToggleSave = async (job: MatchedJob) => {
    const existing = savedJobsMap.get(job.id);
    const nextSaved = !existing?.isSaved;
    await apiRequest('/api/saved-jobs', {
      method: 'POST',
      body: JSON.stringify({
        job,
        isSaved: nextSaved,
        status: existing?.status || (nextSaved ? 'Saved' : 'Interested'),
        matchScore: job.compatibility?.overallScore ?? null,
      }),
    });
    await loadSavedJobs();
  };

  const handleUpdateStatus = async (job: MatchedJob, status: ApplicationStatus) => {
    await apiRequest('/api/saved-jobs', {
      method: 'POST',
      body: JSON.stringify({
        job,
        status,
        isSaved: savedJobsMap.get(job.id)?.isSaved ?? true,
        matchScore: job.compatibility?.overallScore ?? null,
      }),
    });
    await loadSavedJobs();
  };

  const handleOpenOptimizer = (job: MatchedJob) => {
    const matched = jobs.find((j) => j.id === job.id) || job;
    setOptimizerJob(matched);
    setActiveTab('optimizer');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setDbUser(null);
    setActiveResume(null);
    setResumes([]);
    setJobs([]);
    setSavedJobs([]);
    setAlerts([]);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Loading HireMe...</div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthGate />;
  }

  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'resume', label: 'Resume Analyzer', icon: FileText },
    { id: 'jobs', label: 'Job Explorer', icon: Briefcase },
    { id: 'optimizer', label: 'AI Resume Optimizer', icon: Sparkles },
    { id: 'tracker', label: 'Tracker & Alerts', icon: Bookmark },
    { id: 'settings', label: 'Profile & History', icon: Settings },
  ];

  const pageTitles: Record<NavTab, string> = {
    dashboard: 'Career Dashboard',
    resume: 'AI Resume Analyzer & Profile',
    jobs: 'Matched Live Jobs',
    optimizer: 'AI Resume Optimizer',
    tracker: 'Saved Jobs, Tracker & Alerts',
    settings: 'Profile & Tailored History',
  };

  const avatarSrc =
    dbUser?.photoUrl ||
    firebaseUser.photoURL ||
    '/src/assets/images/hireme_avatar_default_1796809484103.jpg';

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0f2547] text-white min-h-screen sticky top-0">
        <div className="h-16 px-6 flex items-center border-b border-white/10">
          <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap">
            HireMe
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#0f2547] font-semibold'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          {activeResume && (
            <div className="px-3 py-2.5 rounded-lg bg-white/10 text-xs space-y-1">
              <p className="text-slate-300">Active Resume</p>
              <p className="font-semibold text-white truncate">{activeResume.fileName}</p>
              <p className="font-mono-num text-blue-200">
                Score: {activeResume.analysisScore}%
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 bg-[#0f2547] text-white flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <span className="font-display text-xl font-bold">HireMe</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active ? 'bg-white text-[#0f2547] font-semibold' : 'text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:text-white"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 text-slate-600 hover:text-[#0f2547] rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-[#0f2547] truncate">
                {pageTitles[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('resume')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{activeResume ? 'Update Resume' : 'Upload Resume'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="flex items-center gap-2.5 pl-2 pr-1 py-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <img
                src={avatarSrc}
                alt={dbUser?.displayName || firebaseUser.displayName || 'User profile'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-slate-200"
              />
              <span className="hidden md:inline text-xs font-semibold text-slate-700 max-w-[140px] truncate">
                {dbUser?.displayName || firebaseUser.displayName || firebaseUser.email}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              activeResume={activeResume}
              jobs={jobs}
              savedJobs={savedJobs}
              distribution={distribution}
              skillGaps={skillGaps}
              loadingJobs={loadingJobs}
              onNavigate={setActiveTab}
              onSelectJobForDetail={handleOpenJobDetail}
              onSelectJobForOptimizer={handleOpenOptimizer}
              onFilterByRole={(role) => {
                setFilters((prev) => ({ ...prev, q: role }));
                setActiveTab('jobs');
              }}
            />
          )}

          {activeTab === 'resume' && (
            <ResumeStudioView
              resumes={resumes}
              activeResume={activeResume}
              onResumesChanged={async () => {
                await loadAccountAndResumes();
                await loadJobs(false);
              }}
            />
          )}

          {activeTab === 'jobs' && (
            <JobExplorerView
              jobs={jobs}
              loading={loadingJobs}
              error={jobsError}
              hasActiveResume={Boolean(activeResume)}
              savedJobsMap={savedJobsMap}
              filters={filters}
              onChangeFilters={setFilters}
              onRefreshFeeds={() => void loadJobs(true)}
              onOpenJobDetail={handleOpenJobDetail}
              onToggleSave={(j) => void handleToggleSave(j)}
              onUpdateStatus={(j, s) => void handleUpdateStatus(j, s)}
              onOpenOptimizer={handleOpenOptimizer}
            />
          )}

          {activeTab === 'optimizer' && (
            <ResumeOptimizerView
              activeResume={activeResume}
              jobs={jobs}
              selectedJob={optimizerJob}
              onSelectJob={setOptimizerJob}
              onGoToResumeUpload={() => setActiveTab('resume')}
            />
          )}

          {activeTab === 'tracker' && (
            <TrackerAlertsView
              savedJobs={savedJobs}
              alerts={alerts}
              onRefreshSaved={loadSavedJobs}
              onRefreshAlerts={loadAlerts}
              onOpenOptimizer={handleOpenOptimizer}
              onApplyAlertFilter={(alert) => {
                setFilters((prev) => ({
                  ...prev,
                  q: alert.roleQuery,
                  location: alert.location || '',
                  workMode: alert.workMode === 'Any' ? 'All' : alert.workMode,
                }));
                setActiveTab('jobs');
              }}
            />
          )}

          {activeTab === 'settings' && dbUser && (
            <ProfileSettingsView
              user={dbUser}
              optimizations={optimizations}
              onProfileUpdated={async () => {
                await loadAccountAndResumes();
                await loadJobs(false);
                await loadOptimizations();
              }}
            />
          )}
        </main>
      </div>

      <JobDetailModal
        job={detailJob}
        savedRecord={detailJob ? savedJobsMap.get(detailJob.id) : undefined}
        onClose={() => setDetailJob(null)}
        onToggleSave={(j) => void handleToggleSave(j)}
        onUpdateStatus={(j, s) => void handleUpdateStatus(j, s)}
        onOpenOptimizer={handleOpenOptimizer}
      />
    </div>
  );
}
