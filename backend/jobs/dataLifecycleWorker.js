import { config } from '../config.js'
import { logServerError } from '../lib/redactedLogger.js'
import { runDueJobs } from '../services/dataLifecycleService.js'

let timer = null
let polling = false

export function startDataLifecycleWorker(options = {}) {
  const activeConfig = { ...config, ...(options.config || {}) }
  if (!activeConfig.dataLifecycleWorkerEnabled) {
    return { started: false, reason: 'disabled' }
  }
  if (timer) return { started: false, reason: 'already_started' }

  const intervalMs = Math.max(1, Number(options.intervalMs) || 60_000)
  const runner = typeof options.runDueJobs === 'function' ? options.runDueJobs : runDueJobs

  timer = setInterval(async () => {
    if (polling) return
    polling = true
    try {
      await runner(options.runOptions || {})
    } catch (error) {
      logServerError('data_lifecycle_worker_poll_failed', {
        name: error?.name || 'Error',
        code: error?.code || 'WORKER_POLL_FAILED',
        message: 'Data lifecycle worker poll failed.',
        details: '',
      })
    } finally {
      polling = false
    }
  }, intervalMs)

  return { started: true, reason: 'enabled', intervalMs }
}

export function stopDataLifecycleWorker() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  polling = false
  return { stopped: true }
}
