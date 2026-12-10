import * as React from "react"
import { ChatInputDemo } from "@/examples/base/chat-input-demo"

import { mountFixture } from "./mount"

// The docs' full composer: attachments, tools, model picker, commands,
// mentions, the context meter and the microphone around one field.
mountFixture({ composer: () => <ChatInputDemo /> })
