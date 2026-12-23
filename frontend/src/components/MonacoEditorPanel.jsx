import { Editor, loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor'
import editorWorker from 'monaco-editor/editor/editor.worker?worker'

// Monaco is bundled locally so the editor works without a CDN connection.
if (typeof self !== 'undefined' && !self.MonacoEnvironment) {
  self.MonacoEnvironment = { getWorker: () => new editorWorker() }
}
loader.config({ monaco })

export default function MonacoEditorPanel({
  height = '360px',
  language,
  theme,
  value,
  onChange,
  readOnly = false,
  options = {},
  allowTransfer = false,
}) {
  function handleEditorMount(editor) {
    // Some callers allow paste and drop, for example code practice.
    if (allowTransfer) return

    const container = editor.getDomNode()
    const blockTransfer = (event) => {
      event.preventDefault()
      event.stopPropagation()
    }

    container?.addEventListener('paste', blockTransfer, true)
    container?.addEventListener('drop', blockTransfer, true)

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyV, () => {})

    const keySubscription = editor.onKeyDown((event) => {
      const browserEvent = event.browserEvent
      const key = String(browserEvent?.key || '').toLowerCase()
      if ((browserEvent?.ctrlKey || browserEvent?.metaKey) && key === 'v') {
        browserEvent.preventDefault()
        browserEvent.stopPropagation()
      }
    })

    const disposeSubscription = editor.onDidDispose(() => {
      container?.removeEventListener('paste', blockTransfer, true)
      container?.removeEventListener('drop', blockTransfer, true)
      keySubscription.dispose()
      disposeSubscription.dispose()
    })
  }

  return (
    <Editor
      height={height}
      language={language}
      theme={theme}
      value={value}
      onChange={onChange}
      onMount={handleEditorMount}
      loading={<span className="code-runner__editor-loading">Loading editor…</span>}
      options={{
        readOnly,
        contextmenu: false,
        dropIntoEditor: { enabled: false },
        fontSize: 14,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        lineNumbers: 'on',
        autoIndent: 'full',
        tabSize: 4,
        automaticLayout: true,
        wordWrap: 'on',
        padding: { top: 12, bottom: 12 },
        ...options,
      }}
    />
  )
}
