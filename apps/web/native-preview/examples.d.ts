declare module "virtual:native-examples" {
  export const FabricatorRoot: React.ComponentType<React.PropsWithChildren>
  export const examples: Record<string, () => Promise<React.ComponentType>>
}
