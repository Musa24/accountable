// Claude Code Stop hook: runs `npm run check:quick` when Claude finishes a turn.
// If a check fails, it blocks the stop and sends the failing checks' output back to Claude to fix.
// It blocks only once: when Claude stops again after that (stop_hook_active), it lets it stop.
// It skips the run when the files are the same as at the last passing run, since the checks take minutes.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

const MAX_LINES_PER_CHECK = 200
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()

function git(args, env = {}) {
  const result = spawnSync('git', args, { cwd: projectDir, encoding: 'utf8', env: { ...process.env, ...env } })
  return result.status === 0 ? result.stdout.trim() : null
}

// A hash of every file git doesn't ignore, as it is on disk, staged or not. Uses a copy of the index.
function treeFingerprint(gitDir) {
  const scratch = mkdtempSync(join(tmpdir(), 'check-on-stop-'))
  const index = join(scratch, 'index')
  try {
    if (existsSync(join(gitDir, 'index'))) copyFileSync(join(gitDir, 'index'), index)
    const env = { GIT_INDEX_FILE: index }
    return git(['add', '--all'], env) === null ? null : git(['write-tree'], env)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

function runChecks() {
  const result = spawnSync('npm', ['run', 'check:quick'], {
    cwd: projectDir,
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
    maxBuffer: 64 * 1024 * 1024,
  })
  const output = stripVTControlCharacters(`${result.stdout ?? ''}${result.stderr ?? ''}${result.error ?? ''}`)
  return { passed: result.status === 0, output }
}

// The output of one check, without its prefix or the lines of passing tests, cut in the middle if long.
function outputOf(name, output) {
  const prefix = `[${name}] `
  const lines = output
    .split('\n')
    .filter((line) => line.startsWith(prefix))
    .map((line) => line.slice(prefix.length))
    .filter((line) => !line.trimStart().startsWith('✓'))
  if (lines.length <= MAX_LINES_PER_CHECK) return lines.join('\n')
  const half = MAX_LINES_PER_CHECK / 2
  return [
    ...lines.slice(0, half),
    `... ${lines.length - MAX_LINES_PER_CHECK} lines left out ...`,
    ...lines.slice(-half),
  ].join('\n')
}

function feedback(output) {
  const failing = [...output.matchAll(/^\[([\w-]+)\] .* exited with code (\S+)$/gm)]
    .filter((match) => match[2] !== '0')
    .map((match) => match[1])
  const sections = failing.length
    ? failing.map((name) => `--- ${name} ---\n${outputOf(name, output)}`)
    : [output.split('\n').slice(-MAX_LINES_PER_CHECK).join('\n')]
  return [
    `\`npm run check:quick\` failed when you finished your turn. Failing: ${failing.join(', ') || 'see the output'}.`,
    "Fix what it found without weakening a rule, skipping it in a comment or lowering a threshold. This hook won't block again this turn, so run `npm run check:quick` yourself to confirm the fix.",
    ...sections,
  ].join('\n\n')
}

const input = JSON.parse(readFileSync(0, 'utf8'))
if (input.stop_hook_active) process.exit(0)

const gitDir = git(['rev-parse', '--absolute-git-dir'])
const fingerprint = gitDir && treeFingerprint(gitDir)
const passedFile = gitDir && join(gitDir, 'claude-check-quick-passed')
if (fingerprint && existsSync(passedFile) && readFileSync(passedFile, 'utf8') === fingerprint) process.exit(0)

const { passed, output } = runChecks()
if (passed) {
  if (fingerprint) writeFileSync(passedFile, fingerprint)
  process.exit(0)
}
console.log(JSON.stringify({ decision: 'block', reason: feedback(output) }))
