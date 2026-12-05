import { useEffect, useState } from 'react'
import {
  runCodePractice,
  submitCodePractice,
  fetchCodePracticeSubmissions,
} from '../lib/executiveTeam.js'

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

export default function CodePractice({ courseId, question, user }) {
  const [language, setLanguage] = useState(question?.language || 'Python')
  const [code, setCode] = useState(getLanguageDefault(question?.language || 'Python'))
  const [running, setRunning] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [runResult, setRunResult] = useState(null)
  const [submitResult, setSubmitResult] = useState(null)
  const [error, setError] = useState('')
  const [submissions, setSubmissions] = useState([])
  const [bestScore, setBestScore] = useState(0)

  useEffect(() => {
    if (!user || !courseId || !question?.id) return
    fetchCodePracticeSubmissions(courseId, question.id, user)
      .then((data) => {
        setSubmissions(Array.isArray(data?.submissions) ? data.submissions : [])
        setBestScore(Number(data?.bestScore || 0))
      })
      .catch(() => {})
  }, [courseId, question?.id, user])

  function handlePaste(event) {
    event.preventDefault()
  }

  async function handleRun() {
    setRunning(true)
    setError('')
    setRunResult(null)
    try {
      const data = await runCodePractice(
        { courseId, questionId: question.id, language, code, stdin: question.sampleInput || '' },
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
      const refreshed = await fetchCodePracticeSubmissions(courseId, question.id, user)
      setSubmissions(Array.isArray(refreshed?.submissions) ? refreshed.submissions : [])
      setBestScore(Number(refreshed?.bestScore || 0))
    } catch (requestError) {
      setError(requestError?.message || 'Could not submit code.')
    } finally {
      setSubmitting(false)
    }
  }

  const lineCount = code.split('\n').length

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

      {question.description && <p className="code-practice__description">{question.description}</p>}

      <div className="code-practice__formats">
        {question.inputFormat && (
          <div>
            <strong>Input Format</strong>
            <p>{question.inputFormat}</p>
          </div>
        )}
        {question.outputFormat && (
          <div>
            <strong>Output Format</strong>
            <p>{question.outputFormat}</p>
          </div>
        )}
        {question.constraints && (
          <div>
            <strong>Constraints</strong>
            <p>{question.constraints}</p>
          </div>
        )}
      </div>

      {question.sampleInput !== undefined && (
        <div className="code-practice__sample">
          <div>
            <strong>Sample Input</strong>
            <pre>{question.sampleInput}</pre>
          </div>
          <div>
            <strong>Sample Output</strong>
            <pre>{question.sampleOutput}</pre>
          </div>
        </div>
      )}

      <div className="code-practice__controls">
        <label>
          Language
          <select value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value={question.language || 'Python'}>{question.language || 'Python'}</option>
          </select>
        </label>
        <button type="button" className="admin-button" onClick={handleRun} disabled={running || submitting}>
          {running ? 'Running...' : 'Run Code'}
        </button>
        <button type="button" className="admin-button admin-button--secondary" onClick={handleSubmit} disabled={running || submitting}>
          {submitting ? 'Submitting...' : 'Submit Code'}
        </button>
      </div>

      <div className="code-practice__editor">
        <div className="code-practice__line-numbers" aria-hidden="true">
          {Array.from({ length: lineCount }, (_, i) => (
            <span key={i}>{i + 1}</span>
          ))}
        </div>
        <textarea
          className="code-practice__textarea"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onPaste={handlePaste}
          spellCheck={false}
          aria-label="Code editor"
        />
      </div>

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

      {submissions.length > 0 && (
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