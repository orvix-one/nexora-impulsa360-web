import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const SOURCE_FILE = /\.(js|mjs|ts|vue|css)$/
const LEADING_PROSE = /^(\/\/|\/\*+|\*(?!\/)|<!--)\s*(?!@|eslint-|prettier-|\/ <reference)[^\s*/]/
const TRAILING_PROSE = /[;,{}()[\]]\s+\/\/\s+[^'"`]+$/

export function isProseComment(line) {
  const text = line.trim()
  return LEADING_PROSE.test(text) || TRAILING_PROSE.test(text)
}

export function findAddedComments(diff, newFiles = []) {
  const added = newFiles.flatMap(({ file, content }) =>
    content.split('\n').map((line) => ({ file, text: line.trim() })))
  const removed = new Set()
  let file = null
  let inHunk = false
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) inHunk = false
    else if (line.startsWith('@@')) inHunk = true
    else if (!inHunk && line.startsWith('+++ ')) file = line.slice(4).replace(/^b\//, '')
    else if (inHunk && line.startsWith('-')) removed.add(line.slice(1).trim())
    else if (inHunk && line.startsWith('+')) added.push({ file, text: line.slice(1).trim() })
  }
  return added.filter(({ file: path, text }) =>
    SOURCE_FILE.test(path) && isProseComment(text) && !removed.has(text))
}

function run() {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const newFiles = git('ls-files', '-o', '--exclude-standard', '-z').split('\0')
    .filter((file) => SOURCE_FILE.test(file))
    .map((file) => ({ file, content: readFileSync(join(root, file), 'utf8') }))
  const found = findAddedComments(git('diff', 'HEAD', '--no-ext-diff', '--no-color', '--src-prefix=a/', '--dst-prefix=b/'), newFiles)

  const reportedPath = join(git('rev-parse', '--absolute-git-dir').trim(), 'reported-comments.json')
  const reported = new Set(existsSync(reportedPath) ? JSON.parse(readFileSync(reportedPath, 'utf8')) : [])
  const toKey = ({ file, text }) => `${file}: ${text}`
  const pending = found.map(toKey).filter((key) => !reported.has(key))
  writeFileSync(reportedPath, JSON.stringify(found.map(toKey)))
  if (!pending.length) return

  console.log(JSON.stringify({
    decision: 'block',
    reason: `Prose comments added in this diff:\n${pending.map((key) => `- ${key}`).join('\n')}\n\nApply the comment rule in AGENTS.md: delete each one unless it states a constraint that someone could break by simplifying the code. Leave comments the user wrote. Tell the user which ones you kept and why.`,
  }))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) run()
