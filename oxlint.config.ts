import { defineConfig } from 'oxlint'
import {
  createNodeFilesOverride,
  imports,
  typescript,
  vitest
} from '@viclafouch/oxc-config'

export default defineConfig({
  extends: [typescript, vitest, imports],
  overrides: [createNodeFilesOverride(['**/*.ts'])]
})
