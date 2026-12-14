import assert from "node:assert/strict"

// Real media and range requests let the browser decide when to fetch metadata.
const video = Bun.file(
  new URL("../../../../public/media/sintel-trailer.mp4", import.meta.url)
)

export async function run({ page, measure }) {
  const requested = new Set()
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      requested.add(new URL(request.url).pathname)
      const range = /^bytes=(\d+)-(\d*)$/.exec(
        request.headers.get("range") ?? ""
      )
      const start = range ? Number(range[1]) : 0
      const end = range?.[2]
        ? Math.min(Number(range[2]), video.size - 1)
        : video.size - 1
      return new Response(video.slice(start, end + 1), {
        status: range ? 206 : 200,
        headers: {
          "Accept-Ranges": "bytes",
          "Content-Type": "video/mp4",
          ...(range
            ? { "Content-Range": `bytes ${start}-${end}/${video.size}` }
            : {}),
        },
      })
    },
  })
  try {
    await page.evaluate((port) => {
      window.__perf.mediaOrigin = "http://127.0.0.1:" + port
    }, server.port)
    for (const scene of ["eager", "deferred"]) {
      const sample = await measure(scene + " feed at rest", async () => {
        await page.evaluate((scene) => window.__perf.show(scene), scene)
        await page.waitForFunction(
          () => document.querySelectorAll("audio,video").length === 70
        )
        await page.waitForNetworkIdle({ idleTime: 500, timeout: 60000 })
      })
      const prefix = scene === "eager" ? "/metadata/" : "/none/"
      const matches = [...requested].filter((url) => url.startsWith(prefix))
      sample.audioSourcesRequested = matches.filter((url) =>
        url.includes("/audio/")
      ).length
      sample.videoSourcesRequested = matches.filter((url) =>
        url.includes("/video/")
      ).length
      if (scene === "eager")
        assert.ok(matches.length > 0, "metadata control fetched a source")
      else assert.equal(matches.length, 0, "dormant feed loaded media")
    }
    for (const kind of ["audio", "video"]) {
      const play = `[data-slot="${kind}-player-play"]`
      await page.focus(play)
      await page.keyboard.press("Enter")
      await page.waitForFunction(
        (kind) => document.querySelector(kind)?.currentTime > 0,
        {},
        kind
      )
      assert.equal(
        [...requested].filter((url) => url.startsWith("/none/" + kind)).length,
        1
      )
    }
  } finally {
    await server.stop(true)
  }
}
