/** Builds the registry targets now, then watches them while this process runs. */
export function startRegistryWatch(
  web: string,
  args: readonly string[],
  options: { watch: boolean }
): void
