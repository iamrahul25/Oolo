function log(message, type = 'info') {
  const colors = {
    info: '\x1b[36m', // Cyan
    success: '\x1b[32m', // Green
    warning: '\x1b[33m', // Yellow
    error: '\x1b[31m', // Red
    reset: '\x1b[0m',
  }
  const timestamp = new Date().toISOString()
  // eslint-disable-next-line no-console
  console.log(`${colors[type] || colors.info}[${timestamp}] ${message}${colors.reset}`)
}

module.exports = { log }

