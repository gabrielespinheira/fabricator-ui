# Compiled styles

The registry build writes the compiled components here, and Git ignores
everything but this README.

If the style directories are missing (e.g. on a fresh clone), generate them
with:

```bash
bun run registry:build --style all
```

This is the fast targeted build. A full `bun run registry:build`
also regenerates them, along with the installable registry JSON under
`public/r/styles`.
