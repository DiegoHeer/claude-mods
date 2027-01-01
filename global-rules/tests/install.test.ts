import { describe, expect, test } from 'bun:test'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const PLUGIN = resolve(import.meta.dir, '..')
const OURS = readFileSync(join(PLUGIN, 'files/global.md'), 'utf8')
const OLD = 'my old rules\n'

const target = (home: string) => join(home, '.claude/CLAUDE.md')
const backup = (home: string) => `${target(home)}.global-rules-backup`

function makeHome(prefix = 'global-rules-'): string {
  return mkdtempSync(join(tmpdir(), prefix))
}

function homeWith(content: string): string {
  const home = makeHome()
  mkdirSync(join(home, '.claude'))
  writeFileSync(target(home), content)
  return home
}

function run(home: string, ...args: string[]) {
  return runWith({}, home, ...args)
}

function runWith(env: Record<string, string>, home: string, ...args: string[]) {
  const result = Bun.spawnSync(['bash', join(PLUGIN, 'scripts/install.sh'), ...args], {
    env: { HOME: home, PATH: process.env.PATH, ...env },
  })
  return { code: result.exitCode, stdout: result.stdout.toString(), stderr: result.stderr.toString() }
}

describe('install', () => {
  test('installs on a machine with no ~/.claude', () => {
    const home = makeHome()
    expect(run(home).code).toBe(0)
    expect(readFileSync(target(home), 'utf8')).toBe(OURS)
    expect(existsSync(backup(home))).toBe(false)
  })

  test('does nothing when the file is the same', () => {
    const home = homeWith(OURS)
    const { code, stdout } = run(home)
    expect(code).toBe(0)
    expect(stdout).toContain('already up to date')
    expect(existsSync(backup(home))).toBe(false)
  })

  test('shows the diff and changes nothing when the file differs', () => {
    const home = homeWith(OLD)
    const { code, stdout } = run(home)
    expect(code).toBe(10)
    expect(stdout).toContain('-my old rules')
    expect(stdout).toContain('+# Global Instructions')
    expect(readFileSync(target(home), 'utf8')).toBe(OLD)
    expect(existsSync(backup(home))).toBe(false)
  })

  test('--replace backs up the old file, then installs', () => {
    const home = homeWith(OLD)
    const { code, stdout } = run(home, '--replace')
    expect(code).toBe(0)
    expect(readFileSync(target(home), 'utf8')).toBe(OURS)
    expect(readFileSync(backup(home), 'utf8')).toBe(OLD)
    expect(stdout).toContain('CLAUDE.md.global-rules-backup')
  })

  test('a second --replace backs up the file it just replaced', () => {
    const home = homeWith('first\n')
    run(home, '--replace')
    writeFileSync(target(home), 'second\n')
    expect(run(home, '--replace').code).toBe(0)
    expect(readFileSync(backup(home), 'utf8')).toBe('second\n')
  })

  test('keeps the current file when the backup fails', () => {
    const home = homeWith(OLD)
    mkdirSync(backup(home))
    const { code, stderr } = run(home, '--replace')
    expect(code).toBe(1)
    expect(stderr).toContain('CLAUDE.md.global-rules-backup')
    expect(readFileSync(target(home), 'utf8')).toBe(OLD)
  })

  test('writes through a symlink', () => {
    const home = makeHome()
    const linked = join(home, 'dotfiles/CLAUDE.md')
    mkdirSync(join(home, 'dotfiles'))
    mkdirSync(join(home, '.claude'))
    writeFileSync(linked, OLD)
    symlinkSync(linked, target(home))
    expect(run(home, '--replace').code).toBe(0)
    expect(lstatSync(target(home)).isSymbolicLink()).toBe(true)
    expect(readFileSync(linked, 'utf8')).toBe(OURS)
    expect(lstatSync(backup(home)).isFile()).toBe(true)
    expect(readFileSync(backup(home), 'utf8')).toBe(OLD)
  })

  test('works when the home path has a space', () => {
    const home = makeHome('claude md-')
    expect(run(home).code).toBe(0)
    expect(readFileSync(target(home), 'utf8')).toBe(OURS)
  })

  test('rejects an unknown option', () => {
    const home = makeHome()
    const { code, stderr } = run(home, '--nope')
    expect(code).toBe(1)
    expect(stderr).toContain('Unknown option: --nope')
    expect(existsSync(target(home))).toBe(false)
  })

  test('keeps the current file whole when writing the new one fails', () => {
    const home = homeWith(OLD)
    const stubs = makeHome('global-rules-stubs-')
    // Fails halfway through the copy of the bundled file, like a full disk.
    const stub = '#!/bin/bash\nfor last; do :; done\n[[ "$*" == *global.md* ]] && { echo partial >"$last"; exit 1; }\nPATH=/usr/bin:/bin exec cp "$@"\n'
    writeFileSync(join(stubs, 'cp'), stub, { mode: 0o755 })
    expect(runWith({ PATH: `${stubs}:${process.env.PATH}` }, home, '--replace').code).toBe(1)
    expect(readFileSync(target(home), 'utf8')).toBe(OLD)
    expect(readdirSync(join(home, '.claude')).sort()).toEqual(['CLAUDE.md', 'CLAUDE.md.global-rules-backup'])
  })

  test('does not write the backup through a symlink', () => {
    const home = homeWith(OLD)
    const other = join(home, 'other.md')
    writeFileSync(other, 'unrelated\n')
    symlinkSync(other, backup(home))
    expect(run(home, '--replace').code).toBe(0)
    expect(readFileSync(other, 'utf8')).toBe('unrelated\n')
    expect(lstatSync(backup(home)).isFile()).toBe(true)
    expect(readFileSync(backup(home), 'utf8')).toBe(OLD)
  })

  test('fails instead of asking when the diff cannot be made', () => {
    const home = homeWith(OLD)
    const stubs = makeHome('global-rules-stubs-')
    writeFileSync(join(stubs, 'diff'), '#!/bin/bash\nexit 2\n', { mode: 0o755 })
    const { code, stderr } = runWith({ PATH: `${stubs}:${process.env.PATH}` }, home)
    expect(code).toBe(1)
    expect(stderr).toContain('Could not compare')
  })

  test('explains a dangling symlink', () => {
    const home = makeHome()
    mkdirSync(join(home, '.claude'))
    symlinkSync(join(home, 'gone.md'), target(home))
    const { code, stderr } = run(home)
    expect(code).toBe(1)
    expect(stderr).toContain('is not a regular file')
  })

  test('explains a folder in place of the file', () => {
    const home = makeHome()
    mkdirSync(target(home), { recursive: true })
    const { code, stderr } = run(home)
    expect(code).toBe(1)
    expect(stderr).toContain('is not a regular file')
  })

  test('installs into CLAUDE_CONFIG_DIR when it is set', () => {
    const home = makeHome()
    const config = join(home, 'custom')
    const { code, stdout } = runWith({ CLAUDE_CONFIG_DIR: config }, home)
    expect(code).toBe(0)
    expect(stdout).toContain(join(config, 'CLAUDE.md'))
    expect(readFileSync(join(config, 'CLAUDE.md'), 'utf8')).toBe(OURS)
    expect(existsSync(target(home))).toBe(false)
  })
})
