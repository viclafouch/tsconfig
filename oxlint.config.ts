import { defineConfig } from 'oxlint'
import { imports, node, typescript, vitest } from '@viclafouch/oxc-config'

export default defineConfig({
  extends: [typescript, vitest, imports, node]
})
