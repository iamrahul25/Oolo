const express = require('express')
const cors = require('cors')
const { mountRoutes } = require('./routes')

function createApp({ allowedOrigins, verifyOrigin, log, notifyDbUserById }) {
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

  mountRoutes(app, { log, notifyDbUserById })

  return app
}

module.exports = { createApp }

