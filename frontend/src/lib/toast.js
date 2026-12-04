const listeners = new Set()
let toasts = []

function emit() {
  const snapshot = [...toasts]
  listeners.forEach((listener) => {
    try {
      listener(snapshot)
    } catch {
      // ignore listener errors
    }
  })
}

export function showToast(message, type = 'success', duration = 3500) {
  if (!message) return
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  toasts = [...toasts, { id, message: String(message), type }]
  emit()
  window.setTimeout(() => {
    toasts = toasts.filter((toast) => toast.id !== id)
    emit()
  }, duration)
}

export function dismissToast(id) {
  toasts = toasts.filter((toast) => toast.id !== id)
  emit()
}

export function subscribeToasts(listener) {
  listeners.add(listener)
  listener([...toasts])
  return () => listeners.delete(listener)
}
