declare module "pathkit-wasm/bin/pathkit.js" {
  export type SkPath = {
    copy(): SkPath
    op(other: SkPath, operation: unknown): SkPath | null
    simplify(): SkPath | null
    stroke(options: {
      width: number
      join: unknown
      cap: unknown
      miter_limit?: number
    }): SkPath | null
    transform(...matrix: number[]): SkPath
    computeTightBounds(): {
      fLeft: number
      fTop: number
      fRight: number
      fBottom: number
    }
    setFillType(type: unknown): void
    toSVGString(): string
  }
  export type PathKit = {
    FromSVGString(d: string): SkPath
    NewPath(): SkPath
    PathOp: Record<"DIFFERENCE" | "INTERSECT" | "UNION" | "XOR", unknown>
    StrokeCap: Record<"BUTT" | "ROUND" | "SQUARE", unknown>
    StrokeJoin: Record<"MITER" | "ROUND" | "BEVEL", unknown>
    FillType: Record<"WINDING" | "EVENODD", unknown>
  }
  export default function PathKitInit(options?: {
    wasmBinary?: Uint8Array
  }): Promise<PathKit>
}
