import { describe, expect, test } from 'bun:test'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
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
  const result = Bun.spawnSync(['bash', join(PLUGIN, 'scripts/install.sh'), ...args], {
    env: { HOME: home, PATH: process.env.PATH },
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
})
