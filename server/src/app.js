const express = require('express')
const cors = require('cors')
const requestLogger = require('./middleware/requestLogger')
const { mountRoutes } = require('./routes')

function createApp({ allowedOrigins, verifyOrigin, log, endCallForReport }) {
  const app = express()

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || verifyOrigin(origin)) callback(null, true)
        else callback(new Error('Not allowed by CORS'))
      },
      credentials: true,
    })
  )

  app.use(express.json({ limit: '256kb' }))

  app.use(
    requestLogger({
      includeQuery: true,
      includeBody: true,
      includeResponse: true,
    })
  )

  mountRoutes(app, { log, endCallForReport })

  return app
}

module.exports = { createApp }

