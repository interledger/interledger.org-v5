/**
 * Reads the Netlify rules that the preview suite checks, from the files that
 * define them: `public/_redirects` and the `[[headers]]` blocks of
 * `netlify.toml`. Only the syntax those two files use is supported.
 */
import { readFileSync } from 'node:fs'

const REDIRECTS_FILE = 'public/_redirects'
const NETLIFY_TOML = 'netlify.toml'
/** Value put in place of each `:param` and `*` in a sample path. */
const SAMPLE_SEGMENT = 'e2e-sample'

/** One line of `public/_redirects`. */
export interface RedirectRule {
  from: string
  to: string
  status: number
}

export function readRedirectRules(): RedirectRule[] {
  return readFileSync(REDIRECTS_FILE, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const [from, to, status] = line.split(/\s+/)
      // `404!` forces the rule even when a file exists at the path.
      return { from, to, status: Number.parseInt(status, 10) }
    })
}

/** A regex for a rule's `from` pattern: `:param` is one segment, `*` the rest. */
function patternRegex(from: string): RegExp {
  const source = from
    .split('/')
    .map((segment) => {
      if (segment === '*') return '(?<splat>.*)'
      if (segment.startsWith(':')) return `(?<${segment.slice(1)}>[^/]+)`
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    })
    .join('/')
  return new RegExp(`^${source}$`)
}

/** A path that the rule matches, with every placeholder filled in. */
export function samplePath(rule: RedirectRule): string {
  return rule.from
    .split('/')
    .map((segment) =>
      segment === '*' || segment.startsWith(':') ? SAMPLE_SEGMENT : segment
    )
    .join('/')
}

/** Where Netlify sends `path`, using the first rule that matches it. */
export function expectedRedirect(
  rules: RedirectRule[],
  path: string
): { status: number; target: string } | null {
  for (const rule of rules) {
    const match = patternRegex(rule.from).exec(path)
    if (!match) continue
    const values = match.groups ?? {}
    const target = rule.to.replace(
      /:([a-z]+)/g,
      (placeholder, name: string) => values[name] ?? placeholder
    )
    return { status: rule.status, target }
  }
  return null
}

/** One `[[headers]]` block of `netlify.toml`. */
export interface HeaderRule {
  for: string
  values: Record<string, string>
}

/** The `[[headers]]` blocks, in file order. Comments are ignored. */
export function readHeaderRules(): HeaderRule[] {
  const rules: HeaderRule[] = []
  let current: HeaderRule | null = null
  let inValues = false
  for (const raw of readFileSync(NETLIFY_TOML, 'utf8').split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    if (line.startsWith('[')) {
      inValues = line === '[headers.values]' && current !== null
      if (line === '[[headers]]') {
        current = { for: '', values: {} }
        rules.push(current)
      } else if (!inValues) {
        current = null
      }
      continue
    }
    const pair = /^([\w-]+)\s*=\s*"(.*)"$/.exec(line)
    if (!pair || !current) continue
    if (inValues) current.values[pair[1]] = pair[2]
    else if (pair[1] === 'for') current.for = pair[2]
  }
  return rules
}

/** Whether a `for` pattern covers `path`. Only a trailing `*` is supported. */
export function headerRuleMatches(rule: HeaderRule, path: string): boolean {
  return rule.for.endsWith('*')
    ? path.startsWith(rule.for.slice(0, -1))
    : path === rule.for
}

/**
 * The value Netlify sends for `header` on `path`: the most specific matching
 * rule wins. On a preview, `/_astro/*` beats `/*` for Cache-Control.
 */
export function expectedHeader(
  rules: HeaderRule[],
  path: string,
  header: string
): string | undefined {
  return rules
    .filter((rule) => header in rule.values && headerRuleMatches(rule, path))
    .sort((a, b) => b.for.length - a.for.length)[0]?.values[header]
}
