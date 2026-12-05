import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'

const MAX_OUTPUT_BYTES = 64 * 1024
const DEFAULT_TIMEOUT_MS = 5000

function createTempDir() {
  const dir = path.join(os.tmpdir(), `codepractice-${crypto.randomBytes(8).toString('hex')}`)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

function cleanup(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true })
  } catch {
    // Ignore cleanup failures.
  }
}

function runProcess(command, args, options = {}) {
  return new Promise((resolve) => {
    const { cwd, input = '', timeoutMs = DEFAULT_TIMEOUT_MS, env = {} } = options
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''
    let stdoutBytes = 0
    let stderrBytes = 0
    let timedOut = false
    let killed = false

    const timer = setTimeout(() => {
      timedOut = true
      try {
        child.kill('SIGKILL')
      } catch {
        // Ignore.
      }
    }, timeoutMs)

    child.stdout.on('data', (chunk) => {
      if (stdoutBytes < MAX_OUTPUT_BYTES) {
        stdout += chunk.toString('utf8')
        stdoutBytes += chunk.length
      }
    })
    child.stderr.on('data', (chunk) => {
      if (stderrBytes < MAX_OUTPUT_BYTES) {
        stderr += chunk.toString('utf8')
        stderrBytes += chunk.length
      }
    })

    child.on('error', (error) => {
      clearTimeout(timer)
      resolve({ exitCode: null, signal: null, stdout, stderr: `${stderr}\n${error.message}`.trim(), timedOut: false, spawnError: error.message })
    })

    child.on('close', (code, signal) => {
      clearTimeout(timer)
      resolve({ exitCode: code, signal, stdout, stderr, timedOut, spawnError: null })
    })

    try {
      if (input !== undefined && input !== null) child.stdin.write(String(input))
      child.stdin.end()
    } catch {
      // Ignore stdin errors.
    }
  })
}

export const SUPPORTED_LANGUAGES = ['python', 'javascript', 'java', 'c', 'cpp']

export async function executeCode({ language, code, stdin = '', timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const lang = String(language || '').toLowerCase()
  const dir = createTempDir()
  const startedAt = Date.now()

  try {
    if (lang === 'python') {
      const file = path.join(dir, 'main.py')
      fs.writeFileSync(file, code, 'utf8')
      let result = await runProcess('python3', [file], { cwd: dir, input: stdin, timeoutMs })
      if (result.spawnError || /not found|ENOENT/i.test(result.stderr || '')) {
        result = await runProcess('python', [file], { cwd: dir, input: stdin, timeoutMs })
      }
      return finalize(result, startedAt)
    }

    if (lang === 'javascript' || lang === 'js') {
      const file = path.join(dir, 'main.js')
      fs.writeFileSync(file, code, 'utf8')
      const result = await runProcess('node', [file], { cwd: dir, input: stdin, timeoutMs })
      return finalize(result, startedAt)
    }

    if (lang === 'java') {
      const file = path.join(dir, 'Main.java')
      fs.writeFileSync(file, code, 'utf8')
      const compile = await runProcess('javac', ['Main.java'], { cwd: dir, input: '', timeoutMs })
      if (compile.exitCode !== 0) {
        return finalize({ ...compile, stdout: '', stderr: compile.stderr || compile.stdout }, startedAt, 'compile')
      }
      const result = await runProcess('java', ['-cp', dir, 'Main'], { cwd: dir, input: stdin, timeoutMs })
      return finalize(result, startedAt)
    }

    if (lang === 'c') {
      const file = path.join(dir, 'main.c')
      fs.writeFileSync(file, code, 'utf8')
      const compile = await runProcess('gcc', ['-O2', '-o', 'main', 'main.c'], { cwd: dir, input: '', timeoutMs })
      if (compile.exitCode !== 0) {
        return finalize({ ...compile, stdout: '', stderr: compile.stderr || compile.stdout }, startedAt, 'compile')
      }
      const result = await runProcess(path.join(dir, 'main'), [], { cwd: dir, input: stdin, timeoutMs })
      return finalize(result, startedAt)
    }

    if (lang === 'cpp' || lang === 'c++') {
      const file = path.join(dir, 'main.cpp')
      fs.writeFileSync(file, code, 'utf8')
      const compile = await runProcess('g++', ['-O2', '-std=c++17', '-o', 'main', 'main.cpp'], { cwd: dir, input: '', timeoutMs })
      if (compile.exitCode !== 0) {
        return finalize({ ...compile, stdout: '', stderr: compile.stderr || compile.stdout }, startedAt, 'compile')
      }
      const result = await runProcess(path.join(dir, 'main'), [], { cwd: dir, input: stdin, timeoutMs })
      return finalize(result, startedAt)
    }

    return {
      status: 'error',
      stdout: '',
      stderr: `Unsupported language: ${language}`,
      exitCode: null,
      executionTimeMs: Date.now() - startedAt,
      timedOut: false,
      phase: 'validate',
    }
  } finally {
    cleanup(dir)
  }
}

function finalize(result, startedAt, phase = 'run') {
  const executionTimeMs = Date.now() - startedAt
  let status = 'success'
  if (result.spawnError) status = 'error'
  else if (result.timedOut) status = 'timeout'
  else if (result.exitCode !== 0) status = phase === 'compile' ? 'compile_error' : 'runtime_error'
  return {
    status,
    stdout: String(result.stdout || '').trimEnd(),
    stderr: String(result.stderr || '').trimEnd(),
    exitCode: result.exitCode,
    signal: result.signal || null,
    executionTimeMs,
    timedOut: Boolean(result.timedOut),
    phase,
  }
}