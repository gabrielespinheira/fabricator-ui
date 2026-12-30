"use client"

// Properties: typed values shown and edited as rows. It works with any record
// and any storage, with no board in sight: pass definitions and a way to read
// and write a value. Labels share one column so values are scanned straight
// down, and a value is its own button, so reading and editing look the same.
// Let people change the definitions and each label opens its property's
// settings, and drags to reorder. `PropertyList` is the parts as they come;
// each is here on its own too, with the hooks and the commands under them.
export {
  PropertyList,
  PropertyListMessages,
  PropertyListMore,
  PropertyListRoot,
  PropertyListRow,
  PropertyListRows,
  PropertyListValue,
  PropertyRow,
  type PropertyListProps,
  type PropertyListRootProps,
  type PropertyListRowsProps,
} from "@/registry/bases/__base__/ui/property-list"
export {
  PropertyChoiceEditor,
  PropertyColorEditor,
  PropertyDateEditor,
  PropertyDateTimeEditor,
  PropertyEditor,
  PropertyFileEditor,
  PropertyNumberEditor,
  PropertyPhoneEditor,
  PropertyRatingEditor,
  PropertyTextEditor,
  PropertyTimeEditor,
  PropertyToggleEditor,
  usePropertyEditor,
  type PropertyEditorController,
  type PropertyEditorProps,
} from "@/registry/bases/__base__/ui/property-editor"
export type { PropertyFilesAdd } from "@/registry/bases/__base__/ui/property-files"
export {
  PropertyAvatar,
  PropertyIcon,
  PropertyIconProvider,
  PropertyMark,
  type PropertyIconMap,
} from "@/registry/bases/__base__/ui/property-icons"
export {
  PropertyAdd,
  PropertyManager,
  PropertyManagerRow,
  PropertyManagerRows,
  type PropertyManagerProps,
} from "@/registry/bases/__base__/ui/property-manager"
export {
  PropertySettingList,
  PropertySettingRow,
  PropertySettings,
  PropertySettingsActions,
  PropertySettingsCard,
  PropertySettingsDefaultValue,
  PropertySettingsFields,
  PropertySettingsIdentity,
  PropertySettingsOptions,
  PropertySettingsRequired,
  PropertySettingsType,
  PropertySettingsVisibility,
  PropertySettingSwitch,
  usePropertySettings,
  type PropertySettingsController,
  type PropertySettingsPanel,
  type PropertySettingsProps,
} from "@/registry/bases/__base__/ui/property-settings"
export {
  PropertyValue,
  type PropertyValueProps,
} from "@/registry/bases/__base__/ui/property-value"
export {
  type PropertyCommand,
  type PropertyCommandContext,
  type PropertyCommandDetails,
  type PropertyCommands,
} from "@/registry/bases/__base__/hooks/use-property-commands"
export {
  PropertyFilesProvider,
  usePropertyFile,
  type GetFileSource,
  type PropertyFileSource,
} from "@/registry/bases/__base__/hooks/use-property-files"
export { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
export {
  usePropertyList,
  usePropertyListContext,
  type PropertyListController,
  type PropertyNotice,
  type UsePropertyListOptions,
} from "@/registry/bases/__base__/hooks/use-property-list"
export {
  PropertyTypesProvider,
  usePropertyTypes,
} from "@/registry/bases/__base__/hooks/use-property-types"
export {
  PROPERTY_LABELS,
  type PropertyLabels,
} from "@/registry/bases/__base__/lib/property-labels"
export {
  type PropertyChange,
  type PropertyChangeEvent,
  type PropertyChangeReason,
} from "@/registry/bases/__base__/lib/property-list-model"
export {
  getPropertyCover,
  getPropertyDefaults,
  validatePropertyValue,
  type PropertyConversion,
  type PropertyConversionControls,
  type PropertyFile,
  type PropertyFilter,
  type PropertyFilterGroup,
  type PropertySort,
} from "@/registry/bases/__base__/lib/property-model"
export {
  definePropertyType,
  type PropertyDefinition,
  type PropertyEditorRenderProps,
  type PropertyOption,
  type PropertyRenderProps,
  type PropertySettingField,
  type PropertyTypeDefinition,
} from "@/registry/bases/__base__/lib/property-types"
