import {
  type ChainStep,
  createChainRun,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import {
  createThreadTree,
  type ThreadTree,
} from "@/registry/bases/__base__/lib/thread-model"

// The person's sessions: one opens and plays the scripted turn, the others
// are finished conversations saved as Thread trees. Load and store yours
// through your API instead.

export const AGENT_USER = {
  name: "Ada Lovelace",
  email: "ada@acme.com",
  avatarUrl:
    "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=160&h=160&fit=crop&auto=format&q=80",
}

export type AgentSession = {
  id: string
  title: string
  repository: string
  branch: string
  /** The goal set with /goal, and how long before opening it was set. */
  goal?: { objective: string; reason: string; startedAgo: number }
  tree?: ThreadTree
  /** What the person asked, played when the session opens, and the follow-up they queued. */
  opening?: { prompt: string; followUp: string }
}

/** Where a new session works, until its first message names it. */
export const NEW_SESSION = {
  title: "New session",
  repository: "acme/web",
  branch: "main",
}

/** A fixed now, so the sample's times read the same on every visit. */
const SAMPLE_NOW = Date.UTC(2026, 11, 18, 14, 0, 0)
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

/** A step without its timing, per kind of step. */
type Unsettled<Step> = Step extends ChainStep
  ? Omit<Step, "status" | "startedAt" | "endedAt">
  : never

function done(step: Unsettled<ChainStep>, startedAt: number, ms: number) {
  return {
    ...step,
    status: "success",
    startedAt,
    endedAt: startedAt + ms,
  } as ChainStep
}

function savedExchange(
  id: string,
  question: string,
  at: number,
  steps: (start: number) => ChainStep[],
  answer: string,
  seconds: number
) {
  const work = steps(at)
  return createThreadTree([
    { id: `${id}-user`, role: "user", text: question, status: "sent" },
    {
      id: `${id}-reply`,
      role: "assistant",
      run: createChainRun({
        status: "success",
        startedAt: at,
        endedAt: at + seconds * 1000,
        steps: [
          ...work,
          done(
            { id: "answer", type: "message", text: answer },
            at + (seconds - 4) * 1000,
            4000
          ),
        ],
        usage: {
          inputTokens: 61_000,
          cachedInputTokens: 40_000,
          outputTokens: 4_400,
          reasoningTokens: 1_200,
          contextUsed: 65_400,
          contextWindow: 200_000,
        },
      }),
    },
  ])
}

const RATE_LIMITS_AT = SAMPLE_NOW - 3 * HOUR
const NIGHTLY_AT = SAMPLE_NOW - 26 * HOUR

export const AGENT_SESSIONS: AgentSession[] = [
  {
    id: "keep-draft",
    title: "Keep the draft when an upload fails",
    repository: "acme/web",
    branch: "fix/keep-draft-on-upload-error",
    goal: {
      objective: "Ship the upload fix with every test passing",
      reason:
        "Set with /goal. The agent checks it after each turn and keeps going until it holds.",
      startedAgo: 4 * MINUTE,
    },
    opening: {
      prompt:
        "Drafts vanish when a file upload fails. Fix it, add a test and run the suite.",
      followUp: "Then open a pull request",
    },
  },
  {
    id: "rate-limits",
    title: "Rate limit the public API",
    repository: "acme/api",
    branch: "feat/public-rate-limits",
    tree: savedExchange(
      "rate-limits",
      "Add a rate limit to the public API: 100 requests a minute per key, with a Retry-After header.",
      RATE_LIMITS_AT,
      (at) => [
        done(
          {
            id: "read-routes",
            type: "tool",
            name: "Read",
            kind: "read",
            input: { file_path: "src/routes/public.ts" },
          },
          at + 2000,
          600
        ),
        done(
          {
            id: "read-redis",
            type: "tool",
            name: "Read",
            kind: "read",
            input: { file_path: "src/lib/redis.ts" },
          },
          at + 3000,
          500
        ),
        done(
          {
            id: "edit-limit",
            type: "tool",
            name: "Write",
            kind: "edit",
            input: { file_path: "src/middleware/rate-limit.ts" },
            diffs: [
              {
                path: "src/middleware/rate-limit.ts",
                newText: [
                  "export const rateLimit = createLimiter({",
                  "  window: 60_000,",
                  "  max: 100,",
                  "  key: (request) => request.apiKey,",
                  "})",
                ].join("\n"),
              },
            ],
          },
          at + 5000,
          1500
        ),
        done(
          {
            id: "tests",
            type: "tool",
            name: "Bash",
            kind: "terminal",
            input: { command: "bun test rate-limit" },
            output:
              "$ bun test rate-limit\n✓ allows 100 requests a minute\n✓ answers 429 with Retry-After\n 2 pass\n 0 fail\n",
          },
          at + 8000,
          2200
        ),
      ],
      "Public routes now allow 100 requests a minute per API key. The 101st gets a 429 with `Retry-After` set to the seconds left in the window. Both new tests pass.",
      22
    ),
  },
  {
    id: "nightly",
    title: "Why is the nightly build slow?",
    repository: "acme/web",
    branch: "main",
    tree: savedExchange(
      "nightly",
      "The nightly build went from 9 to 21 minutes this week. Why?",
      NIGHTLY_AT,
      (at) => [
        done(
          {
            id: "runs",
            type: "tool",
            name: "Bash",
            kind: "terminal",
            input: { command: "gh run list --workflow nightly --limit 7" },
          },
          at + 1500,
          1800
        ),
        done(
          {
            id: "search",
            type: "tool",
            name: "Grep",
            kind: "search",
            input: { pattern: "cache-key" },
          },
          at + 4000,
          700
        ),
        done(
          {
            id: "read-ci",
            type: "tool",
            name: "Read",
            kind: "read",
            input: { file_path: ".github/workflows/nightly.yml" },
          },
          at + 5000,
          600
        ),
      ],
      "The build cache stopped hitting on Tuesday. Its key now includes the lockfile's modified time, which changes on every checkout, so each run starts cold. Keying on the lockfile's hash instead brings it back to about 9 minutes.",
      18
    ),
  },
]

export const DEFAULT_SESSION_ID = AGENT_SESSIONS[0]!.id

export function createSessionId() {
  return `session-${Date.now().toString(36)}`
}
