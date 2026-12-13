import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'

const SCRIPT_ID = 'cloudflare-turnstile-script'
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAGVKWKWNuPu2BgLe'

let scriptPromise = null

function loadTurnstile() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('CAPTCHA is unavailable during server rendering.'))
  }

  if (window.turnstile?.render) {
    return Promise.resolve(window.turnstile)
  }

  if (scriptPromise) {
    return scriptPromise
  }

  scriptPromise = new Promise((resolve, reject) => {
    const finish = () => {
      if (window.turnstile?.render) resolve(window.turnstile)
      else reject(new Error('CAPTCHA failed to initialize.'))
    }
    const fail = (script) => {
      script?.remove()
      reject(new Error('CAPTCHA script could not be loaded.'))
    }
    const existingScript = document.getElementById(SCRIPT_ID)

    if (existingScript) {
      existingScript.addEventListener('load', finish, { once: true })
      existingScript.addEventListener('error', () => fail(existingScript), { once: true })
      return
    }

    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = SCRIPT_URL
    script.async = true
    script.onload = finish
    script.onerror = () => fail(script)
    document.head.appendChild(script)
  }).catch((error) => {
    scriptPromise = null
    throw error
  })

  return scriptPromise
}

if (siteKey && typeof window !== 'undefined') {
  loadTurnstile().catch(() => {})
}

const Turnstile = forwardRef(function Turnstile({ onTokenChange, action }, ref) {
  const containerRef = useRef(null)
  const widgetIdRef = useRef(null)
  const pendingTokenResolverRef = useRef(null)
  const onTokenChangeRef = useRef(onTokenChange)
  const activeRef = useRef(true)
  const [loading, setLoading] = useState(
    () => Boolean(siteKey) && !(typeof window !== 'undefined' && window.turnstile?.render),
  )
  const [failed, setFailed] = useState(false)
  const [message, setMessage] = useState(
    siteKey ? '' : 'CAPTCHA is not configured. Add VITE_TURNSTILE_SITE_KEY to the frontend .env file.',
  )

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange
  }, [onTokenChange])

  const startLoad = useCallback(() => {
    if (!siteKey) return

    setLoading(!(typeof window !== 'undefined' && window.turnstile?.render))
    setFailed(false)
    setMessage('')

    loadTurnstile()
      .then((turnstile) => {
        if (!activeRef.current || !containerRef.current) return

        if (widgetIdRef.current !== null && window.turnstile?.remove) {
          window.turnstile.remove(widgetIdRef.current)
        }

        widgetIdRef.current = turnstile.render(containerRef.current, {
          action,
          sitekey: siteKey,
          mode: 'managed',
          theme: 'light',
          'refresh-expired': 'auto',
          callback: (token) => {
            setMessage('')
            onTokenChangeRef.current?.(token)
            if (pendingTokenResolverRef.current) {
              const resolve = pendingTokenResolverRef.current
              pendingTokenResolverRef.current = null
              resolve(token)
            }
          },
          'expired-callback': () => {
            setMessage('CAPTCHA expired. Please complete it again.')
            onTokenChangeRef.current?.('')
            if (pendingTokenResolverRef.current) {
              const reject = pendingTokenResolverRef.current
              pendingTokenResolverRef.current = null
              reject(new Error('CAPTCHA expired. Please complete the security check again.'))
            }
          },
          'error-callback': () => {
            setFailed(true)
            setMessage('CAPTCHA failed to load. Try again.')
            onTokenChangeRef.current?.('')
            if (pendingTokenResolverRef.current) {
              const reject = pendingTokenResolverRef.current
              pendingTokenResolverRef.current = null
              reject(new Error('CAPTCHA failed to load. Please try again.'))
            }
          },
        })
        setLoading(false)
      })
      .catch(() => {
        if (!activeRef.current) return
        setLoading(false)
        setFailed(true)
        setMessage('CAPTCHA could not be loaded. Check your connection and try again.')
        onTokenChangeRef.current?.('')
      })
  }, [action])

  useEffect(() => {
    activeRef.current = true
    startLoad()

    return () => {
      activeRef.current = false
      if (widgetIdRef.current !== null && window.turnstile?.remove) {
        window.turnstile.remove(widgetIdRef.current)
      }
      widgetIdRef.current = null
    }
  }, [startLoad])

  useImperativeHandle(ref, () => ({
    reset() {
      setMessage('')
      onTokenChangeRef.current?.('')
      if (widgetIdRef.current !== null && window.turnstile?.reset) {
        window.turnstile.reset(widgetIdRef.current)
        return
      }
      startLoad()
    },
    getToken() {
      return new Promise((resolve, reject) => {
        if (pendingTokenResolverRef.current) {
          reject(new Error('CAPTCHA is already being refreshed. Please wait.'))
          return
        }

        const timeoutId = window.setTimeout(() => {
          pendingTokenResolverRef.current = null
          reject(new Error('CAPTCHA verification timed out. Please try again.'))
        }, 15000)

        pendingTokenResolverRef.current = (token) => {
          window.clearTimeout(timeoutId)
          pendingTokenResolverRef.current = null
          if (token) resolve(token)
          else reject(new Error('CAPTCHA token was not generated. Please complete the security check again.'))
        }

        setMessage('')
        onTokenChangeRef.current?.('')
        if (widgetIdRef.current !== null && window.turnstile?.reset) {
          window.turnstile.reset(widgetIdRef.current)
        } else {
          if (widgetIdRef.current !== null && window.turnstile?.remove) {
            window.turnstile.remove(widgetIdRef.current)
            widgetIdRef.current = null
          }
          startLoad()
        }
      })
    },
  }))

  return (
    <div className="turnstile-field">
      <div className="turnstile-widget" data-mode="managed">
        {loading && (
          <span className="turnstile-loading">
            <span className="turnstile-loading__spinner" aria-hidden="true" />
            Loading security check...
          </span>
        )}
        <div ref={containerRef} className="turnstile-widget__render" />
      </div>
      {message && (
        <p className="turnstile-message" role="status">
          {message}
          {failed && (
            <button type="button" className="turnstile-retry" onClick={startLoad}>
              Try again
            </button>
          )}
        </p>
      )}
    </div>
  )
})

export default Turnstile
