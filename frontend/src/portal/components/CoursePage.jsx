import { useEffect, useRef, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import welcomeImage from '../../assets/about-img.jpg'
import welcomeImage2 from '../../assets/slide1.jpg'
import welcomeImage3 from '../../assets/slide2.jpg'
import welcomeImage4 from '../../assets/slide3.jpg'
import welcomeImage5 from '../../assets/slide4.jpg'
import {
  fetchLearningCourse,
  fetchLearningProgress,
  saveLearningProgress,
  submitQuizAttempt,
  fetchCodePracticeSubmissions,
} from '../lib/executiveTeam.js'
import { firebaseAuth } from '../../lib/firebase.js'
import { fetchServerCertificate, issueServerCertificateForCourse } from '../lib/certificates.js'
import { getDashboardPathForRole, getUserRole, normalizeRole } from '../../lib/dashboardRoutes.js'
import ErrorState from './ErrorState.jsx'
import CodePractice from './CodePractice.jsx'
import EmptyState from './EmptyState.jsx'
import { CourseDetailSkeleton } from './PortalSkeleton.jsx'
import { QUIZ_PROGRESS_KEY, getScopedStorageKey, loadJson, saveJson } from '../../lib/userData.js'

const QUIZ_PASS_PERCENTAGE = 80
const CODE_PRACTICE_PASS_PERCENTAGE = 70

function readScopedJson(baseKey, fallback, user = firebaseAuth.currentUser) {
  return loadJson(getScopedStorageKey(baseKey, user), fallback)
}

function writeScopedJson(baseKey, value, user = firebaseAuth.currentUser) {
  saveJson(getScopedStorageKey(baseKey, user), value)
}

function quizKey(courseId, chapterIndex) {
  return `${courseId}:${chapterIndex}`
}

function loadQuizProgress(courseId, chapterIndex, user = firebaseAuth.currentUser) {
  const stored = readScopedJson(QUIZ_PROGRESS_KEY, {}, user)
  return stored[quizKey(courseId, chapterIndex)] || { answers: {} }
}

function saveQuizProgress(courseId, chapterIndex, answers, user = firebaseAuth.currentUser) {
  const stored = readScopedJson(QUIZ_PROGRESS_KEY, {}, user)
  stored[quizKey(courseId, chapterIndex)] = { answers, updatedAt: new Date().toISOString() }
  writeScopedJson(QUIZ_PROGRESS_KEY, stored, user)
}

function clearQuizProgress(courseId, chapterIndex, user = firebaseAuth.currentUser) {
  const stored = readScopedJson(QUIZ_PROGRESS_KEY, {}, user)
  delete stored[quizKey(courseId, chapterIndex)]
  writeScopedJson(QUIZ_PROGRESS_KEY, stored, user)
}

function normalizeCompletedChapters(progress) {
  if (!Array.isArray(progress?.completedChapters)) return []
  return [...new Set(progress.completedChapters.map(Number))]
    .filter((index) => Number.isInteger(index) && index >= 0)
    .sort((first, second) => first - second)
}

function normalizeCompletedSections(progress) {
  const source = progress?.completedSections
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {}
  const next = {}
  for (const [chapterKey, list] of Object.entries(source)) {
    if (!Array.isArray(list)) continue
    const indexes = [...new Set(list.map(Number))]
      .filter((index) => Number.isInteger(index) && index >= 0)
      .sort((first, second) => first - second)
    if (indexes.length) next[String(chapterKey)] = indexes
  }
  return next
}

function getQuizResult(quizResults, chapterIndex) {
  if (!quizResults || typeof quizResults !== 'object' || Array.isArray(quizResults)) return null
  return quizResults[String(chapterIndex)] || quizResults[chapterIndex] || null
}

function getQuizQuestions(chapter) {
  const source = Array.isArray(chapter?.quiz) ? chapter.quiz : chapter?.quiz?.questions

  return Array.isArray(source)
    ? source.filter(
        (question) => question?.question && Array.isArray(question.options) && question.options.length > 1,
      )
    : []
}

function renderFormattedText(value) {
  const text = String(value || '')
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={`${index}-${part}`}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={`${index}-${part}`}>{part}</span>
    ),
  )
}

function getTableRows(block) {
  if (Array.isArray(block.rows)) {
    return block.rows.filter((row) => Array.isArray(row))
  }

  if (typeof block.value === 'string' && block.value.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(block.value)
      if (Array.isArray(parsed)) return parsed.filter((row) => Array.isArray(row))
    } catch {
      return []
    }
  }

  return []
}

function ChapterQuiz({ courseId, chapterIndex, quiz, user, result, onResult, onNext, hasNext, readOnly = false, hideSubmit = false }) {
  const questions = getQuizQuestions({ quiz })
  const locked = readOnly || hideSubmit

  const [answers, setAnswers] = useState(() => loadQuizProgress(courseId, chapterIndex, user).answers || {})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!questions.length) return null

  const question = questions[currentIndex]
  const questionNumber = currentIndex + 1
  const isLastQuestion = currentIndex === questions.length - 1

  function selectOption(optionIndex) {
    setAnswers((currentAnswers) => {
      const nextAnswers = { ...currentAnswers, [currentIndex]: optionIndex }
      saveQuizProgress(courseId, chapterIndex, nextAnswers, user)
      return nextAnswers
    })
    setError('')
  }

  function goToQuestion(index) {
    if (index < 0 || index >= questions.length) return
    setCurrentIndex(index)
    setError('')
  }

  async function submitQuiz() {
    const unansweredIndex = questions.findIndex((_, index) => answers[index] === undefined)
    if (unansweredIndex !== -1) {
      goToQuestion(unansweredIndex)
      setError(`Please answer question ${unansweredIndex + 1} before submitting.`)
      return
    }

    setSubmitting(true)
    setError('')

    try {
      const progress = await submitQuizAttempt(courseId, chapterIndex, answers, user)
      const submittedResult = getQuizResult(progress?.quizResults, chapterIndex)
      if (!submittedResult) throw new Error('The quiz result was not returned by the server.')
      onResult(chapterIndex, submittedResult, progress)
    } catch (requestError) {
      setError(requestError?.message || 'Could not submit this quiz.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleSaveAndNext() {
    if (answers[currentIndex] === undefined) {
      setError('Please select an option before saving.')
      return
    }

    saveQuizProgress(courseId, chapterIndex, answers, user)
    setError('')

    if (isLastQuestion) {
      submitQuiz()
      return
    }

    goToQuestion(currentIndex + 1)
  }

  function handleRetake() {
    setAnswers({})
    setCurrentIndex(0)
    setError('')
    clearQuizProgress(courseId, chapterIndex, user)
    onResult(chapterIndex, null)
  }

  if (result) {
    const passed = Boolean(result.passed)
    const selectedAnswers =
      result.answers && typeof result.answers === 'object' && !Array.isArray(result.answers)
        ? result.answers
        : {}

    return (
      <section className="course-page__quiz course-page__quiz--result">
        <div className="course-page__quiz-header">
          <span className="course-page__quiz-kicker">Chapter quiz</span>
          <h3>{passed ? 'Quiz passed' : 'Keep practicing'}</h3>
          <p>{passed ? 'Passed' : 'Not passed'}</p>
        </div>
        <div className={`course-page__quiz-score${passed ? ' course-page__quiz-score--passed' : ''}`}>
          <strong>{result.percentage}%</strong>
          <span>
            {result.score} of {result.total} correct
          </span>
        </div>
        <div className="course-page__quiz-review">
          {questions.map((item, index) => {
            const selected = Number(selectedAnswers[String(index)] ?? selectedAnswers[index])
            const selectedOption =
              Number.isInteger(selected) && selected >= 0 ? item.options[selected] : ''

            return (
              <div className="course-page__quiz-review-item" key={`review-${index}`}>
                <strong>
                  Q{index + 1}. {selectedOption ? 'Answered' : 'No answer'}
                </strong>
                {selectedOption && (
                  <span>Your answer: {renderFormattedText(selectedOption)}</span>
                )}
              </div>
            )
          })}
        </div>
        <div className="course-page__quiz-actions">
          {!passed && !hideSubmit && (
            <button
              className="course-page__quiz-retake"
              type="button"
              onClick={handleRetake}
              disabled={submitting || locked}
            >
              Retake quiz
            </button>
          )}
          <button
            className="course-page__quiz-next"
            type="button"
            onClick={onNext}
            disabled={!passed || !hasNext}
          >
            Next
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="course-page__quiz">
      <div className="course-page__quiz-header">
        <span className="course-page__quiz-kicker">Chapter quiz</span>
        <h3>Question {questionNumber} of {questions.length}</h3>
        <p>Select one option, then use Save &amp; Next to continue.</p>
      </div>

      <div className="course-page__quiz-progress" aria-label={`Question ${questionNumber} of ${questions.length}`}>
        {questions.map((_, index) => (
          <span
            className={`course-page__quiz-progress-dot${index === currentIndex ? ' course-page__quiz-progress-dot--active' : ''}${answers[index] !== undefined ? ' course-page__quiz-progress-dot--answered' : ''}`}
            key={`progress-${index}`}
          />
        ))}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          handleSaveAndNext()
        }}
      >
        <div className="course-page__quiz-question">
          <strong>{renderFormattedText(question.question)}</strong>
          <div className="course-page__quiz-options">
            {question.options.map((option, optionIndex) => (
              <label
                className={`course-page__quiz-option${answers[currentIndex] === optionIndex ? ' course-page__quiz-option--selected' : ''}`}
                key={`option-${optionIndex}`}
              >
                <input
                  type="radio"
                  name={`quiz-${courseId}-${chapterIndex}-${currentIndex}`}
                  checked={answers[currentIndex] === optionIndex}
                  onChange={() => selectOption(optionIndex)}
                  disabled={locked}
                />
                <span>{renderFormattedText(option)}</span>
              </label>
            ))}
          </div>
        </div>

        {error && <p className="course-page__quiz-error">{error}</p>}

        <div className="course-page__quiz-actions">
          <button
            className="course-page__quiz-secondary"
            type="button"
            disabled={currentIndex === 0}
            onClick={() => goToQuestion(currentIndex - 1)}
          >
            Previous
          </button>
          <button
            className="course-page__quiz-secondary"
            type="button"
            disabled={isLastQuestion}
            onClick={() => goToQuestion(currentIndex + 1)}
          >
            Next
          </button>
          {!hideSubmit && (
            <button className="course-page__quiz-submit" type="submit" disabled={submitting || locked}>
              {readOnly ? 'Read only' : submitting ? 'Submitting...' : isLastQuestion ? 'Save & Submit' : 'Save & Next'}
            </button>
          )}
        </div>
      </form>
    </section>
  )
}

function loadBlockQuizProgress(courseId, chapterIndex, quizId, user = firebaseAuth.currentUser) {
  const stored = readScopedJson(QUIZ_PROGRESS_KEY, {}, user)
  return stored[`${courseId}:${chapterIndex}:q:${quizId}`] || { answers: {} }
}

function saveBlockQuizProgress(courseId, chapterIndex, quizId, answers, user = firebaseAuth.currentUser) {
  const stored = readScopedJson(QUIZ_PROGRESS_KEY, {}, user)
  stored[`${courseId}:${chapterIndex}:q:${quizId}`] = { answers, updatedAt: new Date().toISOString() }
  writeScopedJson(QUIZ_PROGRESS_KEY, stored, user)
}

function clearBlockQuizProgress(courseId, chapterIndex, quizId, user = firebaseAuth.currentUser) {
  const stored = readScopedJson(QUIZ_PROGRESS_KEY, {}, user)
  delete stored[`${courseId}:${chapterIndex}:q:${quizId}`]
  writeScopedJson(QUIZ_PROGRESS_KEY, stored, user)
}

function getBlockQuizQuestions(block) {
  const source = Array.isArray(block?.questions) ? block.questions : []
  return source.filter(
    (question) => question?.question && Array.isArray(question.options) && question.options.length > 1,
  )
}

function QuizBlock({ courseId, chapterIndex, block, user, result, onResult, onNext, hasNext, readOnly = false, hideSubmit = false }) {
  const quizId = String(block?.id || '').trim()
  const questions = getBlockQuizQuestions(block)
  const locked = readOnly || hideSubmit

  const [answers, setAnswers] = useState(() => loadBlockQuizProgress(courseId, chapterIndex, quizId, user).answers || {})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!questions.length) return null

  const question = questions[currentIndex]
  const questionNumber = currentIndex + 1
  const isLastQuestion = currentIndex === questions.length - 1

  function selectOption(optionIndex) {
    setAnswers((currentAnswers) => {
      const nextAnswers = { ...currentAnswers, [currentIndex]: optionIndex }
      saveBlockQuizProgress(courseId, chapterIndex, quizId, nextAnswers, user)
      return nextAnswers
    })
    setError('')
  }

  function goToQuestion(index) {
    if (index < 0 || index >= questions.length) return
    setCurrentIndex(index)
    setError('')
  }

  async function submitQuiz() {
    const unansweredIndex = questions.findIndex((_, index) => answers[index] === undefined)
    if (unansweredIndex !== -1) {
      goToQuestion(unansweredIndex)
      setError(`Please answer question ${unansweredIndex + 1} before submitting.`)
      return
    }

    setSubmitting(true)
    setError('')

    try {
      const progress = await submitQuizAttempt(courseId, chapterIndex, answers, user, quizId)
      const submittedResult = (progress?.quizResults && (progress.quizResults[`q:${quizId}`] || progress.quizResults[quizId])) || null
      if (!submittedResult) throw new Error('The quiz result was not returned by the server.')
      onResult(chapterIndex, submittedResult, progress, quizId)
    } catch (requestError) {
      setError(requestError?.message || 'Could not submit this quiz.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleSaveAndNext() {
    if (answers[currentIndex] === undefined) {
      setError('Please select an option before saving.')
      return
    }

    saveBlockQuizProgress(courseId, chapterIndex, quizId, answers, user)
    setError('')

    if (isLastQuestion) {
      submitQuiz()
      return
    }

    goToQuestion(currentIndex + 1)
  }

  function handleRetake() {
    setAnswers({})
    setCurrentIndex(0)
    setError('')
    clearBlockQuizProgress(courseId, chapterIndex, quizId, user)
    onResult(chapterIndex, null, undefined, quizId)
  }

  if (result) {
    const passed = Number(result.percentage) >= QUIZ_PASS_PERCENTAGE
    const selectedAnswers =
      result.answers && typeof result.answers === 'object' && !Array.isArray(result.answers)
        ? result.answers
        : {}

    return (
      <section className="course-page__quiz course-page__quiz--result">
        <div className="course-page__quiz-header">
          <span className="course-page__quiz-kicker">Quiz</span>
          <h3>{passed ? 'Quiz passed' : 'Keep practicing'}</h3>
          <p>{passed ? 'Passed' : 'Not passed'}</p>
        </div>
        <div className={`course-page__quiz-score${passed ? ' course-page__quiz-score--passed' : ''}`}>
          <strong>{result.percentage}%</strong>
          <span>
            {result.score} of {result.total} correct
          </span>
        </div>
        <div className="course-page__quiz-review">
          {questions.map((item, index) => {
            const selected = Number(selectedAnswers[String(index)] ?? selectedAnswers[index])
            const selectedOption =
              Number.isInteger(selected) && selected >= 0 ? item.options[selected] : ''

            return (
              <div className="course-page__quiz-review-item" key={`review-${index}`}>
                <strong>
                  Q{index + 1}. {selectedOption ? 'Answered' : 'No answer'}
                </strong>
                {selectedOption && (
                  <span>Your answer: {renderFormattedText(selectedOption)}</span>
                )}
              </div>
            )
          })}
        </div>
        <div className="course-page__quiz-actions">
          {!passed && !hideSubmit && (
            <button
              className="course-page__quiz-retake"
              type="button"
              onClick={handleRetake}
              disabled={submitting || locked}
            >
              Retake quiz
            </button>
          )}
          <button
            className="course-page__quiz-next"
            type="button"
            onClick={onNext}
            disabled={!passed || !hasNext}
          >
            Next
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="course-page__quiz">
      <div className="course-page__quiz-header">
        <span className="course-page__quiz-kicker">Quiz</span>
        <h3>Question {questionNumber} of {questions.length}</h3>
        <p>Select one option, then use Save &amp; Next to continue.</p>
      </div>

      <div className="course-page__quiz-progress" aria-label={`Question ${questionNumber} of ${questions.length}`}>
        {questions.map((_, index) => (
          <span
            className={`course-page__quiz-progress-dot${index === currentIndex ? ' course-page__quiz-progress-dot--active' : ''}${answers[index] !== undefined ? ' course-page__quiz-progress-dot--answered' : ''}`}
            key={`progress-${index}`}
          />
        ))}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          handleSaveAndNext()
        }}
      >
        <div className="course-page__quiz-question">
          <strong>{renderFormattedText(question.question)}</strong>
          <div className="course-page__quiz-options">
            {question.options.map((option, optionIndex) => (
              <label
                className={`course-page__quiz-option${answers[currentIndex] === optionIndex ? ' course-page__quiz-option--selected' : ''}`}
                key={`option-${optionIndex}`}
              >
                <input
                  type="radio"
                  name={`quiz-${courseId}-${chapterIndex}-${quizId}-${currentIndex}`}
                  checked={answers[currentIndex] === optionIndex}
                  onChange={() => selectOption(optionIndex)}
                  disabled={locked}
                />
                <span>{renderFormattedText(option)}</span>
              </label>
            ))}
          </div>
        </div>

        {error && <p className="course-page__quiz-error">{error}</p>}

        <div className="course-page__quiz-actions">
          <button
            className="course-page__quiz-secondary"
            type="button"
            disabled={currentIndex === 0}
            onClick={() => goToQuestion(currentIndex - 1)}
          >
            Previous
          </button>
          <button
            className="course-page__quiz-secondary"
            type="button"
            disabled={isLastQuestion}
            onClick={() => goToQuestion(currentIndex + 1)}
          >
            Next
          </button>
          {!hideSubmit && (
            <button className="course-page__quiz-submit" type="submit" disabled={submitting || locked}>
              {readOnly ? 'Read only' : submitting ? 'Submitting...' : isLastQuestion ? 'Save & Submit' : 'Save & Next'}
            </button>
          )}
        </div>
      </form>
    </section>
  )
}

function getAssetKind(block) {
  const mime = String(block?.mimeType || '').toLowerCase()
  const resource = String(block?.resourceType || '').toLowerCase()
  const name = String(block?.fileName || block?.value || '').toLowerCase()

  if (mime.startsWith('image/') || resource === 'image' || /\.(png|jpe?g|gif|webp|svg|avif)$/.test(name)) {
    return 'image'
  }

  if (mime.startsWith('video/') || resource === 'video' || /\.(mp4|webm|mov|m4v|ogv)$/.test(name)) {
    return 'video'
  }

  return 'file'
}

function CourseBlock({ block }) {
  if (block.type === 'heading') return <h4>{renderFormattedText(block.value)}</h4>
  if (block.type === 'subheading') return <h5>{renderFormattedText(block.value)}</h5>
  if (block.type === 'description') {
    return (
      <p className={block.highlight ? 'course-page__description--highlight' : undefined}>
        {renderFormattedText(block.value)}
      </p>
    )
  }
  if (block.type === 'list') {
    return (
      <ul>
        {(block.items || []).map((item, index) => (
          <li key={`${block.id || 'item'}-${index}`}>{renderFormattedText(item)}</li>
        ))}
      </ul>
    )
  }
  if (block.type === 'table' || getTableRows(block).length > 0) {
    const rows = getTableRows(block)

    if (!rows.length) return null

    const [headerRow, ...bodyRows] = rows

    return (
      <div className="course-page__table-wrap">
        <table className="course-page__table">
          {headerRow.length > 0 && (
            <thead>
              <tr>
                {headerRow.map((cell, index) => (
                  <th key={`${block.id || 'table'}-head-${index}`}>
                    {renderFormattedText(cell)}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          {bodyRows.length > 0 && (
            <tbody>
              {bodyRows.map((row, rowIndex) => (
                <tr key={`${block.id || 'table'}-row-${rowIndex}`}>
                  {row.map((cell, columnIndex) => (
                    <td key={`${block.id || 'table'}-cell-${rowIndex}-${columnIndex}`}>
                      {renderFormattedText(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          )}
        </table>
      </div>
    )
  }

  if (block.type === 'quiz') {
    const questions = Array.isArray(block.questions)
      ? block.questions
      : Array.isArray(block.quiz?.questions)
        ? block.quiz.questions
        : []
    return (
      <section className="course-page__quiz-block">
        {block.title && <h4>{renderFormattedText(block.title)}</h4>}
        {questions.map((question, questionIndex) => (
          <div className="course-page__quiz-block-question" key={question.id || questionIndex}>
            <p>
              <strong>
                Q{questionIndex + 1}. {renderFormattedText(question.question)}
              </strong>
            </p>
            <ul>
              {(question.options || []).map((option, optionIndex) => (
                <li key={optionIndex}>
                  {renderFormattedText(option)}
                  {optionIndex === Number(question.answerIndex) ? ' (Correct)' : ''}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    )
  }

  if (block.type === 'upload' && block.url) {
    const label = block.fileName || block.value || 'Course material'
    const kind = getAssetKind(block)

    if (kind === 'image') {
      return (
        <figure className="course-page__media">
          <img src={block.url} alt={label} />
          <figcaption>{label}</figcaption>
        </figure>
      )
    }

    if (kind === 'video') {
      return (
        <figure className="course-page__media">
          <video src={block.url} controls preload="metadata" />
          <figcaption>{label}</figcaption>
        </figure>
      )
    }

    return null
  }

  return null
}

function getPositionKey(courseId) {
  return `proazure-course-position:${courseId}`
}

function loadCoursePosition(courseId) {
  try {
    const raw = sessionStorage.getItem(getPositionKey(courseId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return {
      chapter: Number.isInteger(parsed.chapter) && parsed.chapter >= 0 ? parsed.chapter : 0,
      section: Number.isInteger(parsed.section) && parsed.section >= 0 ? parsed.section : 0,
      tab: parsed.tab === 'files' || parsed.tab === 'quiz' ? parsed.tab : 'content',
    }
  } catch {
    return null
  }
}

function saveCoursePosition(courseId, position) {
  try {
    sessionStorage.setItem(getPositionKey(courseId), JSON.stringify(position))
  } catch {
    // Ignore storage errors (private mode, full storage).
  }
}

const welcomeImages = [welcomeImage, welcomeImage2, welcomeImage3, welcomeImage4, welcomeImage5]

export default function CoursePage({ courseId }) {
  const [course, setCourse] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeChapter, setActiveChapter] = useState(0)
  const [activeSection, setActiveSection] = useState(0)
  const [activeTab, setActiveTab] = useState('content')
  const [completedChapters, setCompletedChapters] = useState([])
  const [completedSections, setCompletedSections] = useState({})
  const [quizResults, setQuizResults] = useState({})
  const [certificateReady, setCertificateReady] = useState(false)
  const [showWelcome, setShowWelcome] = useState(false)
  const [welcomeImageIndex, setWelcomeImageIndex] = useState(0)
  const [authUser, setAuthUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [savingProgress, setSavingProgress] = useState(false)
  const [progressError, setProgressError] = useState('')
  const [notice, setNotice] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const searchParams = new URLSearchParams(window.location.search)
  const readOnly = searchParams.get('readOnly') === '1'
  const instituteView = searchParams.get('instituteView') === '1'
  const contentRef = useRef(null)

  function getChapters() {
    return Array.isArray(course?.chapterDetails) ? course.chapterDetails : []
  }

  function getSections(index) {
    const item = getChapters()[index]
    return Array.isArray(item?.sections) ? item.sections : []
  }

  function scrollToContent() {
    contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function isChapterUnlocked(index) {
    if (instituteView) return true
    return index === 0 || completedChapters.includes(index) || completedChapters.includes(index - 1)
  }

  function switchChapter(index, sectionIndex = 0) {
    if (!isChapterUnlocked(index)) return

    const sectionCount = getSections(index).length
    setActiveChapter(index)
    setActiveSection(sectionCount ? Math.min(Math.max(sectionIndex, 0), sectionCount - 1) : 0)
    setActiveTab('content')
    scrollToContent()
  }

  function goToChapter(index) {
    switchChapter(index, 0)
  }

  function handlePrevious() {
    if (activeSection > 0) {
      setActiveSection(activeSection - 1)
      scrollToContent()
      return
    }

    if (activeChapter > 0) {
      const previousIndex = activeChapter - 1
      switchChapter(previousIndex, getSections(previousIndex).length - 1)
    }
  }

  function handleNext() {
    const sectionCount = getSections(activeChapter).length

    if (sectionCount > 0 && activeSection < sectionCount - 1) {
      setActiveSection(activeSection + 1)
      scrollToContent()
      return
    }

    if (instituteView) {
      if (activeChapter < getChapters().length - 1) goToChapter(activeChapter + 1)
      return
    }

    if (getQuizQuestions(getChapters()[activeChapter]).length) {
      setActiveTab('quiz')
      scrollToContent()
      return
    }

    const chapters = getChapters()
    if (completedChapters.includes(activeChapter) && activeChapter < chapters.length - 1) {
      goToChapter(activeChapter + 1)
    }
  }

  function applyServerProgress(progress) {
    setCompletedChapters(normalizeCompletedChapters(progress))
    if (progress?.completedSections !== undefined) {
      setCompletedSections(normalizeCompletedSections(progress))
    }
    if (progress?.quizResults && typeof progress.quizResults === 'object') {
      setQuizResults(progress.quizResults)
    }
  }

  function handleQuizResult(chapterIndex, result, progress, quizId = '') {
    const resultKey = quizId ? `q:${quizId}` : String(chapterIndex)
    if (result) {
      setQuizResults((current) => ({ ...current, [resultKey]: result }))
    } else {
      setQuizResults((current) => {
        const next = { ...current }
        delete next[resultKey]
        return next
      })
    }

    if (progress) applyServerProgress(progress)

    const serverCompleted = normalizeCompletedChapters(progress)
    const chapters = getChapters()
    if (!instituteView && chapters.length && serverCompleted.length >= chapters.length && !certificateReady) {
      issueServerCertificateForCourse(courseId, authUser, serverCompleted)
        .then((certificate) => {
          if (certificate) setCertificateReady(true)
        })
        .catch(() => {})
    }
  }

  function collectChapterBlockEntries(chapter) {
    const sections = Array.isArray(chapter?.sections) ? chapter.sections : []
    if (sections.length) {
      return sections.flatMap((section, sectionIndex) => {
        const label = section?.title
          ? `Section ${sectionIndex + 1} (${section.title})`
          : `Section ${sectionIndex + 1}`
        return (Array.isArray(section?.blocks) ? section.blocks : []).map((block) => ({ block, label }))
      })
    }
    return (Array.isArray(chapter?.blocks) ? chapter.blocks : []).map((block) => ({
      block,
      label: 'the chapter content',
    }))
  }

  async function markCurrentComplete() {
    if (savingProgress) return

    const chapters = getChapters()
    const chapter = chapters[activeChapter]
    const sections = getSections(activeChapter)
    const sectionIndex = sections.length ? Math.min(activeSection, sections.length - 1) : 0
    const doneSectionIndexes = completedSections[String(activeChapter)] || []
    const sectionDone = sections.length
      ? completedChapters.includes(activeChapter) || doneSectionIndexes.includes(sectionIndex)
      : completedChapters.includes(activeChapter)

    if (sectionDone) return

    const sectionLabel = sections[sectionIndex]?.title
      ? `Section ${sectionIndex + 1} (${sections[sectionIndex].title})`
      : `Section ${sectionIndex + 1}`
    const entries = sections.length
      ? (Array.isArray(sections[sectionIndex]?.blocks) ? sections[sectionIndex].blocks : []).map(
          (block) => ({ block, label: sectionLabel }),
        )
      : collectChapterBlockEntries(chapter)

    const nextSectionIndexes = sections.length
      ? [...new Set([...doneSectionIndexes, sectionIndex])].sort((first, second) => first - second)
      : []
    const chapterFinished =
      !sections.length || sections.every((_, index) => nextSectionIndexes.includes(index))
    const completeScope = sections.length ? 'section' : 'chapter'

    if (chapterFinished && getQuizQuestions(chapter).length) {
      const result = getQuizResult(quizResults, activeChapter)
      const percentage = Number(result?.percentage || 0)
      const passed = Boolean(result?.passed) || percentage >= QUIZ_PASS_PERCENTAGE
      if (!passed) {
        setNotice({
          title: 'Complete the chapter quiz',
          message: result
            ? `You scored ${percentage}% on the chapter quiz. Score at least ${QUIZ_PASS_PERCENTAGE}% to mark this chapter complete.`
            : 'Take the chapter quiz before you mark this chapter complete.',
        })
        return
      }
    }

    const quizEntries = entries.filter(
      ({ block }) =>
        block?.type === 'quiz' &&
        String(block?.id || '').trim() &&
        getBlockQuizQuestions(block).length,
    )
    for (const { block: quizBlock, label } of quizEntries) {
      const result = quizResults?.[`q:${quizBlock.id}`] || null
      const percentage = Number(result?.percentage || 0)
      if (!(Boolean(result?.passed) || percentage >= QUIZ_PASS_PERCENTAGE)) {
        const name = quizBlock.title
          ? `Quiz "${quizBlock.title}"`
          : `Quiz (${getBlockQuizQuestions(quizBlock).length} questions)`
        setNotice({
          title: 'Complete the quiz',
          message: result
            ? `You scored ${percentage}% on ${name} in ${label}. Score at least ${QUIZ_PASS_PERCENTAGE}% to mark this ${completeScope} complete.`
            : `Complete ${name} in ${label} before you mark this ${completeScope} complete.`,
        })
        return
      }
    }

    const codeEntries = entries.filter(
      ({ block }) => block?.type === 'code-practice' && String(block?.id || '').trim(),
    )
    for (const { block: codeBlock, label } of codeEntries) {
      const name = codeBlock.title
        ? `Coding question "${codeBlock.title}"`
        : 'Coding question'
      try {
        const data = await fetchCodePracticeSubmissions(courseId, codeBlock.id, authUser)
        const bestScore = Number(data?.bestScore || 0)
        if (bestScore < CODE_PRACTICE_PASS_PERCENTAGE) {
          setNotice({
            title: 'Complete the coding question',
            message:
              bestScore > 0
                ? `Your best score for ${name} in ${label} is ${bestScore}%. Score at least ${CODE_PRACTICE_PASS_PERCENTAGE}% to mark this ${completeScope} complete.`
                : `Submit a solution for ${name} in ${label} before you mark this ${completeScope} complete.`,
          })
          return
        }
      } catch {
        setNotice({
          title: 'Could not check your submission',
          message: `Could not check your submission for ${name} in ${label}. Check your connection and try again.`,
        })
        return
      }
    }

    const nextCompleted = chapterFinished
      ? [...new Set([...completedChapters, activeChapter])].sort((first, second) => first - second)
      : completedChapters
    const nextSections = sections.length
      ? { ...completedSections, [String(activeChapter)]: nextSectionIndexes }
      : completedSections
    setSavingProgress(true)
    setProgressError('')

    try {
      const progress = await saveLearningProgress(
        courseId,
        nextCompleted,
        authUser,
        sections.length ? nextSections : null,
      )
      const serverCompleted = normalizeCompletedChapters(progress)
      applyServerProgress(progress)

      const chaptersNow = getChapters()
      if (!instituteView && chaptersNow.length && serverCompleted.length >= chaptersNow.length && !certificateReady) {
        const certificate = await issueServerCertificateForCourse(courseId, authUser, nextCompleted)
        if (certificate) setCertificateReady(true)
      }

      const atChapterEnd = sections.length === 0 || sectionIndex >= sections.length - 1
      if (chapterFinished && atChapterEnd && getQuizQuestions(getChapters()[activeChapter]).length) {
        setActiveTab('quiz')
        scrollToContent()
      }
    } catch (requestError) {
      setProgressError(requestError?.message || 'Could not save your progress.')
    } finally {
      setSavingProgress(false)
    }
  }

  function hasNextAfterQuiz() {
    const chapters = getChapters()
    const sectionCount = getSections(activeChapter).length

    if (sectionCount > 0 && activeSection < sectionCount - 1) return true
    return activeChapter < chapters.length - 1
  }

  function advanceAfterQuizBlock() {
    const chapters = getChapters()
    const sectionCount = getSections(activeChapter).length

    if (sectionCount > 0 && activeSection < sectionCount - 1) {
      setActiveSection(activeSection + 1)
      setActiveTab('content')
      scrollToContent()
      return
    }

    if (activeChapter < chapters.length - 1) {
      setActiveChapter(activeChapter + 1)
      setActiveSection(0)
      setActiveTab('content')
      scrollToContent()
    }
  }

  function hasNextAfterQuizBlock() {
    const chapters = getChapters()
    const sectionCount = getSections(activeChapter).length

    if (sectionCount > 0 && activeSection < sectionCount - 1) return true
    return activeChapter < chapters.length - 1
  }

  function goToNextAfterQuiz() {
    markCurrentComplete()

    const chapters = getChapters()
    const sectionCount = getSections(activeChapter).length

    if (sectionCount > 0 && activeSection < sectionCount - 1) {
      setActiveSection(activeSection + 1)
      setActiveTab('content')
      scrollToContent()
      return
    }

    if (activeChapter < chapters.length - 1) {
      setActiveChapter(activeChapter + 1)
      setActiveSection(0)
      setActiveTab('content')
      scrollToContent()
    }
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      setAuthUser(currentUser)
      setAuthReady(true)
      if (!currentUser) {
        setCompletedChapters([])
        setCompletedSections({})
        setQuizResults({})
        setCertificateReady(false)
      }
    })

    return unsubscribe
  }, [courseId])

  useEffect(() => {
    if (!authReady) return undefined

    let active = true

    setLoading(true)
    setError('')
    setProgressError('')
    setCourse(null)
    setShowWelcome(false)

    if (!authUser) {
      setError('Please log in to access this course.')
      setLoading(false)
      return undefined
    }

    Promise.all([
      fetchLearningCourse(courseId, authUser),
      fetchLearningProgress(courseId, authUser).catch(() => ({ completedChapters: [], quizResults: {} })),
      instituteView ? Promise.resolve(null) : fetchServerCertificate(courseId, authUser).catch(() => null),
    ])
      .then(([courseData, progressData, certificateData]) => {
        if (!active) return
        if (!courseData) throw new Error('This course could not be found.')

        const serverCompleted = normalizeCompletedChapters(progressData)
        const chapters = Array.isArray(courseData?.chapterDetails) ? courseData.chapterDetails : []

        setCourse(courseData)
        setCompletedChapters(serverCompleted)
        setCompletedSections(normalizeCompletedSections(progressData))
        setQuizResults(
          progressData?.quizResults && typeof progressData.quizResults === 'object'
            ? progressData.quizResults
            : {},
        )
        setCertificateReady(Boolean(certificateData))

        const savedPosition = loadCoursePosition(courseId)
        const canRestoreChapter = (index) =>
          index >= 0 &&
          index < chapters.length &&
          (index === 0 || serverCompleted.includes(index) || serverCompleted.includes(index - 1))
        const restoredChapter = savedPosition && canRestoreChapter(savedPosition.chapter) ? savedPosition.chapter : 0
        const restoredSections = Array.isArray(chapters[restoredChapter]?.sections)
          ? chapters[restoredChapter].sections
          : []
        const restoredSection = savedPosition
          ? Math.min(Math.max(savedPosition.section, 0), Math.max(restoredSections.length - 1, 0))
          : 0
        const restoredTab =
          savedPosition?.tab === 'files'
            ? 'files'
            : savedPosition?.tab === 'quiz' && getQuizQuestions(chapters[restoredChapter]).length
              ? 'quiz'
              : 'content'
        setActiveChapter(restoredChapter)
        setActiveSection(restoredSection)
        setActiveTab(restoredTab)

        const welcomeRequested = new URLSearchParams(window.location.search).get('welcome') === '1'
        const welcomeSeen = localStorage.getItem(`course-welcome-seen:${courseId}`) === '1'
        const completionPercent = chapters.length
          ? Math.round((serverCompleted.length / chapters.length) * 100)
          : 0
        setShowWelcome(welcomeRequested && completionPercent === 0 && !welcomeSeen)

        if (!instituteView && !certificateData && chapters.length && serverCompleted.length >= chapters.length) {
          issueServerCertificateForCourse(courseId, authUser, serverCompleted)
            .then((certificate) => {
              if (active && certificate) setCertificateReady(true)
            })
            .catch(() => {})
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Could not open this course.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [courseId, authReady, authUser, reloadKey])

  useEffect(() => {
    if (loading || !course) return
    saveCoursePosition(courseId, { chapter: activeChapter, section: activeSection, tab: activeTab })
  }, [courseId, loading, course, activeChapter, activeSection, activeTab])

  useEffect(() => {
    if (activeTab !== 'quiz') return undefined

    const blockedEvents = ['copy', 'cut', 'selectstart', 'dragstart', 'contextmenu']

    function preventDefault(event) {
      event.preventDefault()
    }

    function handleKeyDown(event) {
      const key = String(event.key || '').toLowerCase()
      if ((event.ctrlKey || event.metaKey) && key === 'c') event.preventDefault()
    }

    document.body.classList.add('quiz-protection-active')
    blockedEvents.forEach((eventName) => document.addEventListener(eventName, preventDefault))
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.classList.remove('quiz-protection-active')
      blockedEvents.forEach((eventName) => document.removeEventListener(eventName, preventDefault))
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeTab])

  if (loading) {
    return (
      <main className="course-page">
        <CourseDetailSkeleton />
      </main>
    )
  }

  if (error) {
    return (
      <main className="course-page">
        <ErrorState
          title="Course could not be opened"
          message={error}
          onRetry={authUser ? () => setReloadKey((key) => key + 1) : undefined}
        />
      </main>
    )
  }

  if (!course) return null

  if (showWelcome) {
    return (
      <main className="course-welcome">
        <img className="course-welcome__bg" src={welcomeImages[welcomeImageIndex]} alt="" />
        <div className="course-welcome__overlay" aria-hidden="true" />
        <header className="course-welcome__topbar">
          <span className="course-welcome__brand">ProAzure Academy</span>
        </header>
        <div className="course-welcome__content">
          <p className="course-welcome__eyebrow">ProAzure Academy</p>
          <h1>Welcome to ProAzure Academy</h1>
          <p className="course-welcome__text">
            Explore industry-oriented courses, develop practical skills, and prepare yourself for
            real-world opportunities.
          </p>
          {course.time ? <p className="course-welcome__duration">Duration: {course.time}</p> : null}
        </div>
        <footer className="course-welcome__bottombar">
          <div className="course-welcome__thumbs" aria-label="Change welcome image">
            {welcomeImages.map((image, index) => (
              <button
                key={index}
                type="button"
                className={`course-welcome__thumb${index === welcomeImageIndex ? ' is-active' : ''}`}
                onClick={() => setWelcomeImageIndex(index)}
                aria-label={`Show image ${index + 1}`}
              >
                <img src={image} alt="" />
              </button>
            ))}
          </div>
          <button
            className="course-welcome__button"
            type="button"
            onClick={() => {
              localStorage.setItem(`course-welcome-seen:${courseId}`, '1')
              setShowWelcome(false)
              window.history.replaceState({}, '', window.location.pathname)
            }}
          >
            Start Learning
          </button>
        </footer>
      </main>
    )
  }

  const chapters = Array.isArray(course.chapterDetails) ? course.chapterDetails : []
  const chapter = chapters[activeChapter] || null
  const sections = Array.isArray(chapter?.sections) ? chapter.sections : []
  const activeSectionIndex = sections.length ? Math.min(activeSection, sections.length - 1) : 0
  const currentSection = sections[activeSectionIndex] || null
  const currentQuizQuestions = getQuizQuestions(chapter)
  const completedSectionIndexes = !sections.length
    ? []
    : completedChapters.includes(activeChapter)
      ? sections.map((_, index) => index)
      : completedSections[String(activeChapter)] || []
  const isCurrentComplete = sections.length
    ? completedSectionIndexes.includes(activeSectionIndex)
    : completedChapters.includes(activeChapter)
  const isFinalSection = !sections.length || activeSectionIndex === sections.length - 1
  const canGoNext = instituteView
    ? !isFinalSection || activeChapter < chapters.length - 1
    : !isFinalSection ||
      currentQuizQuestions.length > 0 ||
      (isCurrentComplete && activeChapter < chapters.length - 1)
  const canGoPrevious = activeSectionIndex > 0 || activeChapter > 0
  const courseFiles = chapters.flatMap((chapter, chapterIndex) => {
    const blockLists = [
      ...(Array.isArray(chapter?.blocks) ? [chapter.blocks] : []),
      ...(Array.isArray(chapter?.sections)
        ? chapter.sections.map((section) => section?.blocks || [])
        : []),
    ]

    return blockLists.flatMap((blocks) =>
      blocks
        .filter((block) => block?.type === 'upload' && block?.url)
        .map((block) => ({
          ...block,
          label: block.fileName || block.value || 'Course material',
          chapterNumber: chapterIndex + 1,
        })),
    )
  })

  return (
    <main className="course-page">
      <section className="course-page__body">
        {chapters.length ? (
          <div className="course-page__layout">
            <aside className="course-page__chapters">
              <div className="course-page__sidebar-course">
                <span className="course-page__sidebar-role">
                  {normalizeRole(course.targetRole) || 'Course'}
                </span>
                <h3 className="course-page__sidebar-title">{course.title}</h3>
                <p className="course-page__sidebar-description">{course.description}</p>
                <div className="course-page__sidebar-meta">
                  <span>{course.domain}</span>
                  <span>{course.chapters} chapters</span>
                  <span>{course.time}</span>
                  {course.startDate && <span>Starts {course.startDate}</span>}
                  {course.endDate && <span>Ends {course.endDate}</span>}
                </div>
              </div>
              <h2>Chapters</h2>
              {chapters.map((item, index) => {
                const unlocked = isChapterUnlocked(index)
                const finished = completedChapters.includes(index)

                return (
                  <button
                    className={`course-page__chapter-button${index === activeChapter ? ' course-page__chapter-button--active' : ''}${finished ? ' course-page__chapter-button--completed' : ''}${unlocked || instituteView ? '' : ' course-page__chapter-button--locked'}`}
                    key={`chapter-${index}`}
                    type="button"
                    disabled={!unlocked && !instituteView}
                    onClick={() => goToChapter(index)}
                  >
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    <strong>Chapter {index + 1}</strong>
                    {finished ? (
                      <small>Completed</small>
                    ) : !unlocked && !instituteView ? (
                      <small>Locked</small>
                    ) : (
                      item.time && <small>{item.time}</small>
                    )}
                  </button>
                )
              })}

            </aside>

            <div className="course-page__main">
              {activeTab !== 'quiz' && (
                <div className="course-page__tabs" role="tablist" aria-label="Course sections">
                  <button
                    className={`course-page__tab${activeTab === 'content' ? ' course-page__tab--active' : ''}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'content'}
                    onClick={() => setActiveTab('content')}
                  >
                    Content
                  </button>
                  <button
                    className={`course-page__tab${activeTab === 'files' ? ' course-page__tab--active' : ''}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'files'}
                    onClick={() => setActiveTab('files')}
                  >
                    Files <span>{courseFiles.length}</span>
                  </button>
                  <a
                    className="course-page__dashboard-button course-page__dashboard-button--compact"
                    href={getDashboardPathForRole(getUserRole(firebaseAuth.currentUser))}
                  >
                    Back to Dashboard
                  </a>
                </div>
              )}

              {activeTab === 'content' && (
              <article className="course-page__content" ref={contentRef}>
                <div className="course-page__chapter-heading">
                  <h2>{chapter?.title || `Chapter ${activeChapter + 1}`}</h2>
                  {chapter?.time && <span className="course-page__chapter-time">{chapter.time}</span>}
                </div>
                {chapter?.description && (
                  <p className="course-page__chapter-description">{renderFormattedText(chapter.description)}</p>
                )}

                {sections.length ? (
                  <section className="course-page__section">
                    <h3>{renderFormattedText(currentSection?.title || `Section ${activeSectionIndex + 1}`)}</h3>
                    <div className="course-page__blocks">
                      {(currentSection?.blocks || []).map((block, blockIndex) =>
                        block?.type === 'code-practice' ? (
                          <CodePractice
                            key={`${block.id || 'block'}-${blockIndex}`}
                            courseId={courseId}
                            question={block}
                            user={authUser}
                            readOnly={instituteView}
                          />
                        ) : block?.type === 'quiz' ? (
                          <QuizBlock
                            key={`${block.id || 'block'}-${blockIndex}`}
                            courseId={courseId}
                            chapterIndex={activeChapter}
                            block={block}
                            user={authUser}
                            result={quizResults[`q:${block.id}`] || null}
                            onResult={handleQuizResult}
                            onNext={advanceAfterQuizBlock}
                            hasNext={hasNextAfterQuizBlock()}
                            readOnly={readOnly}
                            hideSubmit={instituteView}
                          />
                        ) : (
                          <CourseBlock block={block} key={`${block.id || 'block'}-${blockIndex}`} />
                        ),
                      )}
                    </div>
                  </section>
                ) : chapter?.blocks?.length ? (
                  <div className="course-page__blocks">
                    {chapter.blocks.map((block, index) =>
                      block?.type === 'code-practice' ? (
                        <CodePractice
                          key={`${block.id || 'block'}-${index}`}
                          courseId={courseId}
                          question={block}
                          user={authUser}
                          readOnly={instituteView}
                        />
                      ) : block?.type === 'quiz' ? (
                        <QuizBlock
                          key={`${block.id || 'block'}-${index}`}
                          courseId={courseId}
                          chapterIndex={activeChapter}
                          block={block}
                          user={authUser}
                          result={quizResults[`q:${block.id}`] || null}
                          onResult={handleQuizResult}
                          onNext={advanceAfterQuizBlock}
                          hasNext={hasNextAfterQuizBlock()}
                          readOnly={readOnly}
                          hideSubmit={instituteView}
                        />
                      ) : (
                        <CourseBlock block={block} key={`${block.id || 'block'}-${index}`} />
                      ),
                    )}
                  </div>
                ) : null}

                <div className="course-page__navigation">
                  <button
                    className="course-page__nav-button"
                    type="button"
                    disabled={!canGoPrevious}
                    onClick={handlePrevious}
                  >
                    <span aria-hidden="true">&larr;</span> Previous
                  </button>
                  <div className="course-page__navigation-center">
                    {!instituteView && (
                      <button
                        className="course-page__complete-button"
                        type="button"
                        disabled={isCurrentComplete || savingProgress || readOnly}
                        onClick={markCurrentComplete}
                      >
                        {isCurrentComplete ? 'Completed' : savingProgress ? 'Saving...' : 'Mark as Completed'}
                      </button>
                    )}
                    <span className="course-page__nav-status">
                      Chapter {activeChapter + 1} of {chapters.length}
                      {sections.length > 0 && ` · Section ${activeSectionIndex + 1} of ${sections.length}`}
                    </span>
                  </div>
                  <button
                    className="course-page__nav-button"
                    type="button"
                    disabled={!canGoNext}
                    onClick={handleNext}
                  >
                    {isFinalSection && !instituteView && currentQuizQuestions.length ? 'Start Quiz' : 'Next'}{' '}
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>
                {progressError && <p className="course-page__quiz-error">{progressError}</p>}
              </article>
              )}

              {activeTab === 'quiz' && (
                <article className="course-page__content course-page__quiz-section quiz-protected">
                  <div className="course-page__chapter-heading">
                    <h2>{chapter?.title ? `${chapter.title} quiz` : `Chapter ${activeChapter + 1} quiz`}</h2>
                    <span className="course-page__chapter-time">
                      {currentQuizQuestions.length} questions
                    </span>
                  </div>

                  {currentQuizQuestions.length ? (
                    <ChapterQuiz
                      key={`quiz-${courseId}-${activeChapter}`}
                      courseId={courseId}
                      chapterIndex={activeChapter}
                      quiz={chapter?.quiz}
                      user={authUser}
                      result={getQuizResult(quizResults, activeChapter)}
                      onResult={handleQuizResult}
                      onNext={goToNextAfterQuiz}
                      hasNext={hasNextAfterQuiz()}
                      readOnly={readOnly}
                      hideSubmit={instituteView}
                    />
                  ) : (
                    <EmptyState
                      compact
                      icon="materials"
                      title="No quiz questions yet"
                      message="Your instructor has not added questions for this chapter."
                    />
                  )}
                </article>
              )}

              {activeTab === 'files' && (
                <article className="course-page__content course-page__files">
                  <div className="course-page__chapter-heading">
                    <h2>Course files</h2>
                    <span className="course-page__chapter-time">{courseFiles.length} files</span>
                  </div>
                  {courseFiles.length ? (
                    <div className="course-page__file-list">
                      {courseFiles.map((file, fileIndex) => (
                        <a
                          className="course-page__file-item"
                          href={file.url}
                          key={`${file.publicId || file.id || 'file'}-${fileIndex}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span className="course-page__file-icon" aria-hidden="true">↓</span>
                          <span className="course-page__file-info">
                            <strong>{file.label}</strong>
                            <small>Chapter {file.chapterNumber}</small>
                          </span>
                          <span className="course-page__file-action">Open</span>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      compact
                      icon="materials"
                      title="No files uploaded yet"
                      message="Files added to course chapters will appear here."
                    />
                  )}
                </article>
              )}

              {!instituteView &&
                (certificateReady ||
                  (Array.isArray(course?.chapterDetails) &&
                    course.chapterDetails.length > 0 &&
                    completedChapters.length >= course.chapterDetails.length)) && (
                <section className="course-page__certificate">
                  <div>
                    <span className="course-page__certificate-kicker">Course completed</span>
                    <h3>Your certificate is ready</h3>
                    <p>
                      You completed all chapters. Your ProAzure Academy certificate has been issued.
                    </p>
                  </div>
                  <a
                    className="course-page__certificate-link"
                    href={`/certificate/${encodeURIComponent(courseId)}`}
                  >
                    View Certificate
                  </a>
                </section>
              )}
            </div>
          </div>
        ) : (
          <div className="course-page__main course-page__main--standalone">
            <EmptyState
              compact
              icon="materials"
              title="Course content is being prepared"
              message="Check back soon for chapters and learning materials."
            />
          </div>
        )}
      </section>
      {notice && (
        <div
          className="auth-notice"
          role="presentation"
          onClick={() => setNotice(null)}
        >
          <div
            className="auth-notice__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-notice-title"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="auth-notice__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v5" />
                <path d="M12 16h.01" />
              </svg>
            </span>
            <h2 id="course-notice-title">{notice.title}</h2>
            <p>{notice.message}</p>
            <button
              type="button"
              className="contact-submit auth-submit"
              onClick={() => setNotice(null)}
              autoFocus
            >
              OK
            </button>
          </div>
        </div>
      )}
    </main>
  )
}




