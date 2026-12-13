import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bookmark,
  Bot,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  ExternalLink,
  GitCompare,
  Globe,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  ApplicationStatus,
  GeoSuggestion,
  MatchedJob,
  SavedJobRecord,
} from '../types/hireme';

export interface GeoCatalogNode {
  country: string;
  states: Record<
    string,
    {
      cities: Record<
        string,
        {
          lat: number;
          lon: number;
          localities: Array<{ name: string; lat: number; lon: number }>;
        }
      >;
    }
  >;
}

export interface SourceDirectoryItem {
  name: string;
  type: string;
  url: string;
}

export interface JobFiltersState {
  q: string;
  country: string;
  state: string;
  city: string;
  locality: string;
  lat: number | null;
  lon: number | null;
  radiusKm: number;
  locationLabel: string;
  source: string;
  sector: string;
  experienceLevel: string;
  fresherOnly: boolean;
  internshipOnly: boolean;
  employmentType: string;
  workMode: string;
  minSalary: number;
  maxSalary: number;
  requiredSkill: string;
  education: string;
  company: string;
  datePosted: 'all' | '24h' | '7d' | '30d';
  hideExpired: boolean;
  sort: 'best_match' | 'newest' | 'salary' | 'distance';
  page: number;
  pageSize: number;
}

export const INITIAL_JOB_FILTERS: JobFiltersState = {
  q: '',
  country: '',
  state: '',
  city: '',
  locality: '',
  lat: null,
  lon: null,
  radiusKm: 0,
  locationLabel: '',
  source: 'All',
  sector: 'All',
  experienceLevel: 'All',
  fresherOnly: false,
  internshipOnly: false,
  employmentType: 'All',
  workMode: 'All',
  minSalary: 0,
  maxSalary: 0,
  requiredSkill: '',
  education: 'All',
  company: '',
  datePosted: 'all',
  hideExpired: true,
  sort: 'best_match',
  page: 1,
  pageSize: 25,
};

interface JobExplorerViewProps {
  jobs: MatchedJob[];
  totalMatching: number;
  totalAvailable: number;
  page: number;
  totalPages: number;
  availableSources: string[];
  sourceDirectory: SourceDirectoryItem[];
  loading: boolean;
  error: string | null;
  hasActiveResume: boolean;
  savedJobsMap: Map<string, SavedJobRecord>;
  filters: JobFiltersState;
  onApplyFilters: (next: JobFiltersState) => void;
  onResetFilters: () => void;
  onRefreshFeeds: () => void;
  onOpenJobDetail: (job: MatchedJob) => void;
  onToggleSave: (job: MatchedJob) => void;
  onUpdateStatus: (job: MatchedJob, status: ApplicationStatus) => void;
  onOpenOptimizer: (job: MatchedJob) => void;
}

function CompanyMark({ name, logo }: { name: string; logo: string | null }) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials =
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'CO';

  if (logo && !imgFailed) {
    return (
      <img
        src={logo}
        alt={`${name} logo`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-11 h-11 rounded-lg object-contain border border-slate-200 bg-white p-1 shrink-0"
      />
    );
  }

  return (
    <div className="w-11 h-11 rounded-lg bg-[#0f2547] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
      {initials}
    </div>
  );
}

const EXAMPLE_PROMPTS = [
  'Find fresher Data Analyst jobs in Hyderabad',
  'Find jobs near Madhapur within 10 km',
  'Remote React or TypeScript internships',
  'Senior Go or Kubernetes backend roles',
];

export function JobExplorerView({
  jobs,
  totalMatching,
  totalAvailable,
  page,
  totalPages,
  availableSources,
  sourceDirectory,
  loading,
  error,
  hasActiveResume,
  savedJobsMap,
  filters,
  onApplyFilters,
  onResetFilters,
  onRefreshFeeds,
  onOpenJobDetail,
  onToggleSave,
  onUpdateStatus,
  onOpenOptimizer,
}: JobExplorerViewProps) {
  const [draft, setDraft] = useState<JobFiltersState>(filters);
  const [showFilters, setShowFilters] = useState(true);
  const [showAssistant, setShowAssistant] = useState(false);
  const [showPortals, setShowPortals] = useState(true);

  const [geoCatalog, setGeoCatalog] = useState<GeoCatalogNode[]>([]);
  const [geoQuery, setGeoQuery] = useState('');
  const [geoSuggestions, setGeoSuggestions] = useState<GeoSuggestion[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const [assistantInput, setAssistantInput] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantMessages, setAssistantMessages] = useState<
    Array<{ role: 'user' | 'assistant'; text: string }>
  >([
    {
      role: 'assistant',
      text: 'Ask me to search by role, skills, fresher status, remote mode, or location radius—for example, "Find fresher Data Analyst jobs in Hyderabad" or "Find jobs near Madhapur within 10 km".',
    },
  ]);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  useEffect(() => {
    setDraft(filters);
  }, [filters]);

  useEffect(() => {
    void apiRequest<{ catalog: GeoCatalogNode[] }>('/api/geo/catalog')
      .then((res) => setGeoCatalog(res.catalog || []))
      .catch(() => {});
  }, []);

  // Cascading location options
  const countryOptions = useMemo(() => geoCatalog.map((n) => n.country), [geoCatalog]);
  const selectedCountryNode = useMemo(
    () => geoCatalog.find((n) => n.country === draft.country) || null,
    [geoCatalog, draft.country]
  );
  const stateOptions = useMemo(
    () => (selectedCountryNode ? Object.keys(selectedCountryNode.states) : []),
    [selectedCountryNode]
  );
  const selectedStateObj = useMemo(
    () => (selectedCountryNode && draft.state ? selectedCountryNode.states[draft.state] || null : null),
    [selectedCountryNode, draft.state]
  );
  const cityOptions = useMemo(
    () => (selectedStateObj ? Object.keys(selectedStateObj.cities) : []),
    [selectedStateObj]
  );
  const selectedCityObj = useMemo(
    () => (selectedStateObj && draft.city ? selectedStateObj.cities[draft.city] || null : null),
    [selectedStateObj, draft.city]
  );
  const localityOptions = useMemo(
    () => (selectedCityObj ? selectedCityObj.localities : []),
    [selectedCityObj]
  );

  const comparedJobs = useMemo(
    () => jobs.filter((j) => compareIds.includes(j.id)),
    [jobs, compareIds]
  );

  const toggleCompare = (jobId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(jobId)) return prev.filter((id) => id !== jobId);
      if (prev.length >= 3) return [...prev.slice(1), jobId];
      return [...prev, jobId];
    });
  };

  const handleGeoLookup = async () => {
    if (!geoQuery.trim()) return;
    setGeoLoading(true);
    setGeoError(null);
    try {
      const res = await apiRequest<{ suggestions: GeoSuggestion[] }>(
        `/api/geo/search?q=${encodeURIComponent(geoQuery.trim())}`
      );
      setGeoSuggestions(res.suggestions || []);
      if (!res.suggestions || res.suggestions.length === 0) {
        setGeoError('No matching area found. Try a city or neighborhood name.');
      }
    } catch (err: unknown) {
      setGeoError(err instanceof Error ? err.message : 'Unable to geocode area.');
    } finally {
      setGeoLoading(false);
    }
  };

  const handleSelectGeoSuggestion = (s: GeoSuggestion) => {
    const next: JobFiltersState = {
      ...draft,
      country: s.country || draft.country,
      state: s.state || '',
      city: s.city || '',
      locality: s.locality || '',
      lat: s.lat,
      lon: s.lon,
      radiusKm: draft.radiusKm > 0 ? draft.radiusKm : 25,
      locationLabel: s.label,
      page: 1,
    };
    setDraft(next);
    setGeoSuggestions([]);
    setGeoQuery('');
  };

  const handleRequestMyLocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoError('Browser geolocation is not supported on this device.');
      return;
    }
    setGeoLoading(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          const res = await apiRequest<{ location: GeoSuggestion | null }>(
            `/api/geo/reverse?lat=${lat}&lon=${lon}`
          );
          const loc = res.location;
          const next: JobFiltersState = {
            ...draft,
            country: loc?.country || '',
            state: loc?.state || '',
            city: loc?.city || '',
            locality: loc?.locality || '',
            lat,
            lon,
            radiusKm: draft.radiusKm > 0 ? draft.radiusKm : 25,
            locationLabel: loc?.label || `${lat.toFixed(3)}, ${lon.toFixed(3)}`,
            page: 1,
          };
          setDraft(next);
          onApplyFilters(next);
        } catch (err: unknown) {
          setGeoError(err instanceof Error ? err.message : 'Unable to resolve your location.');
        } finally {
          setGeoLoading(false);
        }
      },
      (err) => {
        setGeoLoading(false);
        setGeoError(
          err.code === 1
            ? 'Location permission denied. Select Country/State/City manually above.'
            : 'Unable to determine your current GPS location.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSendAssistant = async (promptText?: string) => {
    const text = (promptText ?? assistantInput).trim();
    if (!text || assistantLoading) return;
    setAssistantInput('');
    const nextHistory = [...assistantMessages, { role: 'user' as const, text }];
    setAssistantMessages(nextHistory);
    setAssistantLoading(true);

    try {
      const res = await apiRequest<{
        assistantReply: string;
        filters: {
          q: string;
          country: string;
          state: string;
          city: string;
          locality: string;
          radiusKm: number;
          experienceLevel: string;
          fresherOnly: boolean;
          internshipOnly: boolean;
          workMode: string;
          requiredSkill: string;
        };
      }>('/api/assistant/search', {
        method: 'POST',
        body: JSON.stringify({
          query: text,
          history: nextHistory,
          currentFilters: draft,
        }),
      });

      setAssistantMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.assistantReply },
      ]);

      let lat: number | null = draft.lat;
      let lon: number | null = draft.lon;
      let locationLabel = '';

      const areaLookup = res.filters.locality || res.filters.city || res.filters.state;
      if (areaLookup && res.filters.radiusKm > 0) {
        try {
          const geoRes = await apiRequest<{ suggestions: GeoSuggestion[] }>(
            `/api/geo/search?q=${encodeURIComponent(
              [res.filters.locality, res.filters.city, res.filters.country].filter(Boolean).join(', ')
            )}`
          );
          if (geoRes.suggestions?.[0]) {
            lat = geoRes.suggestions[0].lat;
            lon = geoRes.suggestions[0].lon;
            locationLabel = geoRes.suggestions[0].label;
          }
        } catch {
          // ignore optional geocode error
        }
      } else if (!areaLookup) {
        lat = null;
        lon = null;
      }

      const updated: JobFiltersState = {
        ...draft,
        q: res.filters.q,
        country: res.filters.country,
        state: res.filters.state,
        city: res.filters.city,
        locality: res.filters.locality,
        lat,
        lon,
        radiusKm: res.filters.radiusKm,
        locationLabel,
        experienceLevel: res.filters.experienceLevel || 'All',
        fresherOnly: res.filters.fresherOnly,
        internshipOnly: res.filters.internshipOnly,
        workMode: res.filters.workMode || 'All',
        requiredSkill: res.filters.requiredSkill,
        page: 1,
      };
      setDraft(updated);
      onApplyFilters(updated);
    } catch (err: unknown) {
      setAssistantMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Sorry, I could not parse that search request.',
        },
      ]);
    } finally {
      setAssistantLoading(false);
    }
  };

  const handleSubmitSearch = (e: FormEvent) => {
    e.preventDefault();
    onApplyFilters({ ...draft, page: 1 });
  };

  const hasUnsavedDraftChanges = JSON.stringify(draft) !== JSON.stringify(filters);

  return (
    <div className="space-y-5">
      {/* Conversational AI Job Search Assistant */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Bot className="w-4 h-4 text-blue-700 shrink-0" />
            <div>
              <h2 className="font-display text-sm font-bold text-[#0f2547]">
                AI Job Search Assistant
              </h2>
              <p className="text-xs text-slate-500">
                Describe the roles, city, locality, or radius you want in plain English.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAssistant((v) => !v)}
            className="px-3 py-1.5 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {showAssistant ? 'Minimize Assistant' : 'Ask AI Assistant'}
          </button>
        </div>

        {showAssistant && (
          <div className="p-5 space-y-4 bg-slate-50/50">
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => void handleSendAssistant(example)}
                  className="px-2.5 py-1 text-xs font-medium text-[#0f2547] bg-white border border-slate-200 hover:border-blue-400 rounded-md transition-colors cursor-pointer"
                >
                  {example}
                </button>
              ))}
            </div>

            <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
              {assistantMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`text-xs px-3.5 py-2 rounded-lg max-w-2xl ${
                    msg.role === 'user'
                      ? 'bg-[#0f2547] text-white ml-auto'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {msg.text}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={assistantInput}
                onChange={(e) => setAssistantInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSendAssistant();
                  }
                }}
                placeholder='e.g., "Find fresher Python jobs near Madhapur within 10 km" or "Switch to remote"'
                className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={() => void handleSendAssistant()}
                disabled={assistantLoading || !assistantInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {assistantLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Search with AI
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Advanced & Region-Specific Job Explorer Filters */}
      <form
        onSubmit={handleSubmitSearch}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              placeholder="Job title, role, or keywords (e.g., Data Analyst, React, Java Developer)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Sort jobs"
              value={draft.sort}
              onChange={(e) => {
                const nextSort = e.target.value as JobFiltersState['sort'];
                const updated = { ...draft, sort: nextSort, page: 1 };
                setDraft(updated);
                onApplyFilters(updated);
              }}
              className="px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="best_match">Sort: Relevance / Best Match</option>
              <option value="newest">Sort: Newest</option>
              <option value="salary">Sort: Highest Salary</option>
              {draft.lat !== null && <option value="distance">Sort: Nearest Location</option>}
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              {showFilters ? 'Hide Filters' : 'Filters'}
            </button>

            <button
              type="button"
              onClick={onRefreshFeeds}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-[#0f2547] border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh Feeds
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="pt-4 border-t border-slate-200 space-y-5">
            {/* Region-Specific Hierarchy + Geolocation */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0f2547] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-blue-700" />
                  Region-Specific Location Explorer (Country → State → City → Locality → Nearby)
                </p>
                <button
                  type="button"
                  onClick={handleRequestMyLocation}
                  disabled={geoLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  {geoLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Crosshair className="w-3.5 h-3.5 text-blue-700" />
                  )}
                  Use My Location (With Consent)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <select
                  aria-label="Country"
                  value={draft.country}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      country: e.target.value,
                      state: '',
                      city: '',
                      locality: '',
                      lat: null,
                      lon: null,
                      locationLabel: '',
                    })
                  }
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
                >
                  <option value="">Country: All Regions</option>
                  {countryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="State or Province"
                  value={draft.state}
                  disabled={!selectedCountryNode}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      state: e.target.value,
                      city: '',
                      locality: '',
                      lat: null,
                      lon: null,
                      locationLabel: '',
                    })
                  }
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 disabled:bg-slate-50"
                >
                  <option value="">State / Province: All</option>
                  {stateOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="City"
                  value={draft.city}
                  disabled={!selectedStateObj}
                  onChange={(e) => {
                    const nextCity = e.target.value;
                    const cityObj = selectedStateObj?.cities[nextCity];
                    setDraft({
                      ...draft,
                      city: nextCity,
                      locality: '',
                      lat: cityObj?.lat ?? null,
                      lon: cityObj?.lon ?? null,
                      locationLabel: nextCity ? `${nextCity}, ${draft.state}, ${draft.country}` : '',
                    });
                  }}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 disabled:bg-slate-50"
                >
                  <option value="">City: All</option>
                  {cityOptions.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Locality"
                  value={draft.locality}
                  disabled={!selectedCityObj}
                  onChange={(e) => {
                    const nextLoc = e.target.value;
                    const locObj = localityOptions.find((l) => l.name === nextLoc);
                    setDraft({
                      ...draft,
                      locality: nextLoc,
                      lat: locObj?.lat ?? selectedCityObj?.lat ?? null,
                      lon: locObj?.lon ?? selectedCityObj?.lon ?? null,
                      locationLabel: nextLoc
                        ? `${nextLoc}, ${draft.city}, ${draft.country}`
                        : draft.locationLabel,
                    });
                  }}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 disabled:bg-slate-50"
                >
                  <option value="">Locality: Any Area</option>
                  {localityOptions.map((loc) => (
                    <option key={loc.name} value={loc.name}>
                      {loc.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Nearby Search Radius"
                  value={draft.radiusKm}
                  disabled={draft.lat === null}
                  onChange={(e) =>
                    setDraft({ ...draft, radiusKm: Number(e.target.value) })
                  }
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 disabled:bg-slate-50"
                >
                  <option value={0}>Nearby Radius: Exact / All</option>
                  <option value={10}>Within 10 km</option>
                  <option value={25}>Within 25 km</option>
                  <option value={50}>Within 50 km</option>
                  <option value={100}>Within 100 km</option>
                  <option value={250}>Within 250 km</option>
                </select>
              </div>

              {/* Custom Geocode Search */}
              <div className="relative flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={geoQuery}
                    onChange={(e) => setGeoQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleGeoLookup();
                      }
                    }}
                    placeholder="Or search any city, locality, or pincode to search nearby (e.g., Madhapur Hyderabad)..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleGeoLookup()}
                  disabled={geoLoading || !geoQuery.trim()}
                  className="px-3 py-1.5 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  Find Area Coordinates
                </button>
              </div>

              {geoError && <p className="text-xs text-red-700">{geoError}</p>}

              {geoSuggestions.length > 0 && (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 bg-white">
                  {geoSuggestions.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectGeoSuggestion(s)}
                      className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center justify-between"
                    >
                      <span className="truncate">{s.label}</span>
                      <span className="font-mono-num text-slate-400 shrink-0 ml-2">
                        {s.lat.toFixed(2)}, {s.lon.toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {draft.lat !== null && (
                <div className="flex items-center justify-between text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5">
                  <span>
                    Active geo origin: <strong>{draft.locationLabel || `${draft.city || 'Coordinates'}`}</strong>
                    {draft.radiusKm > 0 ? ` · Radius ≤ ${draft.radiusKm} km` : ' · Set radius to filter by distance'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        lat: null,
                        lon: null,
                        radiusKm: 0,
                        locationLabel: '',
                      })
                    }
                    className="font-semibold hover:underline cursor-pointer ml-3"
                  >
                    Clear Geo
                  </button>
                </div>
              )}
            </div>

            {/* Role, Skills, Compensation, Education, Sources */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
              <input
                type="text"
                value={draft.company}
                onChange={(e) => setDraft({ ...draft, company: e.target.value })}
                placeholder="Company name (e.g., Stripe, GitLab)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={draft.requiredSkill}
                onChange={(e) => setDraft({ ...draft, requiredSkill: e.target.value })}
                placeholder="Required skills (e.g., Python, SQL)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <select
                aria-label="Job Source"
                value={draft.source}
                onChange={(e) => setDraft({ ...draft, source: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="All">Source: All Live Sources</option>
                {availableSources.map((src) => (
                  <option key={src} value={src}>
                    Source: {src}
                  </option>
                ))}
              </select>
              <select
                aria-label="Job Sector"
                value={draft.sector}
                onChange={(e) => setDraft({ ...draft, sector: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="All">Sector: All (Private &amp; Govt)</option>
                <option value="Private">Private Sector</option>
                <option value="Government">Government / Public</option>
                <option value="Internship">Internship Programs</option>
              </select>

              <select
                aria-label="Experience level"
                value={draft.experienceLevel}
                onChange={(e) => setDraft({ ...draft, experienceLevel: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="All">Experience: All Levels</option>
                <option value="Fresher">Fresher (0–1 yr)</option>
                <option value="Junior">Junior (0–2 yrs)</option>
                <option value="Mid-Level">Mid-Level (2–5 yrs)</option>
                <option value="Senior">Senior (4+ yrs)</option>
                <option value="Lead">Lead / Principal</option>
              </select>

              <select
                aria-label="Employment type"
                value={draft.employmentType}
                onChange={(e) => setDraft({ ...draft, employmentType: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="All">Employment Type: All</option>
                <option value="Full-time">Full-time</option>
                <option value="Internship">Internship</option>
                <option value="Contract">Contract</option>
                <option value="Part-time">Part-time</option>
              </select>

              <select
                aria-label="Work mode"
                value={draft.workMode}
                onChange={(e) => setDraft({ ...draft, workMode: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="All">Work Mode: All</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>

              <select
                aria-label="Educational qualification"
                value={draft.education}
                onChange={(e) => setDraft({ ...draft, education: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="All">Education: All</option>
                <option value="Bachelor">Bachelor&apos;s Degree</option>
                <option value="Master">Master&apos;s Degree</option>
                <option value="PhD">PhD / Doctorate</option>
                <option value="Diploma">Diploma / Associate</option>
                <option value="Any">Skills-Based / Any</option>
              </select>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={draft.minSalary || ''}
                  onChange={(e) =>
                    setDraft({ ...draft, minSalary: Number(e.target.value) || 0 })
                  }
                  placeholder="Min salary"
                  className="w-1/2 px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={draft.maxSalary || ''}
                  onChange={(e) =>
                    setDraft({ ...draft, maxSalary: Number(e.target.value) || 0 })
                  }
                  placeholder="Max salary"
                  className="w-1/2 px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                />
              </div>

              <select
                aria-label="Date posted"
                value={draft.datePosted}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    datePosted: e.target.value as JobFiltersState['datePosted'],
                  })
                }
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="all">Date Posted: Any Time</option>
                <option value="24h">Last 24 Hours</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
              </select>

              <div className="sm:col-span-2 flex flex-wrap items-center gap-4 px-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.fresherOnly}
                    onChange={(e) =>
                      setDraft({ ...draft, fresherOnly: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-slate-300 text-[#0f2547]"
                  />
                  Fresher jobs only
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.internshipOnly}
                    onChange={(e) =>
                      setDraft({ ...draft, internshipOnly: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-slate-300 text-[#0f2547]"
                  />
                  Internships only
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.hideExpired}
                    onChange={(e) =>
                      setDraft({ ...draft, hideExpired: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-slate-300 text-[#0f2547]"
                  />
                  Hide expired
                </label>
              </div>
            </div>

            {/* Explicit Apply Filters & Reset Filters Action Row */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {hasUnsavedDraftChanges
                  ? 'Filter changes ready — click Apply Filters to update results.'
                  : 'Filters synced with live job feed.'}
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetFilters();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Filters
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5" />
                  Apply Filters
                </button>
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Official Partner Portals Quick-Launch Directory */}
      {sourceDirectory.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0f2547]">
              Official External Portal Search (Pre-filled with your active query &amp; city)
            </p>
            <button
              type="button"
              onClick={() => setShowPortals((v) => !v)}
              className="text-xs text-slate-500 hover:text-[#0f2547] cursor-pointer"
            >
              {showPortals ? 'Hide' : 'Show'}
            </button>
          </div>
          {showPortals && (
            <div className="flex flex-wrap gap-2">
              {sourceDirectory.map((item) => (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0f2547] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  <span>{item.name}</span>
                  <span className="text-slate-400">({item.type})</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Compare Bar */}
      {comparedJobs.length > 0 && (
        <div className="bg-[#0f2547] text-white rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm font-medium">
            Selected {comparedJobs.length} of 3 jobs for side-by-side comparison
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              disabled={comparedJobs.length < 2}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-white text-[#0f2547] rounded-lg disabled:opacity-50 cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5" />
              Compare ({comparedJobs.length})
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {/* Total Matching Count & Active Source Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 px-1">
        <span className="tabular-nums font-medium text-slate-700">
          {totalMatching} matching live jobs{totalAvailable > 0 ? ` (filtered from ${totalAvailable} verified listings)` : ''}
          {hasActiveResume ? ' · Ranked by AI compatibility' : ''}
        </span>
        <span className="truncate">
          Live Feeds: {availableSources.join(', ') || 'Company Career Pages, Remotive, Arbeitnow, RemoteOK, Jobicy, Himalayas'}
        </span>
      </div>

      {/* Job List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="font-display text-base font-bold text-[#0f2547]">
            No matching live jobs found for these filter criteria
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Try expanding your location radius, switching Work Mode to All, or searching via the official Partner Portals above.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0f2547] rounded-lg cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => {
            const savedRecord = savedJobsMap.get(job.id);
            const isSaved = Boolean(savedRecord?.isSaved);
            const isCompared = compareIds.includes(job.id);
            const comp = job.compatibility;
            const safeApplyUrl = /^https?:\/\//i.test(job.applyUrl) ? job.applyUrl : '#';

            return (
              <article
                key={job.id}
                className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <CompanyMark name={job.companyName} logo={job.companyLogo} />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <button
                          type="button"
                          onClick={() => onOpenJobDetail(job)}
                          className="font-display text-base font-bold text-[#0f2547] hover:text-blue-700 text-left cursor-pointer"
                        >
                          {job.title}
                        </button>
                        <span className="text-sm font-medium text-slate-700">
                          {job.companyName}
                        </span>
                        {job.isExpired && (
                          <span className="text-xs font-semibold text-red-700">
                            · Expired
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500">
                        {job.location}
                        {job.distanceKm != null ? ` (${job.distanceKm} km away)` : ''} · {job.workMode} ·{' '}
                        {job.jobType} · {job.sector} · {job.experienceRequired} ·{' '}
                        {job.educationRequirement}
                        {job.salaryText ? ` · ${job.salaryText}` : ''} ·{' '}
                        {job.sourceDetail || job.source} · Posted{' '}
                        {new Date(job.publishedAt).toLocaleDateString()}
                      </p>

                      <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {job.description}
                      </p>

                      <div className="pt-1 text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">Required Skills: </span>
                        <span>{job.requiredSkills.slice(0, 7).join(' · ') || job.category}</span>
                      </div>

                      {comp && (
                        <div className="pt-1 text-xs text-slate-600 space-y-0.5">
                          <div>
                            <span className="font-semibold text-emerald-700">
                              Matching ({comp.matchingSkills.length}):{' '}
                            </span>
                            <span>
                              {comp.matchingSkills.slice(0, 4).join(', ') || 'Role alignment'}
                            </span>
                            {comp.missingSkills.length > 0 && (
                              <>
                                <span className="mx-2 text-slate-300">|</span>
                                <span className="font-semibold text-amber-700">
                                  Missing ({comp.missingSkills.length}):{' '}
                                </span>
                                <span>{comp.missingSkills.slice(0, 4).join(', ')}</span>
                              </>
                            )}
                          </div>
                          {comp.recommendationReasons[0] && (
                            <p className="text-slate-500">Why it matches: {comp.recommendationReasons[0]}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Action Column */}
                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0 lg:min-w-[215px]">
                    {comp ? (
                      <div className="text-left lg:text-right">
                        <p
                          className={`font-display text-2xl font-bold tabular-nums ${
                            comp.overallScore >= 95
                              ? 'text-emerald-700'
                              : comp.overallScore >= 80
                                ? 'text-blue-700'
                                : comp.overallScore >= 65
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                          }`}
                        >
                          {comp.overallScore}%
                        </p>
                        <p className="text-xs font-semibold text-slate-600">{comp.tier}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">Build or upload resume for score</span>
                    )}

                    <div className="flex flex-wrap items-center gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => toggleCompare(job.id)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          isCompared
                            ? 'border-[#0f2547] bg-[#0f2547] text-white'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {isCompared ? 'Comparing' : 'Compare'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleSave(job)}
                        aria-label={isSaved ? 'Remove from saved jobs' : 'Save job'}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          isSaved
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenOptimizer(job)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0f2547] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Optimize
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenJobDetail(job)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0f2547] hover:bg-[#173566] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Details &amp; Apply
                      </button>
                    </div>

                    <div className="hidden lg:flex items-center gap-3 text-xs">
                      <select
                        aria-label={`Application status for ${job.title}`}
                        value={savedRecord?.status || 'Interested'}
                        onChange={(e) =>
                          onUpdateStatus(job, e.target.value as ApplicationStatus)
                        }
                        className="px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-700"
                      >
                        <option value="Saved">Status: Saved</option>
                        <option value="Interested">Status: Interested</option>
                        <option value="Applied">Status: Applied</option>
                        <option value="Assessment">Status: Assessment</option>
                        <option value="Interview">Status: Interview</option>
                        <option value="Selected">Status: Selected</option>
                        <option value="Rejected">Status: Rejected</option>
                      </select>
                      <a
                        href={safeApplyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800"
                      >
                        Original Link
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {/* Pagination & Load More */}
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-slate-600 tabular-nums">
              Page {page} of {totalPages} · Showing {jobs.length} of {totalMatching} matching jobs
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onApplyFilters({ ...filters, page: Math.max(1, page - 1) })}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onApplyFilters({ ...filters, page: Math.min(totalPages, page + 1) })}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              {jobs.length < totalMatching && (
                <button
                  type="button"
                  onClick={() =>
                    onApplyFilters({
                      ...filters,
                      page: 1,
                      pageSize: Math.min(200, filters.pageSize + 25),
                    })
                  }
                  className="px-3 py-1.5 text-xs font-semibold bg-[#0f2547] text-white rounded-lg cursor-pointer"
                >
                  Load More (+25)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Job Comparison Modal */}
      {showCompareModal && comparedJobs.length >= 2 && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-5xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0f2547]">
                Job Opportunity Comparison
              </h3>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-auto p-6">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-3 pr-4 font-semibold text-slate-500 w-40">Criteria</th>
                    {comparedJobs.map((j) => (
                      <th key={j.id} className="py-3 px-4 font-display font-bold text-[#0f2547]">
                        {j.title}
                        <div className="text-xs font-normal text-slate-500 mt-0.5">
                          {j.companyName} · {j.source}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">AI Match Score</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 font-mono-num font-bold text-[#0f2547]">
                        {j.compatibility
                          ? `${j.compatibility.overallScore}% (${j.compatibility.tier})`
                          : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Work Mode &amp; Location</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 text-slate-700">
                        {j.workMode} · {j.location}
                        {j.distanceKm != null ? ` (${j.distanceKm} km)` : ''}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Salary</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 font-mono-num text-slate-700">
                        {j.salaryText || 'Not listed'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Experience &amp; Edu</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 text-slate-700 text-xs">
                        {j.experienceRequired} ({j.experienceTier}) · {j.educationRequirement}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Matching Skills</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 text-emerald-700 text-xs">
                        {j.compatibility?.matchingSkills.join(', ') || '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Missing Skills</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4 text-amber-700 text-xs">
                        {j.compatibility?.missingSkills.join(', ') || 'None'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-600">Actions</td>
                    {comparedJobs.map((j) => (
                      <td key={j.id} className="py-3 px-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowCompareModal(false);
                              onOpenOptimizer(j);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-[#0f2547] rounded-md cursor-pointer"
                          >
                            Optimize Resume
                          </button>
                          <a
                            href={/^https?:\/\//i.test(j.applyUrl) ? j.applyUrl : '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#0f2547] text-white rounded-md"
                          >
                            Apply <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
