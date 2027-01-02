// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const STUBS = {
  docker: `echo "$*" >> "$DOCKER_LOG"
case "$*" in
  *pg_dump*) echo '-- dump' ;;
  *'ps --status running -q postgres'*) echo postgres ;;
  'logs bp-preflight') echo 'Ready in 1s' ;;
  inspect*) echo true ;;
esac`,
  curl: 'exit 0',
  chown: 'exit 0',
  sleep: 'exit 0',
}

let dir: string
let env: NodeJS.ProcessEnv

function write(file: string, content: string, mode?: number) {
  const target = path.join(dir, file)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, content, { mode })
}

const git = (repo: string, ...args: string[]) =>
  execFileSync('git', args, { cwd: path.join(dir, repo), env, stdio: 'pipe' })

/** The real script, with the server's absolute paths moved into the temp directory. */
const setupScript = () =>
  readFileSync('deploy/setup.sh', 'utf8').replaceAll(/\/(srv|root)\//g, `${dir}/$1/`)

function push(script: string) {
  write('origin/deploy/setup.sh', script)
  git('origin', 'add', '-A')
  git('origin', 'commit', '-q', '-m', 'change')
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'setup-'))
  env = {
    PATH: `${dir}/bin:${process.env.PATH}`,
    HOME: dir,
    DOCKER_LOG: `${dir}/docker.log`,
    GIT_CONFIG_GLOBAL: `${dir}/gitconfig`,
    GIT_CONFIG_SYSTEM: '/dev/null',
    GIT_AUTHOR_NAME: 'test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  } as unknown as NodeJS.ProcessEnv

  for (const [name, body] of Object.entries(STUBS)) {
    write(`bin/${name}`, `#!/usr/bin/env bash\n${body}\n`, 0o755)
  }
  write('gitconfig', `[url "${dir}/origin"]\n  insteadOf = git@github.com:owner/repo.git\n`)
  write('root/.ssh/brand-platform_deploy', 'key')
  write('root/.ssh/brand-platform_known_hosts', 'host')

  mkdirSync(path.join(dir, 'origin'))
  git('origin', 'init', '-q', '-b', 'testing')
  push(setupScript())
  mkdirSync(path.join(dir, 'srv'))
  git('srv', 'clone', '-q', `${dir}/origin`, 'brand-platform')

  write(
    'srv/brand-platform/.env',
    [
      'DOMAIN',
      'POSTGRES_PASSWORD',
      'PAYLOAD_SECRET',
      'BETTER_AUTH_SECRET',
      'BETTER_AUTH_URL',
      'DATABASE_URI',
    ]
      .map((name) => `${name}=x\n`)
      .join('') + 'GITHUB_REPO_URL=https://github.com/owner/repo\nGIT_BRANCH=testing\n',
  )
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('setup.sh --update of a branch build', () => {
  it('continues with the setup.sh it has just checked out', () => {
    push(setupScript().replace('Rebuilding app image...', 'Rebuilding with the new script...'))

    const output = execFileSync('bash', [`${dir}/srv/brand-platform/deploy/setup.sh`, '--update'], {
      env,
      encoding: 'utf8',
      stdio: 'pipe',
    })

    expect(output).toContain('Rebuilding with the new script...')
    const docker = readFileSync(`${dir}/docker.log`, 'utf8').split('\n')
    expect(docker.filter((call) => call.includes('pg_dump'))).toHaveLength(1)
    expect(docker.filter((call) => call === 'compose build')).toHaveLength(1)
  })
})
