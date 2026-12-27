# @viclafouch/tsconfig

The strict TypeScript configs of my projects, for `tsrs`, the Rust port of TypeScript.

## Setup

1. Install the packages:

   ```bash
   pnpm add -D @viclafouch/tsconfig tsrs
   ```

2. Pick the config of your stack in `tsconfig.json`:

   | Stack                                         | Config                           |
   | --------------------------------------------- | -------------------------------- |
   | A React app or library, with Vite             | `@viclafouch/tsconfig/vite.json` |
   | Next.js                                       | `@viclafouch/tsconfig/next.json` |
   | TypeScript that Node.js runs, with no bundler | `@viclafouch/tsconfig/node.json` |
   | Another bundler                               | `@viclafouch/tsconfig/base.json` |

   ```json
   {
     "extends": "@viclafouch/tsconfig/vite.json",
     "compilerOptions": {
       "paths": { "~/*": ["./src/*"] }
     },
     "include": ["src", "*.config.ts"]
   }
   ```

   Expo keeps its own config first: `"extends": ["expo/tsconfig.base", "@viclafouch/tsconfig/base.json"]`.

3. Add the script to `package.json`:

   ```json
   { "scripts": { "typecheck": "tsrs" } }
   ```

A project keeps in its own `tsconfig.json` what its product forces: `paths`, `types`, `include`, and a `lib` that matches its browser floor. `vite.json` and `next.json` start at ES2023, the floor of Safari 16.4.

That floor holds the built-ins of JavaScript only. `dom` still accepts a recent browser API that Safari 16.4 lacks.

A server that needs more names it. Node.js 26 has `Temporal`, and the browsers of the floor do not. The whole program then sees it, the client code too:

```json
{ "compilerOptions": { "lib": ["es2023", "dom", "esnext.temporal"] } }
```

`exactOptionalPropertyTypes` stays off: the types of TanStack Router [do not support it yet](https://github.com/TanStack/router/issues/5265).

The versions it needs are the `engines` and the `peerDependencies` of [`package.json`](package.json). `typescript` works too, from the same version as `tsrs`.
