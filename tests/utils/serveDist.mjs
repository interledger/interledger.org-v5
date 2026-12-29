// Serves the built site in `dist/` through `netlify dev`, so E2E tests see
// Netlify redirects and real 404 status codes.
// Playwright starts this script as its `webServer`.
//
// A small proxy sits in front of `netlify dev`. It sends each image CDN
// request (`/.netlify/images?url=...`) to its source file and passes every
// other request through unchanged. `netlify dev` encodes each image CDN
// request again with sharp and keeps no cache. A page asks for up to 34 of
// them, so on a CI runner the encodes queue for 10 to 30 seconds and pages
// time out. Production uses Netlify's real image CDN, which only a deploy
// preview can show.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import http from 'node:http'

const DIST_DIR = 'dist'
const IMAGE_CDN_PATH = '/.netlify/images'
const port = Number(process.env.E2E_PORT ?? '1104')
const netlifyPort = port + 1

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

const netlifyDev = spawn(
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
    String(netlifyPort),
    '--no-open'
  ],
  { stdio: 'inherit' }
)

/** The site-relative source path of an image CDN request, or null. */
function imageSourcePath(requestUrl) {
  const url = new URL(requestUrl, 'http://localhost')
  if (url.pathname !== IMAGE_CDN_PATH) return null
  const source = url.searchParams.get('url')
  // Only site paths. A protocol-relative `//host` would leave the site.
  return source?.startsWith('/') && !source.startsWith('//') ? source : null
}

function forwardToNetlifyDev(request, response) {
  const upstream = http.request(
    {
      host: 'localhost',
      port: netlifyPort,
      method: request.method,
      path: request.url,
      headers: request.headers
    },
    (upstreamResponse) => {
      response.writeHead(
        upstreamResponse.statusCode ?? 502,
        upstreamResponse.rawHeaders
      )
      upstreamResponse.pipe(response)
    }
  )
  // Until netlify dev listens, Playwright sees 502 and keeps waiting.
  upstream.on('error', () => {
    if (!response.headersSent) response.writeHead(502)
    response.end()
  })
  request.pipe(upstream)
}

const proxy = http.createServer((request, response) => {
  const source = imageSourcePath(request.url ?? '/')
  if (!source) return forwardToNetlifyDev(request, response)
  // netlify dev serves the file itself, so a missing source is still a 404.
  response.writeHead(302, { location: source })
  response.end()
})
proxy.listen(port)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => netlifyDev.kill(signal))
}
netlifyDev.on('exit', (code) => {
  proxy.close()
  process.exit(code ?? 0)
})
