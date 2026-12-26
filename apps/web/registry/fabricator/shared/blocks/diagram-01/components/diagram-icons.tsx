import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** The page's own icons; the canvas brings the ones for its tools and shapes. */
export const diagramIcons = {
  back: (
    <IconPlaceholder
      lucide="ArrowLeftIcon"
      tabler="IconArrowLeft"
      hugeicons="ArrowLeft02Icon"
      phosphor="ArrowLeftIcon"
      remixicon="RiArrowLeftLine"
      aria-hidden
    />
  ),
  undo: (
    <IconPlaceholder
      lucide="Undo2Icon"
      tabler="IconArrowBackUp"
      hugeicons="Undo02Icon"
      phosphor="ArrowUUpLeftIcon"
      remixicon="RiArrowGoBackLine"
      aria-hidden
    />
  ),
  redo: (
    <IconPlaceholder
      lucide="Redo2Icon"
      tabler="IconArrowForwardUp"
      hugeicons="Redo02Icon"
      phosphor="ArrowUUpRightIcon"
      remixicon="RiArrowGoForwardLine"
      aria-hidden
    />
  ),
  find: (
    <IconPlaceholder
      lucide="SearchIcon"
      tabler="IconSearch"
      hugeicons="Search01Icon"
      phosphor="MagnifyingGlassIcon"
      remixicon="RiSearchLine"
      aria-hidden
    />
  ),
  shapes: (
    <IconPlaceholder
      lucide="ShapesIcon"
      tabler="IconShape"
      hugeicons="GeometricShapes01Icon"
      phosphor="ShapesIcon"
      remixicon="RiShapesLine"
      aria-hidden
    />
  ),
  tidy: (
    <IconPlaceholder
      lucide="NetworkIcon"
      tabler="IconSitemap"
      hugeicons="HierarchyIcon"
      phosphor="TreeStructureIcon"
      remixicon="RiMindMap"
      aria-hidden
    />
  ),
  open: (
    <IconPlaceholder
      lucide="UploadIcon"
      tabler="IconUpload"
      hugeicons="Upload01Icon"
      phosphor="UploadIcon"
      remixicon="RiUploadLine"
      aria-hidden
    />
  ),
  export: (
    <IconPlaceholder
      lucide="DownloadIcon"
      tabler="IconDownload"
      hugeicons="Download01Icon"
      phosphor="DownloadIcon"
      remixicon="RiDownloadLine"
      aria-hidden
    />
  ),
}
