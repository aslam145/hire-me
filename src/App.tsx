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
import {
  INITIAL_JOB_FILTERS,
  JobExplorerView,
  type JobFiltersState,
  type SourceDirectoryItem,
} from './components/JobExplorerView';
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

function buildJobsQueryString(f: JobFiltersState, forceRefresh: boolean): string {
  const params = new URLSearchParams();
  if (forceRefresh) params.set('refresh', '1');
  if (f.q.trim()) params.set('q', f.q.trim());
  if (f.country) params.set('country', f.country);
  if (f.state) params.set('state', f.state);
  if (f.city) params.set('city', f.city);
  if (f.locality) params.set('locality', f.locality);
  if (f.lat !== null && f.lon !== null) {
    params.set('lat', String(f.lat));
    params.set('lon', String(f.lon));
    if (f.radiusKm > 0) params.set('radiusKm', String(f.radiusKm));
  }
  if (f.source !== 'All') params.set('source', f.source);
  if (f.sector !== 'All') params.set('sector', f.sector);
  if (f.experienceLevel !== 'All') params.set('experienceLevel', f.experienceLevel);
  if (f.fresherOnly) params.set('fresherOnly', '1');
  if (f.internshipOnly) params.set('internshipOnly', '1');
  if (f.employmentType !== 'All') params.set('employmentType', f.employmentType);
  if (f.workMode !== 'All') params.set('workMode', f.workMode);
  if (f.minSalary > 0) params.set('minSalary', String(f.minSalary));
  if (f.maxSalary > 0) params.set('maxSalary', String(f.maxSalary));
  if (f.requiredSkill.trim()) params.set('requiredSkill', f.requiredSkill.trim());
  if (f.education !== 'All') params.set('education', f.education);
  if (f.company.trim()) params.set('company', f.company.trim());
  if (f.datePosted !== 'all') params.set('datePosted', f.datePosted);
  params.set('hideExpired', f.hideExpired ? '1' : '0');
  params.set('sort', f.sort);
  params.set('page', String(f.page));
  params.set('pageSize', String(f.pageSize));
  return params.toString();
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [dbUser, setDbUser] = useState<UserProfileRecord | null>(null);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [activeResume, setActiveResume] = useState<ResumeRecord | null>(null);

  const [filters, setFilters] = useState<JobFiltersState>(INITIAL_JOB_FILTERS);
  const [jobs, setJobs] = useState<MatchedJob[]>([]);
  const [totalMatching, setTotalMatching] = useState(0);
  const [totalAvailable, setTotalAvailable] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [availableSources, setAvailableSources] = useState<string[]>([]);
  const [sourceDirectory, setSourceDirectory] = useState<SourceDirectoryItem[]>([]);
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

  const loadJobs = useCallback(async (activeFilters: JobFiltersState, forceRefresh = false) => {
    setLoadingJobs(true);
    setJobsError(null);
    try {
      const qs = buildJobsQueryString(activeFilters, forceRefresh);
      const res = await apiRequest<{
        jobs: MatchedJob[];
        totalMatching: number;
        totalAvailable: number;
        page: number;
        totalPages: number;
        availableSources: string[];
        sourceDirectory: SourceDirectoryItem[];
        distribution: { excellent: number; strong: number; moderate: number; gap: number };
        skillGaps: Array<{ skill: string; demandCount: number }>;
      }>(`/api/jobs?${qs}`);

      setJobs(res.jobs);
      setTotalMatching(res.totalMatching);
      setTotalAvailable(res.totalAvailable);
      setCurrentPage(res.page);
      setTotalPages(res.totalPages);
      setAvailableSources(res.availableSources || []);
      setSourceDirectory(res.sourceDirectory || []);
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
      await Promise.all([
        loadJobs(INITIAL_JOB_FILTERS, false),
        loadSavedJobs(),
        loadAlerts(),
        loadOptimizations(),
      ]);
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

  const handleApplyFilters = (nextFilters: JobFiltersState) => {
    setFilters(nextFilters);
    void loadJobs(nextFilters, false);
  };

  const handleResetFilters = () => {
    const resetState: JobFiltersState = {
      ...INITIAL_JOB_FILTERS,
      sort: activeResume ? 'best_match' : 'newest',
    };
    setFilters(resetState);
    void loadJobs(resetState, false);
  };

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

  const handleUpdateStatus = async (
    job: MatchedJob,
    status: ApplicationStatus,
    extra?: { resumeIdUsed?: number | null; resumeNameUsed?: string | null }
  ) => {
    await apiRequest('/api/saved-jobs', {
      method: 'POST',
      body: JSON.stringify({
        job,
        status,
        isSaved: savedJobsMap.get(job.id)?.isSaved ?? true,
        matchScore: job.compatibility?.overallScore ?? null,
        ...(extra || {}),
      }),
    });
    await loadSavedJobs();
  };

  const handleOpenOptimizer = (job: MatchedJob) => {
    const matched = jobs.find((j) => j.id === job.id) || job;
    setOptimizerJob(matched);
    setActiveTab('optimizer');
  };

  const handleApplyAlertFilter = (alert: JobAlertRecord) => {
    const nextFilters: JobFiltersState = {
      ...INITIAL_JOB_FILTERS,
      q: alert.roleQuery,
      city: alert.location || '',
      workMode: alert.workMode === 'Any' ? 'All' : alert.workMode,
      experienceLevel: alert.experienceLevel || 'All',
      employmentType: alert.employmentType || 'All',
      requiredSkill: (alert.skills || []).join(', '),
      minSalary: alert.salaryMin || 0,
      sort: activeResume ? 'best_match' : 'newest',
    };
    setFilters(nextFilters);
    setActiveTab('jobs');
    void loadJobs(nextFilters, false);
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
        <div className="text-sm font-medium text-slate-600">Loading HireMe AI 2.0...</div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthGate />;
  }

  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'resume', label: 'Resume Studio', icon: FileText },
    { id: 'jobs', label: 'Job Explorer', icon: Briefcase },
    { id: 'optimizer', label: 'AI Resume Optimizer', icon: Sparkles },
    { id: 'tracker', label: 'Tracker & Alerts', icon: Bookmark },
    { id: 'settings', label: 'Profile & History', icon: Settings },
  ];

  const pageTitles: Record<NavTab, string> = {
    dashboard: 'Career Dashboard',
    resume: 'Resume Builder & AI Analyzer',
    jobs: 'Advanced & Regional Job Explorer',
    optimizer: 'AI Resume Optimizer',
    tracker: '7-Stage Tracker & Job Alerts',
    settings: 'Profile & Tailored Resume History',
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
            HireMe AI 2.0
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
              <span className="font-display text-xl font-bold">HireMe AI 2.0</span>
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
              <span>{activeResume ? 'Resume Studio' : 'Build / Upload Resume'}</span>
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
              totalAvailable={totalAvailable}
              savedJobs={savedJobs}
              alerts={alerts}
              distribution={distribution}
              skillGaps={skillGaps}
              loadingJobs={loadingJobs}
              onNavigate={setActiveTab}
              onSelectJobForDetail={handleOpenJobDetail}
              onSelectJobForOptimizer={handleOpenOptimizer}
              onFilterByRole={(role) => {
                const next = { ...INITIAL_JOB_FILTERS, q: role };
                setFilters(next);
                setActiveTab('jobs');
                void loadJobs(next, false);
              }}
              onApplyAlertFilter={handleApplyAlertFilter}
            />
          )}

          {activeTab === 'resume' && (
            <ResumeStudioView
              resumes={resumes}
              activeResume={activeResume}
              onResumesChanged={async () => {
                await loadAccountAndResumes();
                await loadJobs(filters, false);
              }}
            />
          )}

          {activeTab === 'jobs' && (
            <JobExplorerView
              jobs={jobs}
              totalMatching={totalMatching}
              totalAvailable={totalAvailable}
              page={currentPage}
              totalPages={totalPages}
              availableSources={availableSources}
              sourceDirectory={sourceDirectory}
              loading={loadingJobs}
              error={jobsError}
              hasActiveResume={Boolean(activeResume)}
              savedJobsMap={savedJobsMap}
              filters={filters}
              onApplyFilters={handleApplyFilters}
              onResetFilters={handleResetFilters}
              onRefreshFeeds={() => void loadJobs(filters, true)}
              onOpenJobDetail={handleOpenJobDetail}
              onToggleSave={(j) => void handleToggleSave(j)}
              onUpdateStatus={(j, s) => void handleUpdateStatus(j, s)}
              onOpenOptimizer={handleOpenOptimizer}
            />
          )}

          {activeTab === 'optimizer' && (
            <ResumeOptimizerView
              resumes={resumes}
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
              resumes={resumes}
              onRefreshSaved={loadSavedJobs}
              onRefreshAlerts={loadAlerts}
              onOpenOptimizer={handleOpenOptimizer}
              onApplyAlertFilter={handleApplyAlertFilter}
            />
          )}

          {activeTab === 'settings' && dbUser && (
            <ProfileSettingsView
              user={dbUser}
              optimizations={optimizations}
              onProfileUpdated={async () => {
                await loadAccountAndResumes();
                await loadJobs(filters, false);
                await loadOptimizations();
              }}
            />
          )}
        </main>
      </div>

      <JobDetailModal
        job={detailJob}
        savedRecord={detailJob ? savedJobsMap.get(detailJob.id) : undefined}
        resumes={resumes}
        activeResume={activeResume}
        onClose={() => setDetailJob(null)}
        onToggleSave={(j) => void handleToggleSave(j)}
        onUpdateStatus={(j, s, extra) => void handleUpdateStatus(j, s, extra)}
        onOpenOptimizer={handleOpenOptimizer}
      />
    </div>
  );
}
