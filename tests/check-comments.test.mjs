import assert from 'node:assert/strict'
import test from 'node:test'
import { findAddedComments, isProseComment } from '../.claude/hooks/check-comments.mjs'

test('tells prose apart from types, directives and code', () => {
  for (const line of ['// User routes', '/** Mount after the guards. */', ' * Null when missing.', '<!-- table -->', 'save() // persists']) {
    assert.equal(isProseComment(line), true, line)
  }
  for (const line of ['// @ts-check', '/** @param {Db} db */', '/**', ' * @returns {string}', ' */', '// eslint-disable-next-line no-undef', "const url = 'https://x.test'", "app.get('/portal')"]) {
    assert.equal(isProseComment(line), false, line)
  }
})

test('reports comments in changed and new files, but not moved ones or other extensions', () => {
  const diff = [
    'diff --git a/server/a.js b/server/a.js', '--- a/server/a.js', '+++ b/server/a.js', '@@ -1 +1,2 @@',
    '-// Moved', '+// Added', '+const x = 1',
    'diff --git a/README.md b/README.md', '--- a/README.md', '+++ b/README.md', '@@ -1 +1 @@', '+* List',
  ].join('\n')
  const newFiles = [{ file: 'server/b.js', content: '// Moved\n// New\n' }]
  assert.deepEqual(findAddedComments(diff, newFiles), [
    { file: 'server/b.js', text: '// New' },
    { file: 'server/a.js', text: '// Added' },
  ])
})
