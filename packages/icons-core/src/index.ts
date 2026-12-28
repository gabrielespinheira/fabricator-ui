export {
  BrandArtError,
  buildUnderlayArt,
  parseArtDocument,
  parseBrandArt,
  parseBrandArtWithGradients,
  prefixGradientFills,
  renderArtBody,
  renderGradients,
  toMonoPath,
} from "./brand-art"
export { contrast, DARK_SURFACE, resolveBrandColors } from "./brand-colors"
export { getOpticalScale, measureReach, SCALE_FLOOR } from "./brand-scale"
export { loadBrands, BrandSourceError, type BrandMetadata } from "./brands"
export {
  checkBrands,
  checkDuotone,
  checkOriginals,
  checkSources,
} from "./check"
export {
  buildComponentSources,
  type ComponentSourceOptions,
} from "./component-sources"
export {
  emojiKey,
  EmojiSourceError,
  loadEmojis,
  renderEmojiSvg,
  type Emoji,
} from "./emoji"
export { getBounds, type Bounds } from "./geometry"
export { splitPath } from "./ui-geometry"
export { heroes } from "./motion/heroes"
export {
  AnimatedTransformError,
  loadAnimatedIcons,
  transformAnimatedIcon,
  type AnimatedIcon,
} from "./animated"
export { animatedMapSchema, readJson } from "./schemas"
export { brandsText, licenseText } from "./notices"
export {
  getArtworkViewBox,
  getBrandArtworkViewBox,
  getBrandViewBox,
} from "./runtime/attributes"
export { diffIconSets, type IconSetDiff } from "./icon-set-diff"
export { readLock, writeLock, type IconsLock } from "./lock"
export { getExportNames, isKebabCase, toPascalCase } from "./names"
export {
  loadOutlineIcons,
  readBrandStopwords,
  readCategories,
  readCategoryTitles,
  IconSourceError,
} from "./outline"
export {
  readRuntimeFiles,
  toCamelCaseAttributes,
  withGeneratedHeader,
  writeGeneratedDirectory,
  writeGeneratedFile,
} from "./output"
export * from "./paths"
export { parseSvg, renderSvg, renderSvgInline, SvgParseError } from "./svg"
export * from "./types"
export { OUTLINE_ROOT_ATTRIBUTES, validateOutlineSvg } from "./validate"
export { buildPackage } from "./build-package"
export { loadFileIcons, transformFileSvg } from "./file-icons"
export { renderFileSvg } from "./runtime/file-svg"
export {
  getUiIconData,
  loadUiIcons,
  UI_STROKE_WIDTH,
  type UiIcon,
} from "./ui-icons"
export { renderUiSvg } from "./runtime/ui-svg"
