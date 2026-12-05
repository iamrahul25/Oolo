const { createReportsRoutes } = require('./reports.routes')
const { createHealthRoutes } = require('./health.routes')
const { createMetricsRoutes } = require('./metrics.routes')
const { createTurnRoutes } = require('./turn.routes')

function mountRoutes(app, { log, endCallForReport }) {
  app.use(createReportsRoutes({ log, endCallForReport }))
  app.use(createHealthRoutes())
  app.use(createMetricsRoutes())
  app.use(createTurnRoutes())
}

module.exports = { mountRoutes }
