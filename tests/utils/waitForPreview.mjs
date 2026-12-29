// Waits for the Netlify deploy preview of one commit and prints its URL.
//
// Netlify reports a preview as a commit status, not as a GitHub deployment,
// so the `deployment_status` event never fires for it. This script polls the
// commit's statuses instead, until the preview context is success or failure.
//
// Env: GITHUB_TOKEN, GITHUB_REPOSITORY (owner/name), COMMIT_SHA.
// Writes `url=<preview URL>` to GITHUB_OUTPUT when it is set.
import { appendFileSync } from 'node:fs'

const STATUS_CONTEXT = 'netlify/interledger-org-v5/deploy-preview'
const PREVIEW_HOST_SUFFIX = '--interledger-org-v5.netlify.app'
// A preview build takes about 7 minutes. Allow for a queue before it starts.
const TIMEOUT_MS = 25 * 60 * 1000
const POLL_INTERVAL_MS = 20 * 1000

const { GITHUB_TOKEN, GITHUB_REPOSITORY, COMMIT_SHA, GITHUB_OUTPUT } =
  process.env

function fail(message) {
  console.error(`::error::${message}`)
  process.exit(1)
}

/** The newest status for the preview context, or undefined before one exists. */
async function latestPreviewStatus() {
  const url = `https://api.github.com/repos/${GITHUB_REPOSITORY}/commits/${COMMIT_SHA}/statuses?per_page=100`
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json'
    }
  })
  if (!response.ok) fail(`GitHub statuses API returned ${response.status}`)
  // The API lists the newest status first.
  const statuses = await response.json()
  return statuses.find((status) => status.context === STATUS_CONTEXT)
}

async function main() {
  if (!GITHUB_TOKEN || !GITHUB_REPOSITORY || !COMMIT_SHA) {
    fail('Set GITHUB_TOKEN, GITHUB_REPOSITORY and COMMIT_SHA')
  }
  const deadline = Date.now() + TIMEOUT_MS
  while (Date.now() < deadline) {
    const status = await latestPreviewStatus()
    if (status?.state === 'success') {
      const previewUrl = status.target_url ?? ''
      if (!new URL(previewUrl).hostname.endsWith(PREVIEW_HOST_SUFFIX)) {
        fail(`The preview status links to ${previewUrl}, not a deploy preview`)
      }
      console.log(`Deploy preview ready: ${previewUrl}`)
      if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `url=${previewUrl}\n`)
      return
    }
    if (status?.state === 'failure' || status?.state === 'error') {
      fail(`The deploy preview failed: ${status.description ?? status.state}`)
    }
    console.log(
      `Waiting for the deploy preview (${status?.state ?? 'no status yet'})`
    )
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }
  fail('The deploy preview was not ready in 25 minutes')
}

await main()
