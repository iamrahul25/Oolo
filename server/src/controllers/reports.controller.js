const { createReport } = require('../services/reports.service')

async function postReport(req, res, { log, endCallForReport } = {}) {
  const { reporter_session_id, reported_session_id, issue_type, issue_detail, severity } = req.body || {}

  try {
    const { saved, report } = await createReport({
      issueType: issue_type,
      issueDetail: issue_detail,
      severity,
    })

    // End the reported call. The server only does this when the two sessions are
    // currently paired, so a session id alone can't be used to end someone else's call.
    try {
      if (typeof endCallForReport === 'function') {
        endCallForReport(reporter_session_id, reported_session_id)
      }
    } catch (_notifyErr) {
      // ignore
    }

    if (!saved) {
      if (log) log('⚠️ Received report but DATABASE_URL is not set; skipping DB save', 'warning')
      return res.json({ ok: true, saved: false })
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
