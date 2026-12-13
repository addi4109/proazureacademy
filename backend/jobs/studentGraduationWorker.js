import { config } from '../config.js'
import { logServerError } from '../lib/redactedLogger.js'
import { runStudentGraduationDeletions } from '../services/studentGraduationService.js'

let timer = null
let running = false

export function startStudentGraduationWorker(options = {}) {
  const activeConfig = { ...config, ...(options.config || {}) }
  if (!activeConfig.studentGraduationWorkerEnabled) {
    return { started: false, reason: 'disabled' }
  }
  if (timer) return { started: false, reason: 'already_started' }

  const intervalMs = Math.max(
    60_000,
    Number(options.intervalMs) || Number(activeConfig.studentGraduationWorkerIntervalMs) || 24 * 60 * 60 * 1000,
  )
  const runner = typeof options.runner === 'function' ? options.runner : runStudentGraduationDeletions

  timer = setInterval(async () => {
    if (running) return
    running = true
    try {
      await runner(options.runOptions || {})
    } catch (error) {
      logServerError('student_graduation_worker_poll_failed', {
        name: error?.name || 'Error',
        code: error?.code || 'WORKER_POLL_FAILED',
        message: 'Student graduation worker poll failed.',
        details: '',
      })
    } finally {
      running = false
    }
  }, intervalMs)

  return { started: true, reason: 'enabled', intervalMs }
}

export function stopStudentGraduationWorker() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  running = false
  return { stopped: true }
}