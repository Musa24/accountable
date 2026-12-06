// Claude Code PreToolUse hook: blocks any edit to a .env file, which holds the user's secrets.
// File tools (Edit, Write, MultiEdit, NotebookEdit): blocked when the file is named .env, or links to one.
// Bash: blocked when the command names a .env file, since a hook can't tell a shell read from a write.
// .env.example and other names that only start with .env are allowed.
import { readFileSync, readlinkSync, realpathSync } from 'node:fs'
import { basename } from 'node:path'

const ENV_IN_COMMAND = /(^|[\s'"`=:/<>|;&(])\.env(?=$|[\s'"`<>|;&)])/

// Where a path leads: itself, the file a link resolves to, or for a link to a missing file, the link's target.
function resolved(filePath) {
  for (const resolve of [realpathSync, readlinkSync]) {
    try {
      return resolve(filePath)
    } catch {
      // Not there, or not a link: try the next way.
    }
  }
  return filePath
}

function isEnvFile(filePath) {
  return basename(filePath) === '.env' || basename(resolved(filePath)) === '.env'
}

function blocks(toolName, toolInput) {
  if (toolName === 'Bash') return ENV_IN_COMMAND.test(toolInput.command ?? '')
  const filePath = toolInput.file_path ?? toolInput.notebook_path
  return typeof filePath === 'string' && isEnvFile(filePath)
}

const input = JSON.parse(readFileSync(0, 'utf8'))
if (blocks(input.tool_name, input.tool_input ?? {})) {
  const reason =
    input.tool_name === 'Bash'
      ? 'This command names a .env file. .env holds secrets and this project blocks edits to it, so any shell command that names it is blocked. Ask the user to make the change themselves.'
      : '.env holds secrets and this project blocks edits to it. Ask the user to make the change themselves.'
  console.log(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }),
  )
}
