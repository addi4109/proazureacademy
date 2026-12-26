import { useEffect, useRef, useState } from 'react'

const COMPONENT_TYPES = [
  { value: 'heading', label: 'Heading' },
  { value: 'subheading', label: 'Subheading' },
  { value: 'description', label: 'Description' },
  { value: 'list', label: 'List' },
  { value: 'table', label: 'Table' },
  { value: 'upload', label: 'Upload' },
  { value: 'code-practice', label: 'Code Practice' },
  { value: 'quiz', label: 'Quiz' },
]

function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function createTableRows() {
  return [
    ['', ''],
    ['', ''],
  ]
}

function hasConfiguredTestCases(testCases) {
  return (
    Array.isArray(testCases) &&
    testCases.some(
      (testCase) =>
        String(testCase?.input ?? '').trim() || String(testCase?.expectedOutput ?? '').trim(),
    )
  )
}

function createBlock(type) {
  return {
    id: createId(),
    type,
    value: '',
    file: null,
    items: type === 'list' ? [''] : [],
    rows: type === 'table' ? createTableRows() : [],
    title: type === 'code-practice' || type === 'quiz' ? '' : undefined,
    language: type === 'code-practice' ? 'Python' : undefined,
    questions: type === 'quiz' ? [{ id: createId(), question: '', options: ['', ''], answerIndex: 0 }] : undefined,
    description: type === 'code-practice' ? '' : undefined,
    testCases: type === 'code-practice' ? [{ input: '', expectedOutput: '', hidden: true }] : undefined,
    difficulty: type === 'code-practice' ? 'Easy' : undefined,
    maxMarks: type === 'code-practice' ? 10 : undefined,
  }
}

export function createSection() {
  return { id: createId(), title: '', blocks: [] }
}

// Old saved posts can miss ids or share the same id. Give every section and
// block a unique id so updates and React keys target the right item.
export function ensureUniqueSectionIds(sections) {
  const usedSectionIds = new Set()
  const uniqueId = (value, used) => {
    const id = String(value || '').trim()
    if (id && !used.has(id)) {
      used.add(id)
      return id
    }
    let nextId = createId()
    while (used.has(nextId)) nextId = createId()
    used.add(nextId)
    return nextId
  }

  return (Array.isArray(sections) ? sections : []).map((section) => {
    const id = uniqueId(section?.id, usedSectionIds)
    const usedBlockIds = new Set()
    const blocks = (Array.isArray(section?.blocks) ? section.blocks : []).map((block) => {
      const blockId = uniqueId(block?.id, usedBlockIds)
      return blockId === block?.id ? block : { ...block, id: blockId }
    })
    if (id === section?.id && blocks.every((block, index) => block === section.blocks[index])) {
      return section
    }
    return { ...section, id, blocks }
  })
}

export default function ContentBlockEditor({
  blocks,
  onBlocksChange,
  leadingAction,
  sections = [],
  onSectionsChange,
  compact = false,
  sectionsOnly = false,
      programmingQuestions = [],
  fetchProgrammingQuestions,
  onProgrammingQuestionsLoaded,
}) {
  const blocksRef = useRef(blocks)
  const sectionsRef = useRef(sections)
  useEffect(() => { blocksRef.current = blocks }, [blocks])
  useEffect(() => { sectionsRef.current = sections }, [sections])

  function updateBlock(id, updater) {
    let matched = false
    const nextBlocks = blocksRef.current.map((block) => {
      if (matched || block.id !== id) return block
      matched = true
      return updater(block)
    })
    blocksRef.current = nextBlocks
    onBlocksChange(nextBlocks)
  }

  function addBlock(type) {
    const nextBlocks = [...blocksRef.current, createBlock(type)]
    blocksRef.current = nextBlocks
    onBlocksChange(nextBlocks)
  }

  function removeBlock(id) {
    const nextBlocks = blocksRef.current.filter((block) => block.id !== id)
    blocksRef.current = nextBlocks
    onBlocksChange(nextBlocks)
  }

  function moveBlock(index, direction) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= blocksRef.current.length) return

    const nextBlocks = [...blocksRef.current]
    const [moved] = nextBlocks.splice(index, 1)
    nextBlocks.splice(targetIndex, 0, moved)
    blocksRef.current = nextBlocks
    onBlocksChange(nextBlocks)
  }

  function updateListItem(blockId, itemIndex, value) {
    updateBlock(blockId, (block) => ({
      ...block,
      items: block.items.map((item, index) => (index === itemIndex ? value : item)),
    }))
  }

  function addListItem(blockId) {
    updateBlock(blockId, (block) => ({ ...block, items: [...block.items, ''] }))
  }

  function removeListItem(blockId, itemIndex) {
    updateBlock(blockId, (block) => ({
      ...block,
      items: block.items.filter((_, index) => index !== itemIndex),
    }))
  }

  function updateTableCell(blockId, rowIndex, columnIndex, value) {
    updateBlock(blockId, (block) => ({
      ...block,
      rows: (block.rows || []).map((row, currentRowIndex) =>
        currentRowIndex === rowIndex
          ? row.map((cell, currentColumnIndex) =>
              currentColumnIndex === columnIndex ? value : cell,
            )
          : row,
      ),
    }))
  }

  function addTableRow(blockId) {
    updateBlock(blockId, (block) => {
      const rows = Array.isArray(block.rows) && block.rows.length ? block.rows : createTableRows()
      const columnCount = rows[0]?.length || 2
      return { ...block, rows: [...rows, Array(columnCount).fill('')] }
    })
  }

  function removeTableRow(blockId, rowIndex) {
    updateBlock(blockId, (block) => ({
      ...block,
      rows: (block.rows || []).filter((_, index) => index !== rowIndex),
    }))
  }

  function addTableColumn(blockId) {
    updateBlock(blockId, (block) => {
      const rows = Array.isArray(block.rows) && block.rows.length ? block.rows : createTableRows()
      return { ...block, rows: rows.map((row) => [...row, '']) }
    })
  }

  function removeTableColumn(blockId, columnIndex) {
    updateBlock(blockId, (block) => ({
      ...block,
      rows: (block.rows || []).map((row) => row.filter((_, index) => index !== columnIndex)),
    }))
  }

  function updateSectionAt(index, updater) {
    const nextSections = sectionsRef.current.map((section, sectionIndex) =>
      sectionIndex === index ? updater(section) : section,
    )
    sectionsRef.current = nextSections
    onSectionsChange?.(nextSections)
  }

  function removeSection(index) {
    const nextSections = sectionsRef.current.filter((_, sectionIndex) => sectionIndex !== index)
    sectionsRef.current = nextSections
    onSectionsChange?.(nextSections)
  }

  function moveSection(index, direction) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= sectionsRef.current.length) return

    const nextSections = [...sectionsRef.current]
    const [moved] = nextSections.splice(index, 1)
    nextSections.splice(targetIndex, 0, moved)
    sectionsRef.current = nextSections
    onSectionsChange?.(nextSections)
  }

    useEffect(() => {
    if (Array.isArray(programmingQuestions) && programmingQuestions.length > 0) return
    if (typeof fetchProgrammingQuestions !== 'function') return
    let active = true
    fetchProgrammingQuestions({})
      .then((data) => {
        if (!active) return
        const questions = Array.isArray(data) ? data : data?.questions || []
        if (typeof onProgrammingQuestionsLoaded === 'function') {
          onProgrammingQuestionsLoaded(questions)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [programmingQuestions, fetchProgrammingQuestions, onProgrammingQuestionsLoaded])

  return (
    <div className={`content-editor${compact ? ' content-editor--compact' : ''}`}>
      <div className="content-editor__toolbar">
        {!compact && (
          <div className="content-editor__intro">
            <h3>Content components</h3>
            <p>Add blocks to build the chapter content.</p>
          </div>
        )}
        <div className="content-editor__controls">
          {leadingAction && <div className="content-editor__leading-action">{leadingAction}</div>}
          {!sectionsOnly && (
            <>
              <div className="content-editor__menu content-editor__menu--inline" role="menu">
                {COMPONENT_TYPES.map((type) => (
                  <button
                    key={type.value}
                    className="content-editor__menu-item"
                    type="button"
                    role="menuitem"
                    onClick={() => addBlock(type.value)}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {!sectionsOnly && (
      <div className="content-editor__blocks">
        {blocks.length === 0 ? (
          <div className="content-editor__empty">No components added yet. Choose a component and click Add.</div>
        ) : (
          blocks.map((block, index) => (
            <div className="content-editor__block" key={block.id || `block-${index}`}>
              <div className="content-editor__block-header">
                <span className="content-editor__badge">
                  {block.type === 'table' || block.rows?.length
                    ? 'Table'
                    : COMPONENT_TYPES.find((type) => type.value === block.type)?.label || block.type}
                </span>
                <div className="content-editor__block-actions">
                  <button type="button" onClick={() => moveBlock(index, -1)} disabled={index === 0}>
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveBlock(index, 1)}
                    disabled={index === blocks.length - 1}
                  >
                    ↓
                  </button>
                  <button className="content-editor__remove" type="button" onClick={() => removeBlock(block.id)}>
                    Remove
                  </button>
                </div>
              </div>

              {(block.type === 'heading' || block.type === 'subheading') && (
                <input
                  className="content-editor__input"
                  type="text"
                  value={block.value}
                  placeholder={block.type === 'heading' ? 'Enter heading' : 'Enter subheading'}
                  onChange={(event) => updateBlock(block.id, (current) => ({ ...current, value: event.target.value }))}
                />
              )}

              {block.type === 'description' && (
                <>
                  <label className="content-editor__switch">
                    <input
                      type="checkbox"
                      checked={Boolean(block.highlight)}
                      onChange={(event) =>
                        updateBlock(block.id, (current) => ({ ...current, highlight: event.target.checked }))
                      }
                    />
                    <span className="content-editor__switch-track" aria-hidden="true" />
                    <span className="content-editor__switch-label">Highlight this description</span>
                  </label>
                  <textarea
                    className="content-editor__textarea"
                    rows="3"
                    value={block.value}
                    placeholder="Enter description"
                    onChange={(event) => updateBlock(block.id, (current) => ({ ...current, value: event.target.value }))}
                  />
                </>
              )}

              {block.type === 'list' && (
                <div className="content-editor__list">
                  {block.items.map((item, itemIndex) => (
                    <div className="content-editor__list-row" key={itemIndex}>
                      <input
                        type="text"
                        value={item}
                        placeholder={`List item ${itemIndex + 1}`}
                        onChange={(event) => updateListItem(block.id, itemIndex, event.target.value)}
                      />
                      <button type="button" onClick={() => removeListItem(block.id, itemIndex)}>
                        ×
                      </button>
                    </div>
                  ))}
                  <button
                    className="content-editor__add-item"
                    type="button"
                    onClick={() => addListItem(block.id)}
                  >
                    Add item
                  </button>
                </div>
              )}

              {(block.type === 'table' || Boolean(block.rows?.length)) && (
                <div className="content-editor__table">
                  {(block.rows || []).map((row, rowIndex) => (
                    <div className="content-editor__table-row" key={rowIndex}>
                      {row.map((cell, columnIndex) => (
                        <div className="content-editor__table-cell" key={columnIndex}>
                          <input
                            type="text"
                            value={cell}
                            placeholder={`R${rowIndex + 1}C${columnIndex + 1}`}
                            onChange={(event) =>
                              updateTableCell(block.id, rowIndex, columnIndex, event.target.value)
                            }
                          />
                          <button
                            type="button"
                            title="Remove column"
                            onClick={() => removeTableColumn(block.id, columnIndex)}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      <button
                        className="content-editor__table-row-remove"
                        type="button"
                        title="Remove row"
                        onClick={() => removeTableRow(block.id, rowIndex)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <div className="content-editor__table-actions">
                    <button type="button" onClick={() => addTableRow(block.id)}>
                      Add row
                    </button>
                    <button type="button" onClick={() => addTableColumn(block.id)}>
                      Add column
                    </button>
                  </div>
                </div>
              )}

              {block.type === 'upload' && (
                <div className="content-editor__upload">
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={(event) => {
                      const input = event.target
                      const file = input.files?.[0] || null
                      if (file && !/^(image|video)\//i.test(String(file.type || ''))) {
                        window.alert('Only image and video files can be uploaded.')
                        input.value = ''
                        return
                      }
                      updateBlock(block.id, (current) => ({ ...current, file, value: file?.name || '' }))
                    }}
                  />
                  <span className="content-editor__upload-hint">Images and videos only.</span>
                  {block.value && <span className="content-editor__file-name">{block.value}</span>}
                </div>
              )}

              {block.type === 'code-practice' && (
                <div className="content-editor__code-practice">
                  <div className="contact-field">
                    <label>Programming Question ({programmingQuestions.length})</label>
                    <select
                      value={block.programmingQuestionId || ''}
                      onChange={(event) => {
                        const selectedId = event.target.value
                        const selected = programmingQuestions.find((q) => String(q.id) === String(selectedId))
                        updateBlock(block.id, (current) => ({
                          ...current,
                          programmingQuestionId: selectedId,
                          ...(selected
                            ? {
                                title: selected.title || current.title,
                                language: selected.language || current.language,
                                description: selected.statement || current.description,
                                difficulty: selected.difficulty || current.difficulty,
                                maxMarks: Number.isFinite(Number(selected.marks)) ? Number(selected.marks) : current.maxMarks,
                                sampleInput: selected.sampleInput || '',
                                sampleOutput: selected.sampleOutput || '',
                                explanation: selected.explanation || '',
                                ...(hasConfiguredTestCases(current.testCases)
                                  ? {}
                                  : {
                                      testCases:
                                        selected.sampleInput || selected.sampleOutput
                                          ? [
                                              {
                                                input: selected.sampleInput || '',
                                                expectedOutput: selected.sampleOutput || '',
                                                hidden: false,
                                              },
                                            ]
                                          : current.testCases,
                                    }),
                              }
                            : {}),
                        }))
                      }}
                    >
                      <option value="">Select a programming question</option>
                      {programmingQuestions.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.title || q.statement?.slice(0, 60) || q.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="contact-field">
                    <label>Expected Test Cases</label>
                    <div className="code-practice-testcases">
                      {(block.testCases || []).map((testCase, testCaseIndex) => (
                        <div className="code-practice-testcase" key={testCaseIndex}>
                          <textarea
                            rows="2"
                            placeholder="Input (STDIN)"
                            value={testCase.input || ''}
                            onChange={(event) => {
                              const value = event.target.value
                              updateBlock(block.id, (current) => {
                                const next = [...(current.testCases || [])]
                                if (!next[testCaseIndex]) return current
                                next[testCaseIndex] = { ...next[testCaseIndex], input: value }
                                return { ...current, testCases: next }
                              })
                            }}
                          />
                          <textarea
                            rows="2"
                            placeholder="Expected Output"
                            value={testCase.expectedOutput || ''}
                            onChange={(event) => {
                              const value = event.target.value
                              updateBlock(block.id, (current) => {
                                const next = [...(current.testCases || [])]
                                if (!next[testCaseIndex]) return current
                                next[testCaseIndex] = { ...next[testCaseIndex], expectedOutput: value }
                                return { ...current, testCases: next }
                              })
                            }}
                          />
                          <label>
                            <input
                              type="checkbox"
                              checked={Boolean(testCase.hidden)}
                              onChange={(event) => {
                                const value = event.target.checked
                                updateBlock(block.id, (current) => {
                                  const next = [...(current.testCases || [])]
                                  if (!next[testCaseIndex]) return current
                                  next[testCaseIndex] = { ...next[testCaseIndex], hidden: value }
                                  return { ...current, testCases: next }
                                })
                              }}
                            />
                            Hidden
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              updateBlock(block.id, (current) => ({
                                ...current,
                                testCases: (current.testCases || []).filter(
                                  (_, index) => index !== testCaseIndex,
                                ),
                              }))
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          updateBlock(block.id, (current) => ({
                            ...current,
                            testCases: [
                              ...(current.testCases || []),
                              { input: '', expectedOutput: '', hidden: false },
                            ],
                          }))
                        }}
                      >
                        Add Test Case
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {block.type === 'quiz' && (
                <div className="content-editor__quiz">
                  <div className="contact-field">
                    <label>Quiz Title</label>
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, title: event.target.value }))}
                    />
                  </div>
                  {(block.questions || []).map((question, questionIndex) => (
                    <div className="content-editor__quiz-question" key={question.id || questionIndex}>
                      <div className="contact-field">
                        <label>Question {questionIndex + 1}</label>
                        <input
                          type="text"
                          value={question.question || ''}
                          onChange={(event) => {
                            const value = event.target.value
                            updateBlock(block.id, (current) => {
                              const next = [...(current.questions || [])]
                              if (!next[questionIndex]) return current
                              next[questionIndex] = { ...next[questionIndex], question: value }
                              return { ...current, questions: next }
                            })
                          }}
                        />
                      </div>
                      {(question.options || []).map((option, optionIndex) => (
                        <div className="content-editor__quiz-option" key={optionIndex}>
                          <input
                            type="text"
                            value={option}
                            placeholder={`Option ${optionIndex + 1}`}
                            onChange={(event) => {
                              const value = event.target.value
                              updateBlock(block.id, (current) => {
                                const next = [...(current.questions || [])]
                                const q = next[questionIndex]
                                if (!q) return current
                                const options = [...(q.options || [])]
                                options[optionIndex] = value
                                next[questionIndex] = { ...q, options }
                                return { ...current, questions: next }
                              })
                            }}
                          />
                          <label>
                            <input
                              type="radio"
                              name={`answer-${block.id}-${questionIndex}`}
                              checked={Number(question.answerIndex) === optionIndex}
                              onChange={() => {
                                updateBlock(block.id, (current) => {
                                  const next = [...(current.questions || [])]
                                  if (!next[questionIndex]) return current
                                  next[questionIndex] = { ...next[questionIndex], answerIndex: optionIndex }
                                  return { ...current, questions: next }
                                })
                              }}
                            />
                            Correct
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              updateBlock(block.id, (current) => {
                                const next = [...(current.questions || [])]
                                const q = next[questionIndex]
                                if (!q) return current
                                const options = (q.options || []).filter((_, index) => index !== optionIndex)
                                next[questionIndex] = { ...q, options }
                                return { ...current, questions: next }
                              })
                            }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      <div className="content-editor__quiz-actions">
                        <button
                          type="button"
                          onClick={() => {
                            updateBlock(block.id, (current) => {
                              const next = [...(current.questions || [])]
                              const q = next[questionIndex]
                              if (!q) return current
                              next[questionIndex] = {
                                ...q,
                                options: [...(q.options || []), ''],
                              }
                              return { ...current, questions: next }
                            })
                          }}
                        >
                          Add Option
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateBlock(block.id, (current) => ({
                              ...current,
                              questions: (current.questions || []).filter((_, index) => index !== questionIndex),
                            }))
                          }}
                        >
                          Remove Question
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      updateBlock(block.id, (current) => ({
                        ...current,
                        questions: [...(current.questions || []), { id: createId(), question: '', options: ['', ''], answerIndex: 0 }],
                      }))
                    }}
                  >
                    Add Question
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
      )}

      {sections.length > 0 && onSectionsChange && (
        <div className="content-editor__sections">
          {sections.map((section, index) => (
            <div className="chapter-sections__section" key={section.id || `section-${index}`}>
              <div className="chapter-sections__header">
                <span className="chapter-sections__number">Section {index + 1}</span>
                <input
                  type="text"
                  value={section.title}
                  placeholder={`Section ${index + 1} title`}
                  onChange={(event) =>
                    updateSectionAt(index, (current) => ({ ...current, title: event.target.value }))
                  }
                />
                <div className="chapter-sections__actions">
                  <button type="button" onClick={() => moveSection(index, -1)} disabled={index === 0}>
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(index, 1)}
                    disabled={index === sections.length - 1}
                  >
                    ↓
                  </button>
                  <button
                    className="chapter-sections__remove"
                    type="button"
                    onClick={() => removeSection(index)}
                  >
                    Remove
                  </button>
                </div>
              </div>

              <ContentBlockEditor
                compact
                blocks={section.blocks || []}
                onBlocksChange={(blocks) => updateSectionAt(index, (current) => ({ ...current, blocks }))}
                programmingQuestions={programmingQuestions}
                fetchProgrammingQuestions={fetchProgrammingQuestions}
                onProgrammingQuestionsLoaded={onProgrammingQuestionsLoaded}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
