const { createAuthRoutes } = require('./auth.routes')
const { createUsersRoutes } = require('./users.routes')
const { createReportsRoutes } = require('./reports.routes')
const { createHealthRoutes } = require('./health.routes')
const { createMetricsRoutes } = require('./metrics.routes')
const { createSuggestionsRoutes } = require('./suggestions.routes')

function mountRoutes(app, { log, notifyDbUserById }) {
  app.use(createAuthRoutes({ log }))
  app.use(createUsersRoutes())
  app.use(createReportsRoutes({ log, notifyDbUserById }))
  app.use(createSuggestionsRoutes())
  app.use(createHealthRoutes())
  app.use(createMetricsRoutes())
}

module.exports = { mountRoutes }

