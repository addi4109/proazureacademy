function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function createQuestion() {
  return {
    id: createId(),
    question: '',
    options: ['', '', '', ''],
    answerIndex: 0,
  }
}

function normalizeQuiz(quiz) {
  return {
    questions: Array.isArray(quiz?.questions) ? quiz.questions : [],
  }
}

function getAnswerIndex(question) {
  const answerIndex = Number(question?.answerIndex)
  return Number.isInteger(answerIndex) && answerIndex >= 0 ? answerIndex : 0
}

export default function QuizEditor({
  quiz,
  onChange,
  heading = 'Quiz',
  description = 'Add questions for students to answer here.',
}) {
  const questions = normalizeQuiz(quiz).questions

  function updateQuestions(nextQuestions) {
    onChange({ questions: nextQuestions })
  }

  function updateQuestion(id, updater) {
    updateQuestions(questions.map((question) => (question.id === id ? updater(question) : question)))
  }

  function moveQuestion(index, direction) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= questions.length) return

    const nextQuestions = [...questions]
    const [moved] = nextQuestions.splice(index, 1)
    nextQuestions.splice(targetIndex, 0, moved)
    updateQuestions(nextQuestions)
  }

  function removeQuestion(id) {
    updateQuestions(questions.filter((question) => question.id !== id))
  }

  function updateOption(questionId, optionIndex, value) {
    updateQuestion(questionId, (question) => ({
      ...question,
      options: question.options.map((option, index) => (index === optionIndex ? value : option)),
    }))
  }

  function addOption(questionId) {
    updateQuestion(questionId, (question) => ({
      ...question,
      options: [...question.options, ''],
    }))
  }

  function removeOption(questionId, optionIndex) {
    updateQuestion(questionId, (question) => {
      if (question.options.length <= 2) return question

      const currentAnswerIndex = getAnswerIndex(question)
      const nextAnswerIndex =
        currentAnswerIndex === optionIndex
          ? 0
          : currentAnswerIndex > optionIndex
            ? currentAnswerIndex - 1
            : currentAnswerIndex

      return {
        ...question,
        options: question.options.filter((_, index) => index !== optionIndex),
        answerIndex: nextAnswerIndex,
      }
    })
  }

  return (
    <div className="quiz-editor">
      <div className="quiz-editor__header">
        <div>
          <h3>{heading}</h3>
          <p>{description}</p>
        </div>
        <button
          className="admin-button admin-button--secondary"
          type="button"
          onClick={() => updateQuestions([...questions, createQuestion()])}
        >
          Add Question
        </button>
      </div>

      {questions.length ? (
        <div className="quiz-editor__questions">
          {questions.map((question, questionIndex) => (
            <div className="quiz-editor__question" key={question.id}>
              <div className="quiz-editor__question-header">
                <strong>Question {questionIndex + 1}</strong>
                <label className="quiz-editor__answer-select">
                  Correct answer
                  <select
                    value={getAnswerIndex(question)}
                    onChange={(event) =>
                      updateQuestion(question.id, (current) => ({
                        ...current,
                        answerIndex: Number(event.target.value),
                      }))
                    }
                  >
                    {question.options.map((_, optionIndex) => (
                      <option value={optionIndex} key={optionIndex}>
                        Option {optionIndex + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="quiz-editor__question-actions">
                  <button
                    type="button"
                    onClick={() => moveQuestion(questionIndex, -1)}
                    disabled={questionIndex === 0}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveQuestion(questionIndex, 1)}
                    disabled={questionIndex === questions.length - 1}
                  >
                    ↓
                  </button>
                  <button
                    className="quiz-editor__remove"
                    type="button"
                    onClick={() => removeQuestion(question.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>

              <textarea
                className="quiz-editor__question-input"
                rows="2"
                value={question.question}
                placeholder="Enter your question"
                onChange={(event) =>
                  updateQuestion(question.id, (current) => ({
                    ...current,
                    question: event.target.value,
                  }))
                }
              />

              <div className="quiz-editor__options">
                {question.options.map((option, optionIndex) => (
                  <div className="quiz-editor__option" key={optionIndex}>
                    {getAnswerIndex(question) === optionIndex && (
                      <span className="quiz-editor__correct-badge">Correct</span>
                    )}
                    <input
                      type="text"
                      value={option}
                      placeholder={`Option ${optionIndex + 1}`}
                      onChange={(event) => updateOption(question.id, optionIndex, event.target.value)}
                    />
                    <button
                      type="button"
                      title="Remove option"
                      disabled={question.options.length <= 2}
                      onClick={() => removeOption(question.id, optionIndex)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <button
                className="quiz-editor__add-option"
                type="button"
                disabled={question.options.length >= 6}
                onClick={() => addOption(question.id)}
              >
                Add option
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="quiz-editor__empty">No questions added yet. Click “Add Question” to create one.</div>
      )}
    </div>
  )
}
