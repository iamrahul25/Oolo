import React, { useState } from 'react'
import { CheckCircle, CreditCard, Download, Settings as SettingsIcon, AlertCircle, Calendar, DollarSign } from 'lucide-react'

export default function BillingSettings({ theme }) {
  const isLight = theme === 'light'
  const [_showCancelModal, setShowCancelModal] = useState(false)

  const paymentHistory = [
    { date: 'Oct 12, 2023', plan: 'AnyConnect+ Monthly', amount: '$14.99', status: 'Paid' },
    { date: 'Sep 12, 2023', plan: 'AnyConnect+ Monthly', amount: '$14.99', status: 'Paid' },
    { date: 'Aug 12, 2023', plan: 'AnyConnect+ Monthly', amount: '$14.99', status: 'Paid' },
  ]

  return (
    <div className="p-6 md:p-8">
      <div className="max-w-3xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className={`text-2xl font-bold mb-2 ${isLight ? 'text-gray-900' : 'text-white'}`}>
            Subscription & Billing
          </h1>
          <p className={`text-sm ${isLight ? 'text-gray-500' : 'text-slate-400'}`}>
            Elevate your experience with AnyConnect+. Secure billing, transparent management, and premium social features.
          </p>
        </div>

        {/* Active Plan Card */}
        <div className={`p-6 rounded-2xl mb-6 border-2 ${isLight ? 'bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200' : 'bg-gradient-to-br from-blue-950/30 to-indigo-950/30 border-blue-900'}`}>
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-2">
              <CheckCircle className={`w-5 h-5 ${isLight ? 'text-green-600' : 'text-green-400'}`} />
              <span className={`text-xs font-semibold uppercase tracking-wide ${isLight ? 'text-green-700' : 'text-green-400'}`}>
                Active Plan
              </span>
            </div>
            <div className="flex gap-2">
              <button className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${isLight ? 'bg-white hover:bg-gray-50 text-gray-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}>
                <SettingsIcon className="w-3.5 h-3.5" />
                Manage
              </button>
              <button className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${isLight ? 'bg-white hover:bg-gray-50 text-gray-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}>
                <Download className="w-3.5 h-3.5" />
                Invoice
              </button>
            </div>
          </div>

          <h2 className={`text-xl font-bold mb-2 ${isLight ? 'text-gray-900' : 'text-white'}`}>
            AnyConnect+
          </h2>
          <p className={`text-sm mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Your gateway to an ad-free world with priority connections and verified status.
          </p>

          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2">
              <DollarSign className={`w-5 h-5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
              <div>
                <p className={`text-2xl font-bold ${isLight ? 'text-gray-900' : 'text-white'}`}>$14.99</p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>per month</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className={`w-5 h-5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
              <div>
                <p className={`text-sm font-medium ${isLight ? 'text-gray-900' : 'text-white'}`}>Next billing</p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>November 12, 2024</p>
              </div>
            </div>
          </div>
        </div>

        {/* Plan Details */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Plan Details
          </h2>
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-green-600' : 'text-green-400'}`} />
              <div>
                <p className={`text-sm font-medium ${isLight ? 'text-gray-900' : 'text-white'}`}>
                  Ad-free experience
                </p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                  No interruptions during your video sessions.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-green-600' : 'text-green-400'}`} />
              <div>
                <p className={`text-sm font-medium ${isLight ? 'text-gray-900' : 'text-white'}`}>
                  Priority Matching
                </p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                  Connect with highly-rated, verified users first.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-green-600' : 'text-green-400'}`} />
              <div>
                <p className={`text-sm font-medium ${isLight ? 'text-gray-900' : 'text-white'}`}>
                  Exclusive Badges
                </p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                  Stand out with the AnyConnect+ VIP badge.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Method */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Payment Method
          </h2>
          <div className={`flex items-center justify-between p-4 rounded-xl ${isLight ? 'bg-white border border-gray-200' : 'bg-slate-900 border border-slate-800'}`}>
            <div className="flex items-center gap-4">
              <div className={`w-12 h-8 rounded flex items-center justify-center ${isLight ? 'bg-gray-100' : 'bg-slate-800'}`}>
                <CreditCard className={`w-5 h-5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
              </div>
              <div>
                <p className={`text-sm font-medium ${isLight ? 'text-gray-900' : 'text-white'}`}>
                  •••• •••• •••• 4242
                </p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                  Expires 12/26
                </p>
              </div>
            </div>
            <button className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${isLight ? 'bg-gray-200 hover:bg-gray-300 text-gray-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}>
              Update
            </button>
          </div>
        </div>

        {/* Payment History */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className={`text-sm font-semibold uppercase tracking-wide ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
              Payment History
            </h2>
            <button className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${isLight ? 'bg-gray-200 hover:bg-gray-300 text-gray-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}>
              <Download className="w-3.5 h-3.5" />
              Export PDF
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className={`border-b ${isLight ? 'border-gray-200' : 'border-slate-800'}`}>
                  <th className={`text-left py-3 px-2 text-xs font-semibold ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>Date</th>
                  <th className={`text-left py-3 px-2 text-xs font-semibold ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>Plan</th>
                  <th className={`text-left py-3 px-2 text-xs font-semibold ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>Amount</th>
                  <th className={`text-left py-3 px-2 text-xs font-semibold ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>Status</th>
                </tr>
              </thead>
              <tbody>
                {paymentHistory.map((payment, i) => (
                  <tr key={i} className={`border-b ${isLight ? 'border-gray-100' : 'border-slate-800/50'}`}>
                    <td className={`py-3 px-2 text-sm ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>{payment.date}</td>
                    <td className={`py-3 px-2 text-sm ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>{payment.plan}</td>
                    <td className={`py-3 px-2 text-sm font-medium ${isLight ? 'text-gray-900' : 'text-white'}`}>{payment.amount}</td>
                    <td className={`py-3 px-2`}>
                      <span className="text-xs font-semibold text-green-500">{payment.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button className={`w-full mt-4 py-2 text-sm font-medium rounded-lg transition-colors ${isLight ? 'text-gray-600 hover:bg-gray-100' : 'text-slate-400 hover:bg-slate-800'}`}>
            Show older transactions
          </button>
        </div>

        {/* Cancel Subscription */}
        <div className={`p-6 rounded-2xl border ${isLight ? 'bg-red-50 border-red-200' : 'bg-red-950/20 border-red-900'}`}>
          <div className="flex items-start gap-3 mb-4">
            <AlertCircle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-red-600' : 'text-red-400'}`} />
            <div>
              <h2 className={`text-sm font-semibold mb-1 ${isLight ? 'text-red-700' : 'text-red-400'}`}>
                Cancel Subscription
              </h2>
              <p className={`text-xs ${isLight ? 'text-red-600' : 'text-red-400'}`}>
                If you cancel, you will lose access to premium features at the end of your billing cycle.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowCancelModal(true)}
            className={`w-full py-3 rounded-xl text-sm font-semibold transition-colors ${isLight ? 'bg-red-100 hover:bg-red-200 text-red-700' : 'bg-red-950 hover:bg-red-900 text-red-400'}`}
          >
            Cancel Anyway
          </button>
        </div>
      </div>
    </div>
  )
}
