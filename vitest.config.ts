import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    expect: { requireAssertions: true },
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    // Vitest hides the console of a passing test from an agent
    silent: false,
    sequence: { shuffle: { files: true, tests: true } }
  }
})
