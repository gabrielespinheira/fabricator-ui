import assert from "node:assert/strict"

export function benchmark(tables, properties) {
  function measure(name, run) {
    const times = [[], []]
    for (let i = 0; i < 13; i++) {
      const results = []
      for (const j of i % 2 ? [1, 0] : [0, 1]) {
        const start = performance.now()
        results[j] = run(j)
        if (i >= 2) times[j].push(performance.now() - start)
      }
      assert.deepEqual(results[0], results[1])
    }
    const [x, y] = times.map((t) => t.sort((a, b) => a - b)[5])
    console.log(name, x.toFixed(2), y.toFixed(2), (x / y).toFixed(1) + "x")
  }
  for (const timed of [false, true]) {
    const values = Array.from({ length: 1000 }, (_, i) =>
      new Date(Date.UTC(2026, 0, 1, 0, 17 * i))
        .toISOString()
        .slice(0, timed ? 24 : 10)
    )
    const prop = {
      id: "due",
      name: "Due",
      type: "date",
      settings: { hourCycle: "24" },
    }
    const today = new Date(2026, 0, 1)
    measure(timed ? "timestamps" : "dates", (j) =>
      values.map((v) => properties[j].formatPropertyDateValue(prop, v, today))
    )
  }
  for (const [type, n] of [
    ["status", 6],
    ["person", 10],
    ["person", 100],
    ["person", 1000],
    ["tags", 500],
  ]) {
    let seed = 42
    const next = () => (seed = (16807 * seed) % 2147483647) % n
    const options = Array.from({ length: n }, (_, i) => ({
      value: "id-" + i,
      label: "Name " + (n - i),
    }))
    const rows = Array.from({ length: 10000 }, (_, i) => ({
      i,
      col:
        type === "tags"
          ? [options[next()].value, options[next()].value]
          : options[next()].value,
    }))
    const columns = { col: { type, options } }
    const query = { sorting: [{ id: "col", desc: false }] }
    measure(type + " " + n, (j) =>
      tables[j].queryRows(rows, query, columns, (r, k) => r[k])
    )
  }

  // The formatter is already warm. Changing zones also crosses a day boundary.
  const instant = "2026-03-29T01:15:00Z"
  for (const zone of ["UTC", "America/Los_Angeles", "Europe/Lisbon"]) {
    process.env.TZ = zone
    const date = new Date(instant)
    const day = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(date)
    const time = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date)
    assert.equal(
      properties[1].formatPropertyDateValue(
        { type: "date", settings: { hourCycle: "24" } },
        instant,
        null
      ),
      day + ", " + time
    )
  }
}
