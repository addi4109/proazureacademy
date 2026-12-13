import { lazy, Suspense, useEffect, useState } from 'react'
import { firebaseAuth } from '../lib/firebase.js'
import { fetchProgrammingQuestion, runProgrammingCode } from '../portal/lib/executiveTeam.js'

const MonacoEditorPanel = lazy(() => import('./MonacoEditorPanel.jsx'))

const SUPPORTED_LANGUAGES = ['C', 'C++', 'Java', 'Python', 'JavaScript']

const MONACO_LANGUAGES = {
  C: 'cpp',
  'C++': 'cpp',
  Java: 'java',
  Python: 'python',
  JavaScript: 'javascript',
}

function isAcceptedResult(result) {
  if (!result) return false
  if (Number(result.statusId) === 3) return true
  return /accepted/i.test(String(result.status || ''))
}

function difficultyClass(difficulty) {
  return `programming-challenge__difficulty programming-challenge__difficulty--${String(
    difficulty || 'easy',
  ).toLowerCase()}`
}

export default function ProgrammingChallenge({
  questionId,
  readOnly = false,
  user = firebaseAuth.currentUser,
  solved = false,
  onSolved = null,
}) {
  const [question, setQuestion] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [language, setLanguage] = useState('C++')
  const [code, setCode] = useState('')
  const [stdin, setStdin] = useState('')
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState('')
  const [result, setResult] = useState(null)
  const [theme, setTheme] = useState('vs-dark')
  const [copied, setCopied] = useState(false)
  const [runSolved, setRunSolved] = useState(false)

  const isSolved = solved || runSolved

  useEffect(() => {
    if (!questionId) {
      setLoading(false)
      setLoadError('This programming question is not available.')
      return undefined
    }

    let active = true
    setLoading(true)
    setLoadError('')
    setRunSolved(false)

    fetchProgrammingQuestion(questionId, user)
      .then((data) => {
        if (!active) return
        const nextQuestion = data?.question || null
        setQuestion(nextQuestion)

        const nextLanguage = SUPPORTED_LANGUAGES.includes(nextQuestion?.language)
          ? nextQuestion.language
          : 'C++'
        setLanguage(nextLanguage)
        setCode('')
      })
      .catch((error) => {
        if (active) setLoadError(error?.message || 'Could not load this programming question.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [questionId, user])

  function handleLanguageChange(nextLanguage) {
    if (readOnly) return
    setLanguage(nextLanguage)
    setCode('')
    setResult(null)
    setRunError('')
  }

  async function handleRun() {
    if (readOnly || running) return
    if (!code.trim()) {
      setRunError('Write some code before running it.')
      return
    }

    setRunning(true)
    setRunError('')
    setResult(null)
    try {
      const data = await runProgrammingCode({ language, sourceCode: code, stdin }, user)
      const nextResult = data?.result || null
      setResult(nextResult)

      if (isAcceptedResult(nextResult)) {
        setRunSolved(true)
        if (typeof onSolved === 'function') onSolved(questionId)
      }
    } catch (error) {
      setRunError(error?.message || 'Could not run your code right now.')
    } finally {
      setRunning(false)
    }
  }

  function outputText() {
    if (!result) return ''
    return [result.compileOutput, result.stderr, result.stdout].filter(Boolean).join('\n').trim()
  }

  async function handleCopyOutput() {
    const text = outputText()
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  if (loading) {
    return (
      <div className="programming-challenge programming-challenge--state">
        <span className="loading-spinner__circle" aria-hidden="true" />
        <p>Loading programming question…</p>
      </div>
    )
  }

  if (loadError || !question) {
    return (
      <div className="programming-challenge programming-challenge--state programming-challenge--error">
        <p>{loadError || 'This programming question is not available.'}</p>
      </div>
    )
  }

  const hasNoOutput =
    result && !result.stdout && !result.stderr && !result.compileOutput && !result.message
  const passed = isAcceptedResult(result)

  return (
    <section className="programming-challenge">
      <header className="programming-challenge__header">
        <div>
          <span className="programming-challenge__kicker">Programming question</span>
          <h3>{question.title || 'Coding challenge'}</h3>
        </div>
        <div className="programming-challenge__badges">
          {isSolved && <span className="programming-challenge__solved">✓ Solved</span>}
          <span className={difficultyClass(question.difficulty)}>{question.difficulty}</span>
          <span className="programming-challenge__chip">{question.language}</span>
          <span className="programming-challenge__chip">{question.marks} marks</span>
        </div>
      </header>

      <p className="programming-challenge__statement">{question.statement}</p>

      {(question.inputFormat ||
        question.outputFormat ||
        question.constraints ||
        question.sampleInput ||
        question.sampleOutput) && (
        <div className="programming-challenge__details">
          {question.inputFormat && (
            <div>
              <h4>Input format</h4>
              <p>{question.inputFormat}</p>
            </div>
          )}
          {question.outputFormat && (
            <div>
              <h4>Output format</h4>
              <p>{question.outputFormat}</p>
            </div>
          )}
          {question.constraints && (
            <div>
              <h4>Constraints</h4>
              <p>{question.constraints}</p>
            </div>
          )}
          {question.sampleInput && (
            <div>
              <h4>Sample input</h4>
              <pre>{question.sampleInput}</pre>
            </div>
          )}
          {question.sampleOutput && (
            <div>
              <h4>Sample output</h4>
              <pre>{question.sampleOutput}</pre>
            </div>
          )}
        </div>
      )}

      {question.explanation && (
        <details className="programming-challenge__explanation">
          <summary>Explanation</summary>
          <p>{question.explanation}</p>
        </details>
      )}

      <div className="code-runner">
        <div className="code-runner__toolbar">
          <label className="code-runner__field">
            <span>Language</span>
            <select
              value={language}
              onChange={(event) => handleLanguageChange(event.target.value)}
              disabled={readOnly || running}
            >
              {SUPPORTED_LANGUAGES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <div className="code-runner__toolbar-actions">
            <button
              className="code-runner__ghost"
              type="button"
              onClick={() => setTheme((current) => (current === 'vs-dark' ? 'vs' : 'vs-dark'))}
            >
              {theme === 'vs-dark' ? 'Light theme' : 'Dark theme'}
            </button>
            <button
              className="code-runner__run"
              type="button"
              onClick={handleRun}
              disabled={readOnly || running}
            >
              {running ? 'Running…' : 'Run Code'}
            </button>
          </div>
        </div>

        {!readOnly && (
          <p className="code-runner__hint">
            <span aria-hidden="true">ℹ️</span>
            <span>
              <strong>Note:</strong> Enter your input in the <em>Custom input (stdin)</em> box
              below first, then click <strong>Run Code</strong>.
            </span>
          </p>
        )}

        <div className="code-runner__editor">
          <Suspense fallback={<span className="code-runner__editor-loading">Loading editor…</span>}>
            <MonacoEditorPanel
              height="360px"
              language={MONACO_LANGUAGES[language] || 'cpp'}
              theme={theme}
              value={code}
              onChange={(value) => setCode(value ?? '')}
              readOnly={readOnly}
            />
          </Suspense>
        </div>

        <div className="code-runner__io">
          <label className="code-runner__field code-runner__field--grow">
            <span>Custom input (stdin)</span>
            <textarea
              rows="4"
              value={stdin}
              onChange={(event) => setStdin(event.target.value)}
              placeholder="Provide input passed to your program"
              disabled={readOnly || running}
            />
          </label>
        </div>

        {readOnly && (
          <p className="code-runner__readonly">
            This is a read-only preview. Sign in as a student to run the code.
          </p>
        )}
        {runError && <p className="code-runner__error">{runError}</p>}

        {(result || running) && (
          <div className="code-runner__output">
            <div className="code-runner__output-header">
              <strong>Output</strong>
              <div className="code-runner__output-meta">
                {running ? (
                  <span className="code-runner__running">Running…</span>
                ) : (
                  <span
                    className={`code-runner__status${passed ? ' code-runner__status--ok' : ''}`}
                  >
                    {result?.status || 'Finished'}
                  </span>
                )}
                {result?.time && <span>{result.time}</span>}
                {result?.memory && <span>{result.memory}</span>}
                <button
                  className="code-runner__ghost"
                  type="button"
                  onClick={handleCopyOutput}
                  disabled={!outputText()}
                >
                  {copied ? 'Copied' : 'Copy output'}
                </button>
                <button
                  className="code-runner__ghost"
                  type="button"
                  onClick={() => {
                    setResult(null)
                    setRunError('')
                  }}
                >
                  Clear output
                </button>
              </div>
            </div>

            {result?.compileOutput && (
              <section className="code-runner__output-block code-runner__output-block--compile">
                <h5>Compilation</h5>
                <pre>{result.compileOutput}</pre>
              </section>
            )}
            {result?.stderr && (
              <section className="code-runner__output-block code-runner__output-block--error">
                <h5>Error output</h5>
                <pre>{result.stderr}</pre>
              </section>
            )}
            {result?.message && (
              <section className="code-runner__output-block">
                <h5>Message</h5>
                <pre>{result.message}</pre>
              </section>
            )}
            {result?.stdout && (
              <section className="code-runner__output-block">
                <h5>Standard output</h5>
                <pre>{result.stdout}</pre>
              </section>
            )}
            {hasNoOutput && <p className="code-runner__empty">Your program produced no output.</p>}
          </div>
        )}
      </div>
    </section>
  )
}
