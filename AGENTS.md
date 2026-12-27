# AGENTS.md

The strict TypeScript core of my projects. A setting that two projects share lives here, and a project keeps only what its stack or its product forces.

- Write an option only when its value differs from the default of the installed `tsrs`. `strict` is the exception: esbuild reads the file and does not know the default of TypeScript 7.
- Each option that makes a check stricter gets a case in `tests/configs.test.ts`, which fails without it.
- `node.json` lists the libs that the Node.js version of `engines` really has. Try each new one with `node -p` before you add it.
- The title of a pull request picks the next version: `fix:`, `feat:` or `feat!:`. The merge of the release pull request sends that version to npm, where it waits until I run `pnpm stage approve`. GitHub holds the checks of that pull request until I approve them. Read its number before the merge: a `BREAKING CHANGE:` line in a description makes it a major.
