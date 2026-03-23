import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Bug,
  Lightbulb,
  TrendingUp,
  Palette,
  LayoutGrid,
  PlusSquare,
  RefreshCw,
  ThumbsUp,
  CheckCircle2,
  Pencil,
  Trash2,
  X,
  Save,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { ROUTES } from '../../routes'
import { fetchMe, fetchWithAuth, getStoredToken, getStoredUser } from '../../lib/authApi'
import Toast from '../Toast'

const PAGE_SIZE = 50
const MAX_DETAILS_WORDS = 1000
const DETAILS_PREVIEW_LENGTH = 200

const CATEGORIES = ['Feature Request', 'Bug Report', 'Improvement', 'UI/UX Suggestion', 'Other'] as const

const CATEGORY_CONFIG: Record<
  string,
  { Icon: typeof Lightbulb; color: string; bg: string }
> = {
  'Bug Report': { Icon: Bug, color: '#dc2626', bg: '#fef2f2' },
  'Feature Request': { Icon: Lightbulb, color: '#ca8a04', bg: '#fefce8' },
  Improvement: { Icon: TrendingUp, color: '#059669', bg: '#ecfdf5' },
  'UI/UX Suggestion': { Icon: Palette, color: '#7c3aed', bg: '#f5f3ff' },
  Other: { Icon: LayoutGrid, color: '#64748b', bg: '#f1f5f9' },
}

export type Suggestion = {
  id: string
  title: string
  category: string
  details: string
  authorId: string
  authorName: string
  authorImageUrl: string
  upvotes: number
  hasVoted: boolean
  createdAt: string
  updatedAt: string
}

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length
}

function matchesCategory(s: Suggestion, categoryFilter: string) {
  if (!categoryFilter) return true
  return (s.category || '') === categoryFilter
}

function formatTimeAgo(dateStr: string) {
  const d = new Date(dateStr)
  const now = Date.now()
  const diffMs = now - d.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)
  if (diffMins < 60) return `${diffMins} min ago`
  if (diffHours < 24) return `${diffHours} hours ago`
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`
  return d.toLocaleDateString()
}

function SuggestionDescription({ text, isLight }: { text: string; isLight: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const displayText = text || 'No description.'
  const isLong = displayText.length > DETAILS_PREVIEW_LENGTH
  const preview = isLong ? `${displayText.slice(0, DETAILS_PREVIEW_LENGTH).trim()}…` : displayText
  const shown = expanded ? displayText : preview
  return (
    <div className="mb-4">
      <p
        className={`text-sm leading-relaxed whitespace-pre-wrap ${
          isLight ? 'text-slate-600' : 'text-slate-400'
        }`}
      >
        {shown}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  )
}

export default function SuggestionsPage() {
  const navigate = useNavigate()
  const { isDark } = useTheme()
  const isLight = !isDark

  const [authReady, setAuthReady] = useState(false)
  const [userId, setUserId] = useState<string | null>(() => getStoredUser()?.id ?? null)

  const [view, setView] = useState<'board' | 'my'>('board')
  const [sort, setSort] = useState('top')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [mobileFormOpen, setMobileFormOpen] = useState(false)
  const [isNarrow, setIsNarrow] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  )

  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [moderator, setModerator] = useState(false)

  const [form, setForm] = useState({
    title: '',
    category: 'Feature Request' as string,
    details: '',
  })
  const [submitting, setSubmitting] = useState(false)

  const [editTarget, setEditTarget] = useState<Suggestion | null>(null)
  const [editForm, setEditForm] = useState({ title: '', category: 'Feature Request', details: '' })
  const [editSubmitting, setEditSubmitting] = useState(false)

  const [toast, setToast] = useState<{ visible: boolean; message: string; type: 'info' | 'success' | 'error' | 'warning' }>(
    { visible: false, message: '', type: 'info' }
  )
  const showToast = useCallback((message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') => {
    setToast({ visible: true, message, type })
  }, [])
  const hideToast = useCallback(() => {
    setToast((p) => ({ ...p, visible: false }))
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)')
    const onChange = () => setIsNarrow(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      navigate(ROUTES.SIGN_IN, { replace: true })
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const me = await fetchMe()
        if (cancelled) return
        if (me) setUserId(me.id ?? null)
      } finally {
        if (!cancelled) setAuthReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [navigate])

  const fetchBoardPage = useCallback(
    async (skip: number, append: boolean) => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), skip: String(skip) })
      const res = await fetchWithAuth(`/api/suggestions?${params}`)
      if (!res.ok) throw new Error('Failed to fetch suggestions')
      const data = (await res.json()) as {
        suggestions: Suggestion[]
        total: number
        moderator?: boolean
      }
      setModerator(!!data.moderator)
      const next = data.suggestions || []
      setTotal(data.total ?? 0)
      if (append) {
        setSuggestions((prev) => [...prev, ...next])
      } else {
        setSuggestions(next)
      }
    },
    []
  )

  const fetchMine = useCallback(async () => {
    const res = await fetchWithAuth('/api/suggestions/my')
    if (!res.ok) throw new Error('Failed to fetch your suggestions')
    const data = (await res.json()) as { suggestions: Suggestion[]; moderator?: boolean }
    setModerator(!!data.moderator)
    setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : [])
    setTotal(Array.isArray(data.suggestions) ? data.suggestions.length : 0)
  }, [])

  useEffect(() => {
    if (!authReady) return
    let cancelled = false
    ;(async () => {
      setLoading(true)
      try {
        if (view === 'board') {
          await fetchBoardPage(0, false)
        } else {
          await fetchMine()
        }
      } catch {
        if (!cancelled) showToast('Could not load suggestions.', 'error')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [authReady, view, fetchBoardPage, fetchMine, showToast])

  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      if (view === 'board') {
        await fetchBoardPage(0, false)
      } else {
        await fetchMine()
      }
      showToast('List refreshed.', 'success')
    } catch {
      showToast('Unable to refresh.', 'error')
    } finally {
      setRefreshing(false)
    }
  }, [view, fetchBoardPage, fetchMine, showToast])

  const handleLoadMore = useCallback(async () => {
    if (view !== 'board' || loadingMore || suggestions.length >= total) return
    setLoadingMore(true)
    try {
      await fetchBoardPage(suggestions.length, true)
    } catch {
      showToast('Could not load more.', 'error')
    } finally {
      setLoadingMore(false)
    }
  }, [view, loadingMore, suggestions.length, total, fetchBoardPage, showToast])

  const updateSuggestionLocal = useCallback((id: string, patch: Partial<Suggestion>) => {
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }, [])

  const removeSuggestionLocal = useCallback((id: string) => {
    setSuggestions((prev) => prev.filter((s) => s.id !== id))
    setTotal((t) => Math.max(0, t - 1))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) {
      showToast('Title is required.', 'error')
      return
    }
    const wc = wordCount(form.details)
    if (wc > MAX_DETAILS_WORDS) {
      showToast(`Details must be ${MAX_DETAILS_WORDS} words or fewer (${wc} now).`, 'error')
      return
    }
    const u = getStoredUser()
    setSubmitting(true)
    try {
      const res = await fetchWithAuth('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title.trim(),
          category: form.category,
          details: form.details.trim(),
          authorName: u?.name || u?.email || 'Anonymous',
          authorImageUrl: u?.picture || '',
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error((err as { error?: string }).error || 'Submit failed')
      }
      showToast('Suggestion submitted.', 'success')
      setForm({ title: '', category: 'Feature Request', details: '' })
      setMobileFormOpen(false)
      if (view === 'board') {
        await fetchBoardPage(0, false)
      } else {
        await fetchMine()
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submit failed', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleVote = async (id: string) => {
    try {
      const res = await fetchWithAuth(`/api/suggestions/${id}/vote`, { method: 'POST' })
      if (!res.ok) return
      const data = (await res.json()) as { upvotes: number; hasVoted: boolean }
      updateSuggestionLocal(id, { upvotes: data.upvotes, hasVoted: data.hasVoted })
    } catch {
      /* ignore */
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this suggestion? This cannot be undone.')) return
    try {
      const res = await fetchWithAuth(`/api/suggestions/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error((err as { error?: string }).error || 'Delete failed')
      }
      removeSuggestionLocal(id)
      showToast('Deleted.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error')
    }
  }

  const openEdit = (s: Suggestion) => {
    setEditTarget(s)
    setEditForm({
      title: s.title || '',
      category: s.category || 'Feature Request',
      details: s.details || '',
    })
  }

  const closeEdit = () => {
    setEditTarget(null)
  }

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTarget) return
    if (!editForm.title.trim()) {
      showToast('Title is required.', 'error')
      return
    }
    const wc = wordCount(editForm.details)
    if (wc > MAX_DETAILS_WORDS) {
      showToast(`Details must be ${MAX_DETAILS_WORDS} words or fewer.`, 'error')
      return
    }
    setEditSubmitting(true)
    try {
      const res = await fetchWithAuth(`/api/suggestions/${editTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editForm.title.trim(),
          category: editForm.category,
          details: editForm.details.trim(),
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error((err as { error?: string }).error || 'Update failed')
      }
      const updated = (await res.json()) as Suggestion
      updateSuggestionLocal(editTarget.id, updated)
      showToast('Saved.', 'success')
      closeEdit()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error')
    } finally {
      setEditSubmitting(false)
    }
  }

  const displayed = useMemo(() => {
    const filtered = suggestions.filter((s) => matchesCategory(s, categoryFilter))
    const uid = userId
    switch (sort) {
      case 'new':
        return [...filtered].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      case 'oldest':
        return [...filtered].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      case 'top':
        return [...filtered].sort((a, b) => (b.upvotes ?? 0) - (a.upvotes ?? 0))
      case 'mine':
        return [...filtered]
          .filter((s) => uid && s.authorId === uid)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      default:
        return filtered
    }
  }, [suggestions, categoryFilter, sort, userId])

  const pageBg = isLight ? 'bg-[#FAF9F6] text-slate-800' : 'bg-[#0d1117] text-slate-200'
  const cardBg = isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#161b22] border-slate-800 shadow-lg shadow-black/20'
  const inputClass = isLight
    ? 'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none'
    : 'w-full rounded-lg border border-slate-700 bg-[#0d1117] px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 outline-none'

  if (!getStoredToken()) {
    return null
  }

  return (
    <div className={`h-[100dvh] max-h-[100dvh] flex flex-col overflow-hidden ${pageBg}`}>
      <header
        className={`shrink-0 z-20 backdrop-blur-xl border-b ${
          isLight ? 'bg-[#FAF9F6]/95 border-slate-200' : 'bg-[#0d1117]/95 border-slate-800'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className={`flex items-center gap-2 text-sm font-medium ${
              isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ArrowLeft size={18} />
            Back
          </button>
          <div className={`h-5 w-px ${isLight ? 'bg-slate-300' : 'bg-slate-700'}`} />
          <Link to={ROUTES.HOME} className="flex items-center gap-2">
            <img src="/images/logo-icon-removed-bg.webp" alt="" className="w-7 h-7 rounded-lg object-contain" />
            <span className="font-bold">Oolo</span>
          </Link>
          <span className={`text-sm ml-auto ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>Suggestions</span>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain [-webkit-overflow-scrolling:touch]">
        <main className="max-w-5xl mx-auto px-4 py-8 pb-10">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar — post form */}
          <aside className="w-full lg:w-[320px] shrink-0">
            <div className={`rounded-xl border p-5 ${cardBg}`}>
              {isNarrow && !mobileFormOpen ? (
                <button
                  type="button"
                  onClick={() => setMobileFormOpen(true)}
                  className="w-full flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 text-sm"
                >
                  <PlusSquare size={18} />
                  Post a suggestion
                </button>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Post a suggestion</h2>
                    {isNarrow && (
                      <button
                        type="button"
                        onClick={() => setMobileFormOpen(false)}
                        className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        aria-label="Close form"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                  <p className={`text-xs mb-4 ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
                    Help us prioritize what to build next.
                  </p>
                  <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Title</label>
                      <input
                        type="text"
                        className={`mt-1 ${inputClass}`}
                        placeholder="Short, descriptive title"
                        value={form.title}
                        onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Category</label>
                      <select
                        className={`mt-1 ${inputClass}`}
                        value={form.category}
                        onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
                        <span>Details</span>
                        <span
                          className={
                            wordCount(form.details) > MAX_DETAILS_WORDS ? 'text-red-600 dark:text-red-400' : 'opacity-70'
                          }
                        >
                          {wordCount(form.details)} / {MAX_DETAILS_WORDS} words
                        </span>
                      </label>
                      <textarea
                        className={`mt-1 ${inputClass} min-h-[120px] resize-y`}
                        placeholder="Explain your idea or report the issue…"
                        rows={5}
                        value={form.details}
                        onChange={(e) => setForm((f) => ({ ...f, details: e.target.value }))}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex items-center justify-center gap-2 w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold py-2.5 text-sm"
                    >
                      <PlusSquare size={18} />
                      {submitting ? 'Submitting…' : 'Submit'}
                    </button>
                  </form>
                </>
              )}

              <div className={`mt-6 pt-6 border-t ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-3">View</p>
                <button
                  type="button"
                  onClick={() => setView('board')}
                  className={`w-full text-left text-sm font-medium py-2 rounded-lg px-2 transition-colors ${
                    view === 'board'
                      ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10'
                      : isLight
                        ? 'text-slate-600 hover:bg-slate-50'
                        : 'text-slate-400 hover:bg-slate-800/80'
                  }`}
                >
                  Community board
                </button>
                <button
                  type="button"
                  onClick={() => setView('my')}
                  className={`w-full text-left text-sm font-medium py-2 rounded-lg px-2 transition-colors ${
                    view === 'my'
                      ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10'
                      : isLight
                        ? 'text-slate-600 hover:bg-slate-50'
                        : 'text-slate-400 hover:bg-slate-800/80'
                  }`}
                >
                  My submissions
                </button>
              </div>
            </div>
          </aside>

          {/* Board */}
          <section className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-3 mb-6">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {view === 'my' ? 'My submissions' : 'Community board'}
              </h1>
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                  isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {displayed.length}
              </span>
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={refreshing || loading}
                className={`ml-auto inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg transition-colors ${
                  isLight ? 'bg-slate-200 hover:bg-slate-300 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                } disabled:opacity-50`}
              >
                <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
                Reload
              </button>
            </div>

            {view === 'board' && (
              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl border mb-6 ${
                  isLight ? 'bg-gradient-to-br from-slate-50 to-slate-100 border-slate-200' : 'bg-gradient-to-br from-slate-900/80 to-slate-900 border-slate-800'
                }`}
              >
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1">Sort</label>
                  <select className={inputClass} value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value="top">Top</option>
                    <option value="new">Newest</option>
                    <option value="oldest">Oldest</option>
                    <option value="mine">My suggestions</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                    Category
                  </label>
                  <select
                    className={inputClass}
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="">All categories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {loading ? (
              <p className={`text-center py-12 text-sm ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
                Loading…
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {displayed.map((s) => {
                  const cfg = CATEGORY_CONFIG[s.category] || CATEGORY_CONFIG.Other
                  const CatIcon = cfg.Icon
                  const canEdit = Boolean(userId && s.authorId === userId)
                  const canDelete = Boolean(userId && (s.authorId === userId || moderator))

                  return (
                    <article
                      key={s.id}
                      className={`rounded-xl border p-5 flex flex-col gap-4 transition-shadow hover:shadow-md ${cardBg}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 pr-2 flex-1 min-w-0">
                            {s.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 shrink-0 justify-end">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(s)}
                                className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
                                aria-label="Edit"
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(s.id)}
                                className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
                                aria-label="Delete"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                              style={{ color: cfg.color, backgroundColor: cfg.bg }}
                            >
                              <CatIcon size={14} aria-hidden />
                              {s.category}
                            </span>
                          </div>
                        </div>
                        <SuggestionDescription text={s.details} isLight={isLight} />
                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-slate-500">
                          <button
                            type="button"
                            onClick={() => void handleVote(s.id)}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                              s.hasVoted
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                            }`}
                          >
                            {s.hasVoted ? <CheckCircle2 size={18} /> : <ThumbsUp size={18} />}
                            <span>Upvote ({s.upvotes ?? 0})</span>
                          </button>
                          <div className="flex items-center gap-2">
                            {s.authorImageUrl ? (
                              <img
                                src={s.authorImageUrl}
                                alt=""
                                className="w-6 h-6 rounded-full object-cover border border-white/20"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-[10px] text-slate-600 dark:text-slate-300">
                                {(s.authorName || '?').charAt(0).toUpperCase()}
                              </span>
                            )}
                            <span>{formatTimeAgo(s.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

            {view === 'board' && !loading && suggestions.length > 0 && suggestions.length < total && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => void handleLoadMore()}
                  disabled={loadingMore}
                  className={`px-8 py-3 rounded-full text-xs font-bold border transition-colors ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      : 'bg-[#161b22] border-slate-700 text-slate-300 hover:bg-slate-800'
                  } disabled:opacity-50`}
                >
                  {loadingMore ? 'Loading…' : 'Load more'}
                </button>
              </div>
            )}
          </section>
        </div>
        </main>
      </div>

      {editTarget && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Edit suggestion"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeEdit()
          }}
        >
          <div
            className={`w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border p-6 shadow-2xl ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#161b22] border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-white">
                <Pencil size={20} className="text-indigo-600 dark:text-indigo-400" />
                Edit suggestion
              </h2>
              <button
                type="button"
                onClick={closeEdit}
                className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={(e) => void handleEditSave(e)} className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Title</label>
                <input
                  type="text"
                  className={`mt-1 ${inputClass}`}
                  value={editForm.title}
                  onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Category</label>
                <select
                  className={`mt-1 ${inputClass}`}
                  value={editForm.category}
                  onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <span>Details</span>
                  <span
                    className={
                      wordCount(editForm.details) > MAX_DETAILS_WORDS ? 'text-red-600' : 'opacity-70'
                    }
                  >
                    {wordCount(editForm.details)} / {MAX_DETAILS_WORDS}
                  </span>
                </label>
                <textarea
                  className={`mt-1 ${inputClass} min-h-[120px]`}
                  rows={5}
                  value={editForm.details}
                  onChange={(e) => setEditForm((f) => ({ ...f, details: e.target.value }))}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeEdit}
                  disabled={editSubmitting}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-600 text-sm font-semibold text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-60"
                >
                  <Save size={16} />
                  {editSubmitting ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Toast visible={toast.visible} message={toast.message} type={toast.type} onClose={hideToast} />
    </div>
  )
}
