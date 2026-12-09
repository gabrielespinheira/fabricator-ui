"use client"

import { FileDiff, FileDiffGroup } from "@/styles/radix-fabricator/ui/file-diff"

const lines = (sign: "+" | "-", count: number, text: string) =>
  Array.from({ length: count }, (_, index) => `${sign}${text} ${index + 1}`)

export function FileDiffGroupDemo() {
  return (
    <div className="w-full max-w-xl">
      <FileDiffGroup onReviewAll={() => {}}>
        <FileDiff
          path="registry/ui/tool-call.tsx"
          patch={[
            "@@ -1,9 +1,48 @@",
            ...lines("-", 9, "// old"),
            ...lines("+", 48, "// new"),
          ].join("\n")}
        />
        <FileDiff
          path="registry/styles/tool-call.css"
          patch={[
            "@@ -1,4 +1,12 @@",
            ...lines("-", 4, "/* old */"),
            ...lines("+", 12, "/* new */"),
          ].join("\n")}
        />
        <FileDiff
          path="registry/lib/tool-call-model.test.ts"
          patch={[
            "@@ -12,1 +12,1 @@",
            '-  it("reads the state", () => {',
            '+  it("reads the AI SDK tool part states", () => {',
          ].join("\n")}
        />
      </FileDiffGroup>
    </div>
  )
}
