import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import nodeConfig from '../node.json' with { type: 'json' }

const ROOT = resolve(import.meta.dirname, '..')
const CONFIGS = ['base', 'vite', 'next', 'node'] as const

const VALID_CODE = "export const names: readonly string[] = ['Victor']\n"

const LIBS_NODE_CANNOT_RUN = {
  'es2026.math': () => {
    return 'sumPrecise' in Math
  },
  'esnext.decorators': () => {
    return 'metadata' in Symbol
  },
  'esnext.iterator': () => {
    return 'zip' in Iterator
  },
  'esnext.modulesource': () => {
    return 'AbstractModuleSource' in globalThis
  },
  'esnext.promise': () => {
    return 'allKeyed' in Promise
  }
}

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

const listRecentLibs = () => {
  const { stdout } = spawnSync(
    'tsrs',
    [
      '--ignoreConfig',
      '--lib',
      'esnext',
      '--listFilesOnly',
      'tests/configs.test.ts'
    ],
    { cwd: ROOT, encoding: 'utf8' }
  )

  return Array.from(
    stdout.matchAll(/lib\.((?:es2026|esnext)\.\w+)\.d\.ts$/gmu),
    ([, lib]) => {
      return lib
    }
  )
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
      { config: 'node', code: 'new Map([[1, 2]]).getOrInsert(1, 3)' },
      { config: 'node', code: "new Intl.Locale('fr').getWeekInfo()" },
      { config: 'node', code: 'Atomics.pause()' }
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

describe('the lib of node.json', () => {
  it.each(Object.entries(LIBS_NODE_CANNOT_RUN))(
    'leaves %s out: add it to node.json once Node.js runs it',
    (_lib, matchIsInNode) => {
      expect(matchIsInNode()).toBe(false)
    }
  )

  it('takes a decision on every recent lib of tsrs', () => {
    const decided = [
      ...nodeConfig.compilerOptions.lib.filter((lib) => {
        return lib !== 'es2025'
      }),
      ...Object.keys(LIBS_NODE_CANNOT_RUN)
    ]

    expect(new Set(decided)).toStrictEqual(new Set(listRecentLibs()))
  })
})
