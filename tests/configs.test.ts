import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const CONFIGS = ['base', 'vite', 'next', 'node'] as const

const VALID_CODE = "export const names: readonly string[] = ['Victor']\n"

let projectDir: string

type CheckParams = {
  config: string
  files: Record<string, string>
}

async function check({ config, files }: CheckParams): Promise<string> {
  const tsconfig = {
    extends: `../../${config}.json`,
    include: ['src'],
    compilerOptions: { incremental: false }
  }
  await mkdir(join(projectDir, 'src'))
  await writeFile(join(projectDir, 'tsconfig.json'), JSON.stringify(tsconfig))
  await Promise.all(
    Object.entries(files).map(async ([name, code]) => {
      await writeFile(join(projectDir, 'src', name), code)
    })
  )

  return spawnSync('tsrs', ['-p', projectDir, '--pretty', 'false'], {
    encoding: 'utf8'
  }).stdout
}

describe('configs', () => {
  beforeEach(async () => {
    projectDir = await mkdtemp(join(ROOT, 'tests', '.project-'))
  })

  afterEach(async () => {
    await rm(projectDir, { recursive: true })
  })

  describe.each(CONFIGS)('%s.json', (config) => {
    it('passes valid code', async () => {
      expect(await check({ config, files: { 'names.ts': VALID_CODE } })).toBe(
        ''
      )
    })

    it.each([
      {
        title: 'an array element that may be missing',
        code: 'export const read = (names: string[]): string => names[0]\n',
        error: 'TS2322'
      },
      {
        title: 'syntax that Node.js cannot erase',
        code: 'export enum Theme { Light }\n',
        error: 'TS1294'
      },
      {
        title: 'an override that does not say so',
        code: 'class Shape { area() { return 0 } }\nexport class Square extends Shape { area() { return 1 } }\n',
        error: 'TS4114'
      },
      {
        title: 'a path that forgets to return',
        code: 'export const read = (isOpen: boolean) => { if (isOpen) { return 1 } }\n',
        error: 'TS7030'
      },
      {
        title: 'code after a return',
        code: 'export const read = () => { return 1; read() }\n',
        error: 'TS7027'
      },
      {
        title: 'an untyped parameter',
        code: 'export const read = (name) => name\n',
        error: 'TS7006'
      }
    ])('rejects $title', async ({ code, error }) => {
      expect(await check({ config, files: { 'names.ts': code } })).toContain(
        error
      )
    })

    it('rejects a type imported as a value', async () => {
      expect(
        await check({
          config,
          files: {
            'name.ts': 'export type Name = string\n',
            'names.ts':
              "import { Name } from './name.ts'\n\nexport const name: Name = 'Victor'\n"
          }
        })
      ).toContain('TS1484')
    })
  })

  describe('the platform of each config', () => {
    it.each([
      { config: 'vite', code: 'document.title' },
      { config: 'next', code: 'document.title' },
      { config: 'node', code: 'process.version' },
      { config: 'node', code: 'Temporal.Now.instant()' },
      { config: 'node', code: 'new Map([[1, 2]]).getOrInsert(1, 3)' }
    ])('$config.json knows $code', async ({ config, code }) => {
      const files = { 'names.ts': `export const value = ${code}\n` }

      expect(await check({ config, files })).toBe('')
    })

    it.each([
      { config: 'node', code: 'document.title', reason: 'no DOM' },
      {
        config: 'node',
        code: 'Math.sumPrecise([1])',
        reason: 'not in Node 26'
      },
      {
        config: 'vite',
        code: 'new Set([1]).union(new Set([2]))',
        reason: 'over the browser floor'
      }
    ])('$config.json rejects $code: $reason', async ({ config, code }) => {
      const files = { 'names.ts': `export const value = ${code}\n` }

      expect(await check({ config, files })).toContain('error TS')
    })
  })
})
