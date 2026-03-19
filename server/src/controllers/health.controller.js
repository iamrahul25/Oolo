function getHealth(_req, res) {
  return res.json({ ok: true })
}

function getHealthAlias(_req, res) {
  return res.json({ status: 'ok', ok: true })
}

module.exports = { getHealth, getHealthAlias }

