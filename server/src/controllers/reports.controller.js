const { createReportAndUpdateCounts } = require('../services/reports.service')

async function postReport(req, res, { log, notifyDbUserById } = {}) {
  const {
    user_reported_id,
    user_reporter_id,
    issue_type,
    issue_detail,
    severity,
    status,
  } = req.body || {}

  try {
    const { saved, report } = await createReportAndUpdateCounts({
      userReportedId: user_reported_id,
      userReporterId: user_reporter_id,
      issueType: issue_type,
      issueDetail: issue_detail,
      severity,
      status,
    })

    if (!saved) {
      if (log) log('⚠️ Received report but DATABASE_URL is not set; skipping DB save', 'warning')
      return res.json({ ok: true, saved: false })
    }

    // Best-effort: tell the reported user to end call immediately (if connected)
    try {
      if (typeof notifyDbUserById === 'function' && user_reported_id) {
        notifyDbUserById(user_reported_id, { type: 'force_end_call', reason: 'reported' })
      }
    } catch (_notifyErr) {
      // ignore
    }

    if (log && report) {
      log(`🛡️ New report created (id=${report.id}, type=${issue_type}, severity=${report.severity})`, 'info')
    }

    return res.status(201).json({ ok: true, saved: true, report })
  } catch (e) {
    const statusCode = e && typeof e.statusCode === 'number' ? e.statusCode : 500
    if (statusCode !== 400) {
      // eslint-disable-next-line no-console
      console.error('Failed to save report:', e.message || e)
    }
    return res.status(statusCode).json({ error: 'Failed to save report', message: e.message })
  }
}

module.exports = { postReport }

