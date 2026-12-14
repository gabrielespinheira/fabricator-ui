import { describe, expect, it, vi } from "vitest"

import {
  checkFiles,
  createFileUploadState,
  describeAccept,
  describeFileError,
  describeFileRules,
  describeUploadEvent,
  describeUploadSummary,
  fileUploadReducer,
  getFileUpload,
  normalizePickedFiles,
  runFileUpload,
  summarizeUploads,
  type FileUploadAction,
  type FileUploadError,
  type FileUploadState,
} from "./file-upload-model"

type Asset = { uri: string; name: string; type: string; size: number }

function asset(name: string, type = "application/pdf", size = 2048): Asset {
  return { uri: `file:///${name}`, name, type, size }
}

function reduce<TFile>(
  actions: FileUploadAction<TFile>[],
  state: FileUploadState<TFile> = createFileUploadState<TFile>()
) {
  return actions.reduce(fileUploadReducer<TFile>, state)
}

describe("file checks across platforms", () => {
  it("keeps native URI assets intact and applies the web rules", () => {
    const file = asset("report.pdf")
    expect(
      checkFiles([file], { accept: ".pdf", maxSize: 4096 }).accepted[0]
    ).toBe(file)
    expect(checkFiles([file], { maxSize: 1024 }).rejected[0]?.reason).toBe(
      "size"
    )
    expect(
      checkFiles([file], { maxFiles: 1, existingCount: 1 }).rejected[0]?.reason
    ).toBe("count")
  })
})

describe("describeAccept", () => {
  it("names MIME families, exact types and extensions for people", () => {
    expect(describeAccept("image/*")).toBe("Images")
    expect(describeAccept("image/*,.pdf")).toBe("Images or PDF")
    expect(describeAccept("image/png, image/jpeg, image/webp")).toBe(
      "PNG, JPG or WebP"
    )
    expect(describeAccept(".pdf,.doc,.docx")).toBe("PDF, DOC or DOCX")
    expect(describeAccept("video/*,audio/*")).toBe("Videos or audio")
  })

  it("drops duplicates and says nothing without a limit", () => {
    expect(describeAccept("application/pdf,.pdf")).toBe("PDF")
    expect(describeAccept(undefined)).toBe("")
    expect(describeAccept("*/*")).toBe("")
  })
})

describe("describeFileRules", () => {
  it("joins the type, size and count a picker takes", () => {
    expect(
      describeFileRules({
        accept: "image/*,.pdf",
        maxSize: 5 * 1024 * 1024,
        maxFiles: 3,
        multiple: true,
      })
    ).toBe("Images or PDF · Up to 5 MB each · 3 files at most")
  })

  it("leaves out what isn't limited and words a single file", () => {
    expect(describeFileRules({ maxSize: 2 * 1024 * 1024 })).toBe("Up to 2 MB")
    expect(describeFileRules({ multiple: true })).toBe("Any file")
    expect(describeFileRules({})).toBe("Any file")
  })
})

describe("describeFileError", () => {
  it("says why a file was turned away", () => {
    const rules = { accept: "image/*", maxSize: 1024 * 1024, maxFiles: 3 }
    expect(describeFileError("type", rules)).toBe("Only images")
    expect(describeFileError("type", { accept: "image/png,.webp" })).toBe(
      "Only PNG or WebP"
    )
    expect(describeFileError("type", { accept: ".pdf,image/*" })).toBe(
      "Only PDF or images"
    )
    expect(describeFileError("size", rules)).toBe("Larger than 1 MB")
    expect(describeFileError("count", rules)).toBe("Over the 3 file limit")
    expect(describeFileError("count", { maxFiles: 1 })).toBe(
      "Only one file at a time"
    )
  })

  it("uses an upload's own message, or a plain one", () => {
    expect(describeFileError("upload", {}, new Error("Quota exceeded"))).toBe(
      "Quota exceeded"
    )
    expect(describeFileError("upload", {}, "nope")).toBe("Upload failed")
    expect(describeFileError("upload", {})).toBe("Upload failed")
    expect(describeFileError("type", {})).toBe("This type isn't supported")
  })
})

describe("fileUploadReducer", () => {
  const brief = asset("brief.pdf")
  const photo = asset("photo.png", "image/png")

  it("tracks an upload from start through progress to success", () => {
    let state = reduce([{ type: "start", file: brief }])
    expect(getFileUpload(state, brief)).toMatchObject({
      status: "uploading",
      progress: null,
    })
    state = reduce([{ type: "progress", file: brief, progress: 42.4 }], state)
    expect(getFileUpload(state, brief).progress).toBe(42)
    state = reduce([{ type: "success", file: brief, result: "id-1" }], state)
    expect(getFileUpload(state, brief)).toMatchObject({
      status: "success",
      progress: 100,
      result: "id-1",
    })
  })

  it("clamps progress and ignores it once the upload has settled", () => {
    const state = reduce([
      { type: "start", file: brief },
      { type: "progress", file: brief, progress: 140 },
    ])
    expect(getFileUpload(state, brief).progress).toBe(100)
    const settled = reduce(
      [
        { type: "error", file: brief, message: "Offline" },
        { type: "progress", file: brief, progress: 10 },
      ],
      state
    )
    expect(getFileUpload(settled, brief)).toMatchObject({
      status: "error",
      message: "Offline",
    })
  })

  it("restarts a failed upload on retry", () => {
    const state = reduce([
      { type: "start", file: brief },
      { type: "error", file: brief, message: "Offline" },
      { type: "start", file: brief },
    ])
    expect(getFileUpload(state, brief)).toMatchObject({
      status: "uploading",
      progress: null,
    })
    expect(getFileUpload(state, brief).message).toBeUndefined()
    expect(state.uploads).toHaveLength(1)
  })

  it("reads a file with no upload as idle", () => {
    expect(getFileUpload(createFileUploadState(), photo)).toEqual({
      status: "idle",
      progress: null,
    })
  })

  it("replaces the rejections with each pick and lets one be dismissed", () => {
    let state = reduce([
      {
        type: "reject",
        rejections: [
          { file: brief, reason: "type" },
          { file: photo, reason: "size" },
        ],
      },
    ])
    expect(state.rejected.map((entry) => entry.reason)).toEqual([
      "type",
      "size",
    ])
    state = reduce([{ type: "dismiss", id: state.rejected[0]!.id }], state)
    expect(state.rejected.map((entry) => entry.file)).toEqual([photo])
    state = reduce([{ type: "reject", rejections: [] }], state)
    expect(state.rejected).toEqual([])
  })

  it("gives every rejection its own id", () => {
    const state = reduce([
      { type: "reject", rejections: [{ file: brief, reason: "type" }] },
      { type: "reject", rejections: [{ file: brief, reason: "type" }] },
    ])
    const first = reduce([
      { type: "reject", rejections: [{ file: brief, reason: "type" }] },
    ])
    expect(state.rejected[0]!.id).not.toBe(first.rejected[0]!.id)
  })

  it("forgets removed files and files no longer picked", () => {
    let state = reduce([
      { type: "start", file: brief },
      { type: "start", file: photo },
      { type: "remove", file: brief },
    ])
    expect(state.uploads.map((entry) => entry.file)).toEqual([photo])
    state = reduce([{ type: "sync", files: [] }], state)
    expect(state.uploads).toEqual([])
  })

  it("keeps the same state when sync changes nothing", () => {
    const state = reduce([{ type: "start", file: brief }])
    expect(fileUploadReducer(state, { type: "sync", files: [brief] })).toBe(
      state
    )
  })
})

describe("summarizeUploads", () => {
  const files = [asset("a.pdf"), asset("b.pdf"), asset("c.pdf")]

  it("counts each status and averages the running uploads", () => {
    const state = reduce([
      { type: "start", file: files[0]! },
      { type: "progress", file: files[0]!, progress: 20 },
      { type: "start", file: files[1]! },
      { type: "progress", file: files[1]!, progress: 60 },
      { type: "start", file: files[2]! },
      { type: "success", file: files[2]! },
      {
        type: "reject",
        rejections: [{ file: asset("d.exe"), reason: "type" }],
      },
    ])
    expect(summarizeUploads(files, state)).toEqual({
      count: 3,
      idle: 0,
      uploading: 2,
      succeeded: 1,
      failed: 0,
      rejected: 1,
      progress: 40,
    })
  })

  it("words the summary for the header", () => {
    const base = {
      count: 3,
      idle: 0,
      uploading: 0,
      succeeded: 0,
      failed: 0,
      rejected: 0,
      progress: null,
    }
    expect(describeUploadSummary({ ...base, idle: 3 })).toBe("3 files")
    expect(describeUploadSummary({ ...base, count: 1, idle: 1 })).toBe("1 file")
    expect(
      describeUploadSummary({
        ...base,
        uploading: 2,
        succeeded: 1,
        progress: 40,
      })
    ).toBe("Uploading 2 of 3 · 40%")
    expect(describeUploadSummary({ ...base, succeeded: 3 })).toBe(
      "3 files uploaded"
    )
    expect(describeUploadSummary({ ...base, succeeded: 2, failed: 1 })).toBe(
      "2 uploaded · 1 failed"
    )
    expect(describeUploadSummary({ ...base, count: 0, rejected: 2 })).toBe(
      "2 files not added"
    )
  })
})

describe("describeUploadEvent", () => {
  it("writes what a screen reader announces", () => {
    const brief = asset("brief.pdf")
    expect(describeUploadEvent({ type: "add", files: [brief] })).toBe(
      "Added brief.pdf"
    )
    expect(
      describeUploadEvent({ type: "add", files: [brief, asset("b.pdf")] })
    ).toBe("Added 2 files")
    expect(describeUploadEvent({ type: "success", file: brief })).toBe(
      "brief.pdf uploaded"
    )
    expect(
      describeUploadEvent({ type: "error", file: brief, message: "Offline" })
    ).toBe("brief.pdf failed to upload: Offline")
    expect(
      describeUploadEvent({
        type: "reject",
        rejections: [{ file: brief, reason: "size" }],
        rules: { maxSize: 1024 },
      })
    ).toBe("brief.pdf not added: Larger than 1 KB")
    expect(describeUploadEvent({ type: "remove", file: brief })).toBe(
      "Removed brief.pdf"
    )
  })
})

describe("normalizePickedFiles", () => {
  it("treats a cancelled native picker as no files", async () => {
    await expect(normalizePickedFiles(async () => null)).resolves.toEqual([])
    await expect(normalizePickedFiles(async () => undefined)).resolves.toEqual(
      []
    )
    const file = asset("scan.pdf")
    await expect(normalizePickedFiles(async () => [file])).resolves.toEqual([
      file,
    ])
  })
})

describe("runFileUpload", () => {
  function collect() {
    const actions: FileUploadAction<Asset>[] = []
    const errors: FileUploadError<Asset>[] = []
    const done: unknown[] = []
    return {
      actions,
      errors,
      done,
      callbacks: {
        dispatch: (action: FileUploadAction<Asset>) => actions.push(action),
        onSuccess: (_file: Asset, result: unknown) => done.push(result),
        onError: (error: FileUploadError<Asset>) => errors.push(error),
      },
    }
  }

  it("dispatches progress and success from the host's upload", async () => {
    const file = asset("scan.pdf")
    const { actions, done, callbacks } = collect()
    const upload = vi.fn(async (_file: Asset, { onProgress }) => {
      onProgress(50)
      return "stored"
    })
    await runFileUpload(file, upload, callbacks).promise
    expect(upload).toHaveBeenCalledWith(
      file,
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    )
    expect(actions.map((action) => action.type)).toEqual([
      "start",
      "progress",
      "success",
    ])
    expect(done).toEqual(["stored"])
  })

  it("reports a failed upload with its reason and message", async () => {
    const file = asset("scan.pdf")
    const { actions, errors, callbacks } = collect()
    const failure = new Error("Server said no")
    await runFileUpload(
      file,
      async () => {
        throw failure
      },
      callbacks
    ).promise
    expect(actions.at(-1)).toEqual({
      type: "error",
      file,
      message: "Server said no",
    })
    expect(errors).toEqual([
      { file, reason: "upload", message: "Server said no", error: failure },
    ])
  })

  it("stays quiet once cancelled", async () => {
    const file = asset("scan.pdf")
    const { actions, errors, callbacks } = collect()
    let progress: (value: number) => void = () => {}
    let fail: (error: Error) => void = () => {}
    const run = runFileUpload(
      file,
      (_file, helpers) =>
        new Promise((_resolve, reject) => {
          progress = helpers.onProgress
          fail = reject
          helpers.signal.addEventListener("abort", () =>
            reject(new Error("aborted"))
          )
        }),
      callbacks
    )
    run.cancel()
    progress(80)
    fail(new Error("late"))
    await run.promise
    expect(actions.map((action) => action.type)).toEqual(["start"])
    expect(errors).toEqual([])
  })

  it("runs a native pick, the checks and the uploads end to end", async () => {
    const picker = vi.fn(async () => [
      asset("ok.pdf"),
      asset("huge.pdf", "application/pdf", 10_000),
    ])
    const picked = await normalizePickedFiles(picker)
    const { accepted, rejected } = checkFiles(picked, { maxSize: 4096 })
    let state = fileUploadReducer(createFileUploadState<Asset>(), {
      type: "reject",
      rejections: rejected,
    })
    const dispatch = (action: FileUploadAction<Asset>) => {
      state = fileUploadReducer(state, action)
    }
    await Promise.all(
      accepted.map(
        (file) =>
          runFileUpload(file, async () => "ok", {
            dispatch,
            onSuccess: () => {},
            onError: () => {},
          }).promise
      )
    )
    expect(summarizeUploads(accepted, state)).toMatchObject({
      count: 1,
      succeeded: 1,
      rejected: 1,
    })
  })
})
