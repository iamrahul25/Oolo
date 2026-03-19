require('dotenv').config()
const { PrismaClient } = require('@prisma/client')

// Singleton PrismaClient for the whole process.
// Keep logging minimal by default; enable query logs only when needed.
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
})

module.exports = { prisma }

