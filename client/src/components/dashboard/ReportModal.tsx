import React, { useCallback, useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { getApiBaseUrl } from '../../lib/api'
import Toast, { type ToastType } from '../Toast'

type ReportModalProps = {
  isOpen: boolean
  onClose: () => void
  theme: 'light' | 'dark'
  /** Your signaling session id; lets the server check you're really in a call with the reported person. */
  reporterSessionId?: string | null
  /** The peer's signaling session id. */
  reportedSessionId?: string | null
}

export default function ReportModal({
  isOpen,
  onClose,
  theme,
  reporterSessionId,
  reportedSessionId,
}: ReportModalProps) {
  const isLight = theme === 'light'

  const handleToastClose = useCallback(() => {
    setToast((t) => ({ ...t, visible: false }))
  }, [])

  const severityOptions = ['very low', 'low', 'medium', 'high', 'very high'] as const
  type SeverityOption = (typeof severityOptions)[number]

  const [selectedReason, setSelectedReason] = useState<string | null>(null)
  const [selectedSeverity, setSelectedSeverity] = useState<SeverityOption>('low')
  const [details, setDetails] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ visible: boolean; message: string; type: ToastType }>({
    visible: false,
    message: '',
    type: 'info',
  })

  const quickReasons = [
    'Harassment',
    'Nudity or sexual content',
    'Hate or threats',
    'Spam or scam',
    'Underage user',
    'Other',
  ] as const

  async function handleSubmit() {
    setError(null)

    if (!selectedReason && !details.trim()) {
      setError('Please select an issue type or add some details.')
      return
    }

    const payload = {
      reporter_session_id: reporterSessionId ?? null,
      reported_session_id: reportedSessionId ?? null,
      issue_type: selectedReason ?? 'Other',
      issue_detail: details.trim() || null,
      severity: selectedSeverity,
    }

    try {
      setIsSubmitting(true)
      setError(null)

      const base = getApiBaseUrl()
      const res = await fetch(`${base}/api/reports`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        const errMessage =
          (errBody as { message?: string }).message ||
          (errBody as { error?: string }).error ||
          'Failed to submit report. Please try again.'
        setError(errMessage)
        setToast({ visible: true, message: errMessage, type: 'error' })
        return
      }

      setSelectedReason(null)
      setSelectedSeverity('low')
      setDetails('')
      onClose()
      setToast({
        visible: true,
        message: 'Your report has been submitted. Thank you for helping keep Oolo safe.',
        type: 'success',
      })
    } catch (_err) {
      const errMessage = 'Something went wrong while submitting the report. Please try again.'
      setError(errMessage)
      setToast({ visible: true, message: errMessage, type: 'error' })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Reason selection is independent from severity selection.

  return (
    <>
      {isOpen && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      {/* Modal content */}
      <div
        className={`relative w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden ${
          isLight ? 'bg-white' : 'bg-[#020617] border border-slate-800'
        }`}
      >
        <div
          className={`flex items-center justify-between px-5 py-4 border-b ${
            isLight ? 'border-gray-200' : 'border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-red-100 text-red-600">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-sm font-semibold ${isLight ? 'text-gray-900' : 'text-white'}`}>
                Report & Safety
              </h2>
              <p className="text-xs text-gray-500">
                Help us keep Oolo safe for everyone.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-semibold cursor-pointer ${
              isLight ? 'hover:bg-gray-100 text-gray-500' : 'hover:bg-slate-800 text-slate-400'
            }`}
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Quick reasons */}
          <div>
            <p className={`text-xs font-semibold mb-2 ${isLight ? 'text-gray-700' : 'text-slate-200'}`}>
              What&apos;s going on?
            </p>
            <div className="flex flex-wrap gap-2">
              {quickReasons.map((reason) => {
                const isActive = selectedReason === reason
                return (
                  <button
                    type="button"
                    key={reason}
                    onClick={() => setSelectedReason(isActive ? null : reason)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      isLight
                        ? isActive
                          ? 'bg-red-100 text-red-700 border border-red-200'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        : isActive
                          ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                          : 'bg-gray-800 text-gray-200 hover:bg-gray-700'
                    }`}
                  >
                    {reason}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Severity */}
          <div>
            <p className={`text-xs font-semibold mb-2 ${isLight ? 'text-gray-700' : 'text-slate-200'}`}>
              Severity
            </p>
            <div className="flex flex-wrap gap-2">
              {severityOptions.map((opt) => {
                const isActive = selectedSeverity === opt
                return (
                  <button
                    type="button"
                    key={opt}
                    onClick={() => setSelectedSeverity(opt)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      isLight
                        ? isActive
                          ? 'bg-red-100 text-red-700 border border-red-200'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        : isActive
                          ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                          : 'bg-gray-800 text-gray-200 hover:bg-gray-700'
                    }`}
                  >
                    {opt}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Description */}
          <div>
            <p className={`text-xs font-semibold mb-1 ${isLight ? 'text-gray-700' : 'text-slate-200'}`}>
              Add details (optional)
            </p>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows={3}
              className={`w-full text-sm rounded-xl border px-3 py-2 outline-none resize-none ${
                isLight
                  ? 'border-gray-200 bg-gray-50 focus:border-[#1337ec] focus:ring-1 focus:ring-[#1337ec]/30'
                  : 'border-slate-800 bg-[#020617] focus:border-[#4f46e5] focus:ring-1 focus:ring-[#4f46e5]/40'
              }`}
              placeholder="Describe what happened so our team can review it."
            />
            {error && (
              <p className="mt-1 text-xs text-red-500">
                {error}
              </p>
            )}
          </div>

          {/* Safety tips */}
          <div
            className={`rounded-2xl p-3.5 flex items-start gap-3 ${
              isLight ? 'bg-blue-50 border border-blue-100' : 'bg-slate-900/60 border border-slate-800'
            }`}
          >
            <div className="mt-0.5">
              <ShieldAlert className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-xs leading-relaxed">
              <p className={isLight ? 'text-gray-800 font-semibold mb-1' : 'text-slate-100 font-semibold mb-1'}>
                Safety tips
              </p>
              <ul className={isLight ? 'text-gray-700 list-disc ml-4 space-y-1' : 'text-slate-300 list-disc ml-4 space-y-1'}>
                <li>Never share passwords, financial info, or private addresses.</li>
                <li>End the call immediately if someone makes you uncomfortable.</li>
                <li>Use the report button whenever something feels unsafe.</li>
              </ul>
            </div>
          </div>
        </div>

        <div
          className={`px-5 py-3 border-t flex items-center justify-end gap-3 ${
            isLight ? 'border-gray-200 bg-gray-50' : 'border-slate-800 bg-[#050816]'
          }`}
        >
          <button
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs md:text-sm font-semibold cursor-pointer ${
              isLight
                ? 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                : 'bg-transparent text-slate-200 border border-slate-700 hover:bg-slate-800'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className={`px-4 py-2 rounded-xl text-xs md:text-sm font-semibold cursor-pointer ${
              isSubmitting
                ? 'bg-red-300 text-white cursor-not-allowed'
                : 'bg-red-500 text-white hover:bg-red-600'
            }`}
          >
            {isSubmitting ? 'Submitting...' : 'Submit report'}
          </button>
        </div>
      </div>
    </div>
      )}

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onClose={handleToastClose}
        position="bottom-right"
        autoHideMs={4500}
      />
    </>
  )
}
