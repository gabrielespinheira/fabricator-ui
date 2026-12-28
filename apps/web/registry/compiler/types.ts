import type { SourceFile } from "ts-morph"

export type Transformer = (options: {
  sourceFile: SourceFile
  config: {
    style?: string
    iconLibrary?: string
    menuColor?: string
    resolvedPaths?: { tailwindCss?: string }
  }
  supportedFontMarkers?: string[]
  filename?: string
  raw?: string
}) => Promise<SourceFile>
