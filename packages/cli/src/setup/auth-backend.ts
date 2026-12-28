// Sign-in on the backend: Convex Auth's functions and components in convex/, or
// Supabase's settings and email templates in supabase/config.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import type { AuthProviderName } from "@fabricator-ui/setup"

import { addDependencies } from "../blocks/install-blocks"
import { readPackageJson } from "../utils/native"
import { findWorkspaceRoot } from "../utils/workspace"
import { BACKEND_VERSIONS } from "./backend"
import { renderTemplate } from "./desktop"
import { getTemplatesRoot } from "./templates"

export type AuthBackend = {
  provider: AuthProviderName
  /** The folder that holds convex/ or supabase/. */
  dir: string
  /** packages/backend, which the apps import by name. */
  isShared: boolean
}

function has(dir: string, provider: AuthProviderName) {
  if (provider === "convex") return existsSync(path.join(dir, "convex"))
  if (existsSync(path.join(dir, "supabase"))) return true
  return Boolean(readPackageJson(dir)?.dependencies?.["@supabase/supabase-js"])
}

/**
 * The backend an app signs in with. Without a provider it's the one the project
 * uses; naming one works before its folder exists.
 */
export function findAuthBackend(
  appDir: string,
  provider?: AuthProviderName
): AuthBackend {
  const root = findWorkspaceRoot(appDir)
  const shared = root && path.join(root, "packages/backend")
  const dirs = [
    ...(shared && existsSync(shared) ? [shared] : []),
    appDir,
    ...(root && root !== appDir ? [root] : []),
  ]
  const found = (["convex", "supabase"] as const).flatMap((name) => {
    const dir = dirs.find((candidate) => has(candidate, name))
    return dir ? [{ provider: name, dir, isShared: dir === shared }] : []
  })
  if (!provider) {
    const [only] = found
    if (only && found.length === 1) return only
    throw new Error(
      found.length === 0
        ? "This project has no Convex or Supabase yet. Say which to use: fabcli auth add convex, or fabcli auth add supabase."
        : "This project has Convex and Supabase. Say which one signs people in: fabcli auth add convex, or fabcli auth add supabase."
    )
  }
  return (
    found.find((backend) => backend.provider === provider) ?? {
      provider,
      dir: appDir,
      isShared: false,
    }
  )
}

function read(file: string) {
  return existsSync(file) ? readFileSync(file, "utf8") : undefined
}

function listFiles(dir: string, prefix = ""): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name)
    const relative = path.posix.join(prefix, name)
    return statSync(file).isDirectory() ? listFiles(file, relative) : [relative]
  })
}

export type AuthBackendOptions = {
  appName: string
  /** Where the web app runs, or the mobile app's scheme: emailed links open it. */
  siteUrl: string
}

const PROVIDER_HINT =
  " For React hooks such as `useQuery`, wrap the app in `<ConvexProvider client={getConvex()}>` once."

/** The sign-in's own section in packages/backend's README, once. */
function documentAuth(
  { provider, dir, isShared }: AuthBackend,
  appName: string
) {
  const file = path.join(dir, "README.md")
  const current = isShared ? read(file) : undefined
  if (!current || current.includes("\n## Sign-in\n")) return
  const section = renderTemplate(
    readFileSync(
      path.join(getTemplatesRoot(), "auth", provider, "README.md"),
      "utf8"
    ),
    { APP_NAME: appName }
  )
  const deploy = "\n## Go to the cloud\n"
  // The apps' AuthRoot is a provider already.
  const text = current.replace(
    PROVIDER_HINT,
    " React hooks such as `useQuery` work in every component."
  )
  writeFileSync(
    file,
    text.includes(deploy)
      ? text.replace(deploy, () => `${section}${deploy}`)
      : `${text.trimEnd()}\n${section}`
  )
}

/** Returns what a person has to finish. Running it again changes nothing. */
export function writeAuthBackend(
  backend: AuthBackend,
  options: AuthBackendOptions
) {
  const notes =
    backend.provider === "convex"
      ? writeConvexAuth(backend, options)
      : writeSupabaseAuth(backend, options)
  documentAuth(backend, options.appName)
  return notes
}

const OWN_FILES = ["auth.ts", "authEmail.ts", "account.ts"]

function writeConvexAuth(
  { dir }: AuthBackend,
  { appName, siteUrl }: AuthBackendOptions
) {
  const convex = path.join(dir, "convex")
  const current = read(path.join(convex, "auth.ts"))
  if (current?.includes("setupEmailPassword(")) return []
  const taken = [...OWN_FILES, "auth.config.ts"].filter((name) =>
    existsSync(path.join(convex, name))
  )
  if (taken.length > 0) {
    throw new Error(
      `convex/${taken.join(" and convex/")} already exist${taken.length === 1 ? "s" : ""}, so this project has its own sign-in. Nothing changed.`
    )
  }
  const template = path.join(getTemplatesRoot(), "auth/convex")
  const source = path.join(template, "backend")
  const tokens = { APP_NAME: appName, SITE_URL: siteUrl }
  const isDocker = existsSync(path.join(dir, "docker-compose.yml"))
  const isUntouched =
    read(path.join(convex, "schema.ts"))?.includes("defineSchema({})") ?? true
  const notes: string[] = []
  for (const name of listFiles(source)) {
    const target = path.join(convex, name)
    const file =
      name === "auth.config.ts" && isDocker
        ? path.join(template, "auth.config.docker.ts")
        : path.join(source, name)
    const content = renderTemplate(readFileSync(file, "utf8"), tokens)
    const existing = read(target)
    if (name.startsWith("_generated/")) {
      // `convex dev` writes these; committed, they type-check a new project.
      if (isDocker && isUntouched) write(target, content)
      continue
    }
    if (existing === undefined || (name === "schema.ts" && isUntouched)) {
      write(target, content)
      continue
    }
    const next =
      name === "schema.ts" ? withUsersTable(existing) : withAuthApp(existing)
    if (next) writeFileSync(target, next)
    else {
      notes.push(
        name === "schema.ts"
          ? "Your schema already has a users table, or a shape we don't know. createUser in convex/account.ts inserts a row with no fields, and setName writes its name: match both to your table."
          : "Add auth, authPassword, authEmail and resend to convex/convex.config.ts, with the SITE_URL, RESEND_API_KEY and EMAIL_FROM variables: https://docs.convex.dev/auth/convex-auth/methods/email-password"
      )
    }
  }
  addDependencies(dir, {
    ...(readPackageJson(dir)?.dependencies?.convex
      ? {}
      : { convex: BACKEND_VERSIONS.convex }),
    "@convex-dev/auth": BACKEND_VERSIONS.convexAuth,
    "@convex-dev/resend": BACKEND_VERSIONS.convexResend,
    "convex-helpers": BACKEND_VERSIONS.convexHelpers,
  })
  return notes
}

function write(file: string, content: string) {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, content)
}

/** `import { a } from "x"` with `name` in it, added when there's none. */
function withNamedImport(source: string, name: string, module: string) {
  const pattern = new RegExp(
    `import \\{([^}]*)\\} from (["'])${module.replaceAll("/", "\\/")}\\2`
  )
  const match = pattern.exec(source)
  if (!match) return `import { ${name} } from "${module}"\n${source}`
  const names = (match[1] ?? "").split(",").map((entry) => entry.trim())
  if (names.includes(name)) return source
  const next = [...names.filter(Boolean), name].join(", ")
  return source.replace(match[0], `import { ${next} } from "${module}"`)
}

export function withUsersTable(source: string) {
  if (/\busers\s*:/.test(source) || !source.includes("defineSchema({")) {
    return null
  }
  const table = source.replace(
    "defineSchema({",
    "defineSchema({\n  users: defineTable({ name: v.optional(v.string()) }),"
  )
  return withNamedImport(
    withNamedImport(table, "defineTable", "convex/server"),
    "v",
    "convex/values"
  )
}

const AUTH_COMPONENTS = [
  ["auth", "@convex-dev/auth/convex.config.js"],
  ["authEmail", "@convex-dev/auth/components/email/convex.config.js"],
  ["authPassword", "@convex-dev/auth/components/password/convex.config.js"],
  ["resend", "@convex-dev/resend/convex.config.js"],
] as const

/** Convex Auth's components in an app's own convex.config.ts. */
export function withAuthApp(source: string) {
  if (
    !source.includes("const app = defineApp()") ||
    !/^export default app;?$/m.test(source)
  ) {
    return null
  }
  const missing = AUTH_COMPONENTS.filter(
    ([, module]) => !source.includes(module)
  )
  const imports = missing
    .map(([name, module]) => `import ${name} from "${module}"`)
    .join("\n")
  const uses = missing.map(([name]) => `app.use(${name})`).join("\n")
  const next = source
    .replace(
      "const app = defineApp()",
      `const app = defineApp({
  env: {
    SITE_URL: v.optional(v.string()),
    RESEND_API_KEY: v.optional(v.string()),
    EMAIL_FROM: v.optional(v.string()),
  },
})`
    )
    .replace(/^export default app;?$/m, (line) => `${uses}\n\n${line}`)
  return withNamedImport(`${imports}\n${next}`, "v", "convex/values")
}

const SUPABASE_AUTH = `  // Sign-in: a six-digit code confirms each address, and resets a password.
  "auth": {
    "site_url": "__SITE_URL__",
    "minimum_password_length": 8,
    "email": {
      "enable_confirmations": true,
      "otp_length": 6,
      "max_frequency": "20s",
      "template": {
        "confirmation": {
          "subject": "Your confirmation code",
          "content_path": "./supabase/templates/confirmation.html"
        },
        "recovery": {
          "subject": "Your password code",
          "content_path": "./supabase/templates/recovery.html"
        }
      }
    }
  },
`

const HOSTED_NOTE = `Supabase emails a link until its templates hold the code: in the dashboard, under Authentication, Emails, put {{ .Token }} in "Confirm signup" and "Reset password".`

function writeSupabaseAuth(
  { dir }: AuthBackend,
  { siteUrl }: AuthBackendOptions
) {
  const supabase = path.join(dir, "supabase")
  if (!existsSync(supabase)) return [HOSTED_NOTE]
  const template = path.join(
    getTemplatesRoot(),
    "auth/supabase/backend/supabase"
  )
  for (const name of listFiles(template)) {
    const target = path.join(supabase, name)
    if (existsSync(target)) continue
    mkdirSync(path.dirname(target), { recursive: true })
    cpSync(path.join(template, name), target)
  }
  const file = path.join(supabase, "config.jsonc")
  const config = read(file)
  if (config?.includes('"content_path": "./supabase/templates/')) return []
  const next = config && withSupabaseAuth(config, siteUrl)
  if (next) {
    writeFileSync(file, next)
    return []
  }
  return [
    `In supabase/config.toml, turn on auth.email.enable_confirmations and point auth.email.template.confirmation and .recovery at the files in supabase/templates. ${HOSTED_NOTE}`,
  ]
}

/** Supabase Auth's settings after the project's id, in our own config. */
export function withSupabaseAuth(config: string, siteUrl: string) {
  if (/^\s*"auth"\s*:/m.test(config)) return null
  const id = /^ {2}"project_id": .*,\n/m.exec(config)
  if (!id) return null
  const at = id.index + id[0].length
  return `${config.slice(0, at)}${SUPABASE_AUTH.replace("__SITE_URL__", siteUrl)}${config.slice(at)}`
}
