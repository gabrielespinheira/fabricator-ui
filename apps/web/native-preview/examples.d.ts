declare module "virtual:native-examples" {
  export const FabricatorRoot: React.ComponentType<React.PropsWithChildren>
  export const layouts: Record<string, string>
  export const examples: Record<string, () => Promise<React.ComponentType>>
}
