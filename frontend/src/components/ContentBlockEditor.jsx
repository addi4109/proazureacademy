import { useState } from 'react'

const COMPONENT_TYPES = [
  { value: 'heading', label: 'Heading' },
  { value: 'subheading', label: 'Subheading' },
  { value: 'description', label: 'Description' },
  { value: 'list', label: 'List' },
  { value: 'table', label: 'Table' },
  { value: 'upload', label: 'Upload' },
  { value: 'code-practice', label: 'Code Practice' },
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

function createBlock(type) {
  return {
    id: createId(),
    type,
    value: '',
    file: null,
    items: type === 'list' ? [''] : [],
    rows: type === 'table' ? createTableRows() : [],
    title: type === 'code-practice' ? '' : undefined,
    language: type === 'code-practice' ? 'Python' : undefined,
    description: type === 'code-practice' ? '' : undefined,
    inputFormat: type === 'code-practice' ? '' : undefined,
    outputFormat: type === 'code-practice' ? '' : undefined,
    constraints: type === 'code-practice' ? '' : undefined,
    sampleInput: type === 'code-practice' ? '' : undefined,
    sampleOutput: type === 'code-practice' ? '' : undefined,
    testCases: type === 'code-practice' ? [{ input: '', expectedOutput: '', hidden: true }] : undefined,
    difficulty: type === 'code-practice' ? 'Easy' : undefined,
    maxMarks: type === 'code-practice' ? 10 : undefined,
  }
}

export function createSection() {
  return { id: createId(), title: '', blocks: [] }
}

export default function ContentBlockEditor({
  blocks,
  onBlocksChange,
  leadingAction,
  sections = [],
  onSectionsChange,
  compact = false,
  sectionsOnly = false,
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [selectedType, setSelectedType] = useState('heading')

  function updateBlock(id, updater) {
    onBlocksChange(blocks.map((block) => (block.id === id ? updater(block) : block)))
  }

  function addBlock() {
    onBlocksChange([...blocks, createBlock(selectedType)])
    setIsMenuOpen(false)
  }

  function removeBlock(id) {
    onBlocksChange(blocks.filter((block) => block.id !== id))
  }

  function moveBlock(index, direction) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= blocks.length) return

    const nextBlocks = [...blocks]
    const [moved] = nextBlocks.splice(index, 1)
    nextBlocks.splice(targetIndex, 0, moved)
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

  function updateSection(id, updater) {
    onSectionsChange?.(sections.map((section) => (section.id === id ? updater(section) : section)))
  }

  function removeSection(id) {
    onSectionsChange?.(sections.filter((section) => section.id !== id))
  }

  function moveSection(index, direction) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= sections.length) return

    const nextSections = [...sections]
    const [moved] = nextSections.splice(index, 1)
    nextSections.splice(targetIndex, 0, moved)
    onSectionsChange?.(nextSections)
  }

  const selectedLabel = COMPONENT_TYPES.find((type) => type.value === selectedType)?.label || 'Heading'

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
              <div className="content-editor__menu-wrap">
                <button
                  className="admin-button admin-button--secondary"
                  type="button"
                  aria-expanded={isMenuOpen}
                  onClick={() => setIsMenuOpen((currentValue) => !currentValue)}
                >
                  {selectedLabel} ▾
                </button>
                {isMenuOpen && (
                  <div className="content-editor__menu" role="menu">
                    {COMPONENT_TYPES.map((type) => (
                      <button
                        key={type.value}
                        className={`content-editor__menu-item${selectedType === type.value ? ' content-editor__menu-item--active' : ''}`}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSelectedType(type.value)
                          setIsMenuOpen(false)
                        }}
                      >
                        {type.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button className="admin-button" type="button" onClick={addBlock}>
                Add
              </button>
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
            <div className="content-editor__block" key={block.id}>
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
                <textarea
                  className="content-editor__textarea"
                  rows="3"
                  value={block.value}
                  placeholder="Enter description"
                  onChange={(event) => updateBlock(block.id, (current) => ({ ...current, value: event.target.value }))}
                />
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
                    accept="image/*,video/*,.pdf,.doc,.docx,.ppt,.pptx,.txt,.xls,.xlsx"
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null
                      updateBlock(block.id, (current) => ({ ...current, file, value: file?.name || '' }))
                    }}
                  />
                  {block.value && <span className="content-editor__file-name">{block.value}</span>}
                </div>
              )}

              {block.type === 'code-practice' && (
                <div className="content-editor__code-practice">
                  <div className="contact-field">
                    <label>Question Title</label>
                    <input
                      type="text"
                      value={block.title || ''}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, title: event.target.value }))}
                    />
                  </div>
                  <div className="contact-field">
                    <label>Programming Language</label>
                    <select
                      value={block.language || 'Python'}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, language: event.target.value }))}
                    >
                      {['C', 'C++', 'Java', 'Python', 'JavaScript'].map((lang) => (
                        <option key={lang} value={lang}>{lang}</option>
                      ))}
                    </select>
                  </div>
                  <div className="contact-field">
                    <label>Problem Description</label>
                    <textarea
                      rows="3"
                      value={block.description || ''}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, description: event.target.value }))}
                    />
                  </div>
                  <div className="contact-field">
                    <label>Input Format</label>
                    <textarea
                      rows="2"
                      value={block.inputFormat || ''}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, inputFormat: event.target.value }))}
                    />
                  </div>
                  <div className="contact-field">
                    <label>Output Format</label>
                    <textarea
                      rows="2"
                      value={block.outputFormat || ''}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, outputFormat: event.target.value }))}
                    />
                  </div>
                  <div className="contact-field">
                    <label>Constraints</label>
                    <textarea
                      rows="2"
                      value={block.constraints || ''}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, constraints: event.target.value }))}
                    />
                  </div>
                  <div className="contact-field">
                    <label>Sample Input</label>
                    <textarea
                      rows="2"
                      value={block.sampleInput || ''}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, sampleInput: event.target.value }))}
                    />
                  </div>
                  <div className="contact-field">
                    <label>Sample Output</label>
                    <textarea
                      rows="2"
                      value={block.sampleOutput || ''}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, sampleOutput: event.target.value }))}
                    />
                  </div>
                  <div className="contact-field">
                    <label>Difficulty Level</label>
                    <select
                      value={block.difficulty || 'Easy'}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, difficulty: event.target.value }))}
                    >
                      {['Easy', 'Medium', 'Hard'].map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div className="contact-field">
                    <label>Maximum Marks</label>
                    <input
                      type="number"
                      value={block.maxMarks ?? 10}
                      onChange={(event) => updateBlock(block.id, (current) => ({ ...current, maxMarks: Number(event.target.value) }))}
                    />
                  </div>
                  <div className="contact-field">
                    <label>Expected Test Cases</label>
                    <div className="code-practice-testcases">
                      {(block.testCases || []).map((tc, index) => (
                        <div className="code-practice-testcase" key={index}>
                          <textarea
                            rows="2"
                            placeholder="Input"
                            value={tc.input || ''}
                            onChange={(event) => {
                              const next = [...(block.testCases || [])]
                              next[index] = { ...next[index], input: event.target.value }
                              updateBlock(block.id, (current) => ({ ...current, testCases: next }))
                            }}
                          />
                          <textarea
                            rows="2"
                            placeholder="Expected Output"
                            value={tc.expectedOutput || ''}
                            onChange={(event) => {
                              const next = [...(block.testCases || [])]
                              next[index] = { ...next[index], expectedOutput: event.target.value }
                              updateBlock(block.id, (current) => ({ ...current, testCases: next }))
                            }}
                          />
                          <label>
                            <input
                              type="checkbox"
                              checked={Boolean(tc.hidden)}
                              onChange={(event) => {
                                const next = [...(block.testCases || [])]
                                next[index] = { ...next[index], hidden: event.target.checked }
                                updateBlock(block.id, (current) => ({ ...current, testCases: next }))
                              }}
                            />
                            Hidden
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const next = (block.testCases || []).filter((_, i) => i !== index)
                              updateBlock(block.id, (current) => ({ ...current, testCases: next }))
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...(block.testCases || []), { input: '', expectedOutput: '', hidden: true }]
                          updateBlock(block.id, (current) => ({ ...current, testCases: next }))
                        }}
                      >
                        Add Test Case
                      </button>
                    </div>
                  </div>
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
            <div className="chapter-sections__section" key={section.id}>
              <div className="chapter-sections__header">
                <span className="chapter-sections__number">Section {index + 1}</span>
                <input
                  type="text"
                  value={section.title}
                  placeholder={`Section ${index + 1} title`}
                  onChange={(event) => updateSection(section.id, (current) => ({ ...current, title: event.target.value }))}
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
                    onClick={() => removeSection(section.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>

              <ContentBlockEditor
                compact
                blocks={section.blocks || []}
                onBlocksChange={(blocks) => updateSection(section.id, (current) => ({ ...current, blocks }))}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
