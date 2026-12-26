// The wireframe kit's own icons: its elements in the library, the devices a
// screen can be and the buttons round a prototype.
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const ELEMENT_ICONS = {
  stack: (
    <IconPlaceholder
      lucide="Rows3Icon"
      tabler="IconListDetails"
      hugeicons="LeftToRightListBulletIcon"
      phosphor="RowsIcon"
      remixicon="RiListCheck2"
      aria-hidden
    />
  ),
  row: (
    <IconPlaceholder
      lucide="Columns3Icon"
      tabler="IconColumns3"
      hugeicons="LayoutThreeColumnIcon"
      phosphor="ColumnsIcon"
      remixicon="RiLayoutColumnLine"
      aria-hidden
    />
  ),
  card: (
    <IconPlaceholder
      lucide="CreditCardIcon"
      tabler="IconCards"
      hugeicons="CreditCardIcon"
      phosphor="CardsIcon"
      remixicon="RiLayoutLine"
      aria-hidden
    />
  ),
  separator: (
    <IconPlaceholder
      lucide="MinusIcon"
      tabler="IconSeparatorHorizontal"
      hugeicons="MinusSignIcon"
      phosphor="MinusIcon"
      remixicon="RiSubtractLine"
      aria-hidden
    />
  ),
  spacer: (
    <IconPlaceholder
      lucide="UnfoldVerticalIcon"
      tabler="IconSpacingVertical"
      hugeicons="ArrowExpandIcon"
      phosphor="ArrowsVerticalIcon"
      remixicon="RiExpandUpDownLine"
      aria-hidden
    />
  ),
  heading: (
    <IconPlaceholder
      lucide="HeadingIcon"
      tabler="IconHeading"
      hugeicons="HeadingIcon"
      phosphor="TextHIcon"
      remixicon="RiHeading"
      aria-hidden
    />
  ),
  text: (
    <IconPlaceholder
      lucide="TextIcon"
      tabler="IconAlignLeft"
      hugeicons="TextAlignLeftIcon"
      phosphor="TextAlignLeftIcon"
      remixicon="RiAlignLeft"
      aria-hidden
    />
  ),
  item: (
    <IconPlaceholder
      lucide="ListIcon"
      tabler="IconList"
      hugeicons="ListViewIcon"
      phosphor="ListIcon"
      remixicon="RiListUnordered"
      aria-hidden
    />
  ),
  total: (
    <IconPlaceholder
      lucide="ReceiptTextIcon"
      tabler="IconReceipt2"
      hugeicons="Invoice01Icon"
      phosphor="ReceiptIcon"
      remixicon="RiBillLine"
      aria-hidden
    />
  ),
  person: (
    <IconPlaceholder
      lucide="CircleUserIcon"
      tabler="IconUserCircle"
      hugeicons="UserCircleIcon"
      phosphor="UserCircleIcon"
      remixicon="RiAccountCircleLine"
      aria-hidden
    />
  ),
  badge: (
    <IconPlaceholder
      lucide="TagIcon"
      tabler="IconTag"
      hugeicons="Tag01Icon"
      phosphor="TagIcon"
      remixicon="RiPriceTag3Line"
      aria-hidden
    />
  ),
  image: (
    <IconPlaceholder
      lucide="ImageIcon"
      tabler="IconPhoto"
      hugeicons="Image01Icon"
      phosphor="ImageIcon"
      remixicon="RiImageLine"
      aria-hidden
    />
  ),
  alert: (
    <IconPlaceholder
      lucide="CircleAlertIcon"
      tabler="IconAlertCircle"
      hugeicons="AlertCircleIcon"
      phosphor="WarningCircleIcon"
      remixicon="RiErrorWarningLine"
      aria-hidden
    />
  ),
  table: (
    <IconPlaceholder
      lucide="TableIcon"
      tabler="IconTable"
      hugeicons="TableIcon"
      phosphor="TableIcon"
      remixicon="RiTableLine"
      aria-hidden
    />
  ),
  progress: (
    <IconPlaceholder
      lucide="LoaderIcon"
      tabler="IconProgress"
      hugeicons="Loading03Icon"
      phosphor="CircleNotchIcon"
      remixicon="RiLoader4Line"
      aria-hidden
    />
  ),
  placeholder: (
    <IconPlaceholder
      lucide="SquareDashedIcon"
      tabler="IconSquareDashed"
      hugeicons="DashedLine01Icon"
      phosphor="SelectionIcon"
      remixicon="RiCheckboxBlankLine"
      aria-hidden
    />
  ),
  button: (
    <IconPlaceholder
      lucide="MousePointerClickIcon"
      tabler="IconHandClick"
      hugeicons="CursorPointer02Icon"
      phosphor="CursorClickIcon"
      remixicon="RiCursorLine"
      aria-hidden
    />
  ),
  input: (
    <IconPlaceholder
      lucide="TextCursorInputIcon"
      tabler="IconForms"
      hugeicons="TextSelectionIcon"
      phosphor="TextboxIcon"
      remixicon="RiInputField"
      aria-hidden
    />
  ),
  select: (
    <IconPlaceholder
      lucide="ChevronsUpDownIcon"
      tabler="IconSelector"
      hugeicons="UnfoldMoreIcon"
      phosphor="CaretUpDownIcon"
      remixicon="RiExpandUpDownLine"
      aria-hidden
    />
  ),
  checkbox: (
    <IconPlaceholder
      lucide="SquareCheckIcon"
      tabler="IconSquareCheck"
      hugeicons="CheckmarkSquare02Icon"
      phosphor="CheckSquareIcon"
      remixicon="RiCheckboxLine"
      aria-hidden
    />
  ),
  switch: (
    <IconPlaceholder
      lucide="ToggleRightIcon"
      tabler="IconToggleRight"
      hugeicons="ToggleOnIcon"
      phosphor="ToggleRightIcon"
      remixicon="RiToggleLine"
      aria-hidden
    />
  ),
  tabs: (
    <IconPlaceholder
      lucide="RectangleHorizontalIcon"
      tabler="IconRectangle"
      hugeicons="RectangularIcon"
      phosphor="RectangleIcon"
      remixicon="RiRectangleLine"
      aria-hidden
    />
  ),
  "top-bar": (
    <IconPlaceholder
      lucide="PanelTopIcon"
      tabler="IconLayoutNavbar"
      hugeicons="LayoutTopIcon"
      phosphor="SquareSplitVerticalIcon"
      remixicon="RiLayoutTopLine"
      aria-hidden
    />
  ),
  "bottom-nav": (
    <IconPlaceholder
      lucide="PanelBottomIcon"
      tabler="IconLayoutBottombar"
      hugeicons="LayoutBottomIcon"
      phosphor="SquareSplitVerticalIcon"
      remixicon="RiLayoutBottomLine"
      aria-hidden
    />
  ),
}

const WIREFRAME_ICONS = {
  screen: (
    <IconPlaceholder
      lucide="AppWindowIcon"
      tabler="IconAppWindow"
      hugeicons="BrowserIcon"
      phosphor="AppWindowIcon"
      remixicon="RiWindowLine"
      aria-hidden
    />
  ),
  phone: (
    <IconPlaceholder
      lucide="SmartphoneIcon"
      tabler="IconDeviceMobile"
      hugeicons="SmartPhone01Icon"
      phosphor="DeviceMobileIcon"
      remixicon="RiSmartphoneLine"
      aria-hidden
    />
  ),
  tablet: (
    <IconPlaceholder
      lucide="TabletIcon"
      tabler="IconDeviceTablet"
      hugeicons="Tablet01Icon"
      phosphor="DeviceTabletIcon"
      remixicon="RiTabletLine"
      aria-hidden
    />
  ),
  browser: (
    <IconPlaceholder
      lucide="AppWindowIcon"
      tabler="IconBrowser"
      hugeicons="BrowserIcon"
      phosphor="BrowserIcon"
      remixicon="RiWindowLine"
      aria-hidden
    />
  ),
  link: (
    <IconPlaceholder
      lucide="LinkIcon"
      tabler="IconLink"
      hugeicons="Link01Icon"
      phosphor="LinkIcon"
      remixicon="RiLinkM"
      aria-hidden
    />
  ),
  greyscale: (
    <IconPlaceholder
      lucide="ContrastIcon"
      tabler="IconContrast"
      hugeicons="ContrastIcon"
      phosphor="CircleHalfIcon"
      remixicon="RiContrastLine"
      aria-hidden
    />
  ),
  jsx: (
    <IconPlaceholder
      lucide="CodeXmlIcon"
      tabler="IconCode"
      hugeicons="SourceCodeIcon"
      phosphor="CodeIcon"
      remixicon="RiCodeSSlashLine"
      aria-hidden
    />
  ),
  html: (
    <IconPlaceholder
      lucide="FileCode2Icon"
      tabler="IconFileCode"
      hugeicons="FileScriptIcon"
      phosphor="FileCodeIcon"
      remixicon="RiHtml5Line"
      aria-hidden
    />
  ),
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
  restart: (
    <IconPlaceholder
      lucide="RotateCcwIcon"
      tabler="IconRotate"
      hugeicons="Rotate01Icon"
      phosphor="ArrowCounterClockwiseIcon"
      remixicon="RiRestartLine"
      aria-hidden
    />
  ),
  up: (
    <IconPlaceholder
      lucide="ChevronUpIcon"
      tabler="IconChevronUp"
      hugeicons="ArrowUp01Icon"
      phosphor="CaretUpIcon"
      remixicon="RiArrowUpSLine"
      aria-hidden
    />
  ),
  down: (
    <IconPlaceholder
      lucide="ChevronDownIcon"
      tabler="IconChevronDown"
      hugeicons="ArrowDown01Icon"
      phosphor="CaretDownIcon"
      remixicon="RiArrowDownSLine"
      aria-hidden
    />
  ),
}

export { ELEMENT_ICONS, WIREFRAME_ICONS }
