import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, CheckCircle2, FileSearch, Compass, Sparkles } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-bold tracking-tight text-[#0f2547] whitespace-nowrap shrink-0">
            HireMe AI 2.0
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#workflow" className="hover:text-[#0f2547] transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#matching" className="hover:text-[#0f2547] transition-colors whitespace-nowrap shrink-0">
              Job Matching
            </a>
            <a href="#optimizer" className="hover:text-[#0f2547] transition-colors whitespace-nowrap shrink-0">
              Resume Studio
            </a>
          </nav>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0f2547] rounded-lg hover:bg-[#173566] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? 'Connecting...' : 'Sign In'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 lg:px-10 py-10 lg:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-8">
            <div className="space-y-4">
              <p className="text-sm font-semibold text-blue-700">
                AI Career Discovery, Matching &amp; Resume Studio
              </p>
              <h1
                className="font-display text-4xl lg:text-5xl font-bold tracking-tight text-[#0f2547] leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Discover regional &amp; global roles built for your exact career profile.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Search live job feeds by country, city, locality, and radius, build or optimize ATS-ready resumes, inspect transparent match breakdowns, and track every application stage.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0f2547]">
                  Sign up or sign in to HireMe AI 2.0
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Continue with your Google account to save resumes, job alerts, regional searches, and application progress securely.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                >
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-[#0f2547] hover:bg-[#173566] text-white font-semibold text-sm rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#ffffff"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                  />
                </svg>
                <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div id="workflow" className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2 border-t border-slate-200">
              <div id="matching" className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0f2547]">
                  <FileSearch className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>Resume Builder &amp; AI</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Create from scratch or parse PDF/DOCX resumes with 11+ editable sections and 3 ATS templates.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0f2547]">
                  <Compass className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>Regional Discovery</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Filter by Country, State, City, Locality, radius search, and AI conversational queries.
                </p>
              </div>
              <div id="optimizer" className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0f2547]">
                  <Sparkles className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>Truthful Optimizer</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Tailor resumes against any live job or custom JD with side-by-side diff and PDF export.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[380px] lg:min-h-[540px] rounded-xl overflow-hidden border border-slate-200 bg-[#0f2547]">
              <img
                src="/src/assets/images/hireme_workspace_hero_1796809483347.jpg"
                alt="Clean architectural workspace prepared for career research and resume preparation"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f2547]/90 via-[#0f2547]/30 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 lg:p-8 text-white space-y-3">
                <p className="text-xs font-medium text-blue-200">
                  Live Jobs · Transparent Fit · Truthful Tailoring
                </p>
                <p className="font-display text-xl font-semibold leading-snug max-w-lg">
                  From resume upload to tailored PDF application in one structured workspace.
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-200 pt-1">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Real live job feeds
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Side-by-side comparison
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    PDF &amp; DOCX extraction
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
