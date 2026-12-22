// Serves the built site in `dist/` through `netlify dev`, so E2E tests see
// Netlify redirects, real 404 status codes and the local image CDN.
// Playwright starts this script as its `webServer`.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const DIST_DIR = 'dist'
const port = process.env.E2E_PORT ?? '1104'

if (!existsSync(`${DIST_DIR}/index.html`)) {
  console.error(
    `No build in ${DIST_DIR}/. Run "pnpm run test:e2e:build" first.`
  )
  process.exit(1)
}

// `netlify dev` runs `[dev] command` from netlify.toml when no command is
// given. That command rebuilds the site and overwrites dist/. This command
// does nothing and stays alive, because netlify dev stops when it exits.
const KEEP_ALIVE_COMMAND = 'node -e "setInterval(() => {}, 1 << 30)"'

const server = spawn(
  'pnpm',
  [
    'exec',
    'netlify',
    'dev',
    '--dir',
    DIST_DIR,
    '--command',
    KEEP_ALIVE_COMMAND,
    '--offline',
    '--port',
    port,
    '--no-open'
  ],
  { stdio: 'inherit' }
)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.kill(signal))
}
server.on('exit', (code) => process.exit(code ?? 0))
