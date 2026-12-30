// The app's side of a React Native Code Editor, in a browser: the real page in
// a frame, and the messages between them late, as a WebView's are.

import { createCodeDocument } from "@/registry/fabricator/shared/lib/code-document"
import { resolveCodeEditorSettings } from "@/registry/fabricator/shared/lib/code-editor-model"
import type {
  CodeEditorMessage,
  CodePageMessage,
  CodePageOptions,
} from "@/registry/native/lib/code-editor-messages"
import {
  type CodeEditorRemote,
  createCodePage,
} from "@/registry/native/lib/code-editor-page"

/** Longer than a phone takes, so edits do cross on the way. */
const LATENCY = 40

type PageWindow = Window & {
  receiveFromApp: (message: CodePageMessage) => void
}

const OPTIONS: CodePageOptions = {
  filename: "a.ts",
  language: null,
  original: null,
  settings: resolveCodeEditorSettings(),
  isReadOnly: false,
  isDisabled: false,
  diagnostics: [],
  canSave: false,
  label: null,
  placeholder: null,
  showLineNumbers: true,
  diff: null,
}

function start(html: string) {
  const frame = document.createElement("iframe")
  frame.style.cssText = "width:600px;height:400px;border:0"
  document.body.append(frame)

  const app = {
    state: {} as Record<string, unknown>,
    remote: null as CodeEditorRemote | null,
    height: 0,
    calls: [] as unknown[],
    openings: 0,
    saves: 0,
    /** What `call` answers with. */
    reply: null as unknown,
    messages: [] as string[],
  }
  const page = createCodePage({
    post: (message) => {
      const sent = JSON.stringify(message)
      setTimeout(
        () =>
          (frame.contentWindow as PageWindow | null)?.receiveFromApp(
            JSON.parse(sent)
          ),
        LATENCY
      )
    },
    set: (changes) => {
      Object.assign(app.state, changes)
      if ("engine" in changes) app.remote = changes.engine ?? null
    },
    setHeight: (height) => {
      app.height = height
    },
    takeFocus: () => frame.contentWindow?.focus(),
    save: () => {
      app.saves += 1
    },
    openCommands: () => {
      app.openings += 1
    },
    call: (part, name, given) => {
      app.calls.push({ part, name, given: JSON.parse(JSON.stringify(given)) })
      return app.reply
    },
    fix: (...given) => {
      app.calls.push({ fix: given })
    },
  })
  Object.assign(window, {
    fromPage: (json: string) => {
      const message: CodeEditorMessage = JSON.parse(json)
      app.messages.push(message.type)
      setTimeout(() => page.receive(message), LATENCY)
    },
  })
  const load = () => {
    frame.srcdoc = html.replace(
      "<head>",
      "<head><script>window.ReactNativeWebView={postMessage:(json)=>parent.fromPage(json)}</script>"
    )
  }
  load()
  page.setLook({
    variables: { "--foreground": "rgb(1, 2, 3)" },
    motion: "none",
    isDark: true,
    isRtl: false,
  })
  Object.assign(window, {
    app,
    page,
    frame,
    load,
    OPTIONS,
    createCodeDocument,
  })
}

Object.assign(window, { start })
