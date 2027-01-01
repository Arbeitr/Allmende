// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const SCRIPT = path.resolve('scripts/release.sh')
const GIT_ENV = {
  PATH: process.env.PATH,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_SYSTEM: '/dev/null',
  GIT_AUTHOR_NAME: 'test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
} as unknown as NodeJS.ProcessEnv

let repo: string

const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: repo, env: GIT_ENV, encoding: 'utf8' })

function commit(files: Record<string, string>) {
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(repo, file)), { recursive: true })
    writeFileSync(path.join(repo, file), content)
  }
  git('add', '-A')
  git('commit', '-q', '-m', 'change')
}

const packageJson = (betterAuth: string) =>
  JSON.stringify({ dependencies: { 'better-auth': betterAuth } }, null, 2)

/** Runs the script for January 2027; returns null when it decides not to release. */
function release(): Record<string, string> | null {
  const output = execFileSync('bash', [SCRIPT], {
    cwd: repo,
    env: { ...GIT_ENV, RELEASE_MONTH: '2027.1' },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  if (!output) return null
  return Object.fromEntries(
    output
      .trim()
      .split('\n')
      .map((line) => line.split('=')),
  )
}

beforeEach(() => {
  repo = mkdtempSync(path.join(tmpdir(), 'release-'))
  git('init', '-q', '-b', 'main')
  commit({ 'package.json': packageJson('1.0.0'), 'src/app.ts': 'a' })
})

afterEach(() => rmSync(repo, { recursive: true, force: true }))

describe('release.sh', () => {
  it('numbers the first release and ignores other tags', () => {
    git('tag', 'wordpress-plugin')
    git('tag', 'v2.2.0')
    expect(release()).toEqual({
      version: 'v2027.1.0',
      previous: '',
      notes: 'First numbered release.',
    })
  })

  it('counts up within a month, numerically', () => {
    git('tag', 'v2027.1.9')
    commit({ 'src/app.ts': 'b' })
    git('tag', 'v2027.1.10')
    commit({ 'src/app.ts': 'c' })
    expect(release()).toEqual({ version: 'v2027.1.11', previous: 'v2027.1.10', notes: '' })
  })

  it('restarts at 0 in a new month', () => {
    git('tag', 'v2026.12.4')
    commit({ 'src/app.ts': 'b' })
    expect(release()).toMatchObject({ version: 'v2027.1.0', previous: 'v2026.12.4' })
  })

  it('skips when only documentation changed since the last release', () => {
    git('tag', 'v2027.1.0')
    commit({ 'docs/a.png': 'x', '.github/ISSUE_TEMPLATE/bug.yml': 'x' })
    commit({ 'README.md': 'x', 'wordpress/plugin/NOTES.md': 'x' })
    expect(release()).toBeNull()
  })

  it('releases code that an earlier, unreleased push changed', () => {
    git('tag', 'v2027.1.0')
    commit({ 'src/app.ts': 'b' })
    commit({ 'README.md': 'x' })
    expect(release()).toMatchObject({ version: 'v2027.1.1' })
  })

  it('treats code moved into docs/ as a code change', () => {
    git('tag', 'v2027.1.0')
    mkdirSync(path.join(repo, 'docs'))
    git('mv', 'src/app.ts', 'docs/app.ts')
    git('commit', '-q', '-m', 'move')
    expect(release()).toMatchObject({ version: 'v2027.1.1' })
  })

  it('skips a commit that is tagged or older than the last release', () => {
    git('tag', 'v2027.1.0')
    expect(release()).toBeNull()

    commit({ 'src/app.ts': 'b' })
    git('tag', 'v2027.1.1')
    git('checkout', '-q', 'HEAD~1')
    expect(release()).toBeNull()
  })

  it.each([
    ['a migration', { 'src/migrations/1.ts': 'x' }],
    ['a better-auth update', { 'package.json': packageJson('1.1.0') }],
  ])('marks releases with %s', (_, files) => {
    git('tag', 'v2027.1.0')
    commit(files)
    expect(release()).toMatchObject({ notes: '⚠ Contains database migrations' })
  })
})
