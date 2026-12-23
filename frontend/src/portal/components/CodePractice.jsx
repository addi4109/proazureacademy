import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  runCodePractice,
  submitCodePractice,
  fetchCodePracticeSubmissions,
  fetchProgrammingQuestion,
} from '../lib/executiveTeam.js'

// Load the editor only when a code practice block is shown.
const MonacoEditorPanel = lazy(() => import('../../components/MonacoEditorPanel.jsx'))

const MONACO_LANGUAGE = {
  Python: 'python',
  JavaScript: 'javascript',
  Java: 'java',
  C: 'c',
  'C++': 'cpp',
}

function getLanguageDefault(language) {
  const map = {
    Python: '# Write your solution here\n',
    JavaScript: '// Write your solution here\n',
    Java: 'public class Main {\n  public static void main(String[] args) {\n    // Write your solution here\n  }\n}\n',
    C: '#include <stdio.h>\n\nint main() {\n  // Write your solution here\n  return 0;\n}\n',
    'C++': '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n  // Write your solution here\n  return 0;\n}\n',
  }
  return map[language] || ''
}

function hasText(value) {
  return String(value ?? '').trim().length > 0
}

export default function CodePractice({ courseId, question, user, readOnly = false }) {
  const configuredLanguage = question?.language || 'Python'
  const [language, setLanguage] = useState(configuredLanguage)
  const [code, setCode] = useState(getLanguageDefault(configuredLanguage))
  const [customInput, setCustomInput] = useState('')
  const stdinRef = useRef(null)
  const [running, setRunning] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [runResult, setRunResult] = useState(null)
  const [submitResult, setSubmitResult] = useState(null)
  const [error, setError] = useState('')
  const [submissions, setSubmissions] = useState([])
  const [bestScore, setBestScore] = useState(0)
  const [questionDetails, setQuestionDetails] = useState(null)

  useEffect(() => {
    if (readOnly || !user || !courseId || !question?.id) return
    fetchCodePracticeSubmissions(courseId, question.id, user)
      .then((data) => {
        setSubmissions(Array.isArray(data?.submissions) ? data.submissions : [])
        setBestScore(Number(data?.bestScore || 0))
      })
      .catch(() => {})
  }, [courseId, question?.id, user, readOnly])

  useEffect(() => {
    const programmingQuestionId = question?.programmingQuestionId
    if (!programmingQuestionId || !user) {
      setQuestionDetails(null)
      return undefined
    }
    let active = true
    fetchProgrammingQuestion(programmingQuestionId, user)
      .then((data) => {
        if (active) setQuestionDetails(data?.question || null)
      })
      .catch(() => {
        if (active) setQuestionDetails(null)
      })
    return () => {
      active = false
    }
  }, [question?.programmingQuestionId, user])

  const sampleInput = String(questionDetails ? (questionDetails.sampleInput ?? '') : (question?.sampleInput ?? '')).trim()
  const sampleOutput = String(questionDetails ? (questionDetails.sampleOutput ?? '') : (question?.sampleOutput ?? '')).trim()
  const explanation = String(questionDetails ? (questionDetails.explanation ?? '') : (question?.explanation ?? '')).trim()
  const hasSampleInput = hasText(sampleInput)
  const hasSampleOutput = hasText(sampleOutput)

  async function handleRun() {
    const textarea = document.getElementById('code-practice-stdin')
    const stdinValue = textarea ? textarea.value : (stdinRef.current ? stdinRef.current.value : customInput)
    if (stdinValue !== customInput) setCustomInput(stdinValue)
    console.log('[CodePractice] handleRun stdinValue:', JSON.stringify(stdinValue))
    setRunning(true)
    setError('')
    setRunResult(null)
    try {
      const data = await runCodePractice(
        { courseId, questionId: question.id, language, code, stdin: stdinValue },
        user,
      )
      setRunResult(data?.execution || null)
    } catch (requestError) {
      setError(requestError?.message || 'Could not run code.')
    } finally {
      setRunning(false)
    }
  }

  async function handleSubmit() {
    setSubmitting(true)
    setError('')
    setSubmitResult(null)
    try {
      const data = await submitCodePractice({ courseId, questionId: question.id, language, code }, user)
      setSubmitResult(data?.result || null)
      try {
        const refreshed = await fetchCodePracticeSubmissions(courseId, question.id, user)
        setSubmissions(Array.isArray(refreshed?.submissions) ? refreshed.submissions : [])
        setBestScore(Number(refreshed?.bestScore || 0))
      } catch {
        // The submission was saved. Keep showing the result if history refresh fails.
      }
    } catch (requestError) {
      setError(requestError?.message || 'Could not submit code.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="code-practice">
      <div className="code-practice__header">
        <h4>{question.title || 'Code Practice'}</h4>
        <div className="code-practice__meta">
          <span>{question.difficulty || 'Easy'}</span>
          <span>{question.maxMarks ?? 10} marks</span>
          {bestScore ? <span>Best: {bestScore}%</span> : null}
        </div>
      </div>

      {question.description && (
        <div
          className="code-practice__description"
          style={{ whiteSpace: 'pre-wrap' }}
          dangerouslySetInnerHTML={{ __html: question.description }}
        />
      )}

      {hasSampleInput || hasSampleOutput ? (
        <div className={`code-practice__sample${hasSampleInput && hasSampleOutput ? '' : ' code-practice__sample--single'}`}>
          {hasSampleInput && (
            <div>
              <strong>Sample input</strong>
              <pre>{sampleInput}</pre>
            </div>
          )}
          {hasSampleOutput && (
            <div>
              <strong>Sample output</strong>
              <pre>{sampleOutput}</pre>
            </div>
          )}
        </div>
      ) : null}

      {hasText(explanation) && (
        <details className="code-practice__explanation">
          <summary>Explanation</summary>
          <p>{explanation}</p>
        </details>
      )}

      {!readOnly && (
        <div className="code-practice__controls">
          <label>
            Language
            <select value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option value={configuredLanguage}>{configuredLanguage}</option>
            </select>
          </label>
          <button type="button" className="admin-button" onClick={handleRun} disabled={running || submitting}>
            {running ? 'Running...' : 'Run Code'}
          </button>
          <button type="button" className="admin-button admin-button--secondary" onClick={handleSubmit} disabled={running || submitting}>
            {submitting ? 'Submitting...' : 'Submit Code'}
          </button>
        </div>
      )}

      <div className="code-practice__editor">
        <Suspense fallback={<span className="code-runner__editor-loading">Loading editor…</span>}>
          <MonacoEditorPanel
            height="360px"
            language={MONACO_LANGUAGE[language] || 'python'}
            value={code}
            onChange={(value) => {
              if (!readOnly) setCode(value || '')
            }}
            readOnly={readOnly}
            allowTransfer
            options={{
              lineNumbers: 'on',
              minimap: { enabled: false },
              fontSize: 14,
              automaticLayout: true,
              readOnly,
            }}
            theme="vs-dark"
          />
        </Suspense>
      </div>

      {!readOnly && (
        <div className="code-practice__custom-input">
          <label htmlFor="code-practice-stdin">Custom Input (STDIN)</label>
          <p className="code-practice__stdin-note">Note: You will not get the input automatically. Enter your input below (each value on a new line), then click Run Code.</p>
          <textarea
            id="code-practice-stdin"
            ref={stdinRef}
            defaultValue={customInput}
            placeholder="Enter program input here..."
            rows={4}
            spellCheck={false}
          />
        </div>
      )}

      {error && <p className="course-page__quiz-error">{error}</p>}

      {runResult && (
        <div className="code-practice__result">
          <h5>Run Output</h5>
          <p>Status: {runResult.status} · Time: {runResult.executionTimeMs}ms</p>
          {runResult.stdout && <pre>{runResult.stdout}</pre>}
          {runResult.stderr && <pre className="code-practice__error">{runResult.stderr}</pre>}
        </div>
      )}

      {submitResult && (
        <div className="code-practice__result code-practice__result--submit">
          <h5>Evaluation Result</h5>
          <div className="code-practice__accuracy">
            Accuracy: {submitResult.accuracyPercentage}%
            <div className="code-practice__progress">
              <div style={{ width: `${submitResult.accuracyPercentage}%` }} />
            </div>
          </div>
          <p>Total: {submitResult.totalTestCases} · Passed: {submitResult.passedTestCases} · Failed: {submitResult.failedTestCases}</p>
          <p>Status: {submitResult.executionStatus} · Time: {submitResult.executionTimeMs}ms</p>
          {submitResult.compileError && <pre className="code-practice__error">{submitResult.compileError}</pre>}
          <p>{submitResult.feedback}</p>
        </div>
      )}

      {!readOnly && submissions.length > 0 && (
        <div className="code-practice__history">
          <h5>Previous Submissions</h5>
          <ul>
            {submissions.slice(0, 5).map((submission) => (
              <li key={submission.id}>
                {new Date(submission.submissionDate).toLocaleString()} — {submission.language} — {submission.accuracyPercentage}% ({submission.passedTestCases}/{submission.totalTestCases})
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}