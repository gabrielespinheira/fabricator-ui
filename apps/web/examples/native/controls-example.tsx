import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ItalicIcon,
  MoonIcon,
  SparklesIcon,
  SunIcon,
  UnderlineIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  Control,
  ControlAlignment,
  ControlAngle,
  ControlBoolean,
  ControlButton,
  ControlCheckbox,
  ControlColor,
  ControlCombobox,
  ControlCorners,
  ControlEasing,
  ControlFile,
  ControlFill,
  ControlGradient,
  ControlGroup,
  ControlImage,
  ControlList,
  ControlNumber,
  ControlObject,
  ControlPoint,
  ControlRange,
  Controls,
  ControlsActions,
  ControlsCopy,
  ControlSegmented,
  ControlSelect,
  ControlsEmpty,
  ControlSeparator,
  ControlsFooter,
  ControlsHeader,
  ControlSides,
  ControlSize,
  ControlSlider,
  ControlSpring,
  ControlsReset,
  ControlsSearch,
  type ControlsStore,
  ControlsTitle,
  ControlSwitch,
  ControlText,
  ControlTextarea,
  ControlTransition,
  ControlValue,
  ControlVariable,
  ControlVector,
  MIXED,
  useControlsStore,
  useControlValues,
} from "@/registry/native/ui/controls"
import { Text } from "@/registry/native/ui/text"

type Shadow = { color: string; x: number; y: number; blur: number }

const BUTTON = {
  label: "Start free trial",
  width: 220 as number | "hug" | "fill",
  padding: { top: 14, right: 24, bottom: 14, left: 24 },
  radius: { topLeft: 14, topRight: 14, bottomRight: 14, bottomLeft: 14 },
  opacity: 100,
  fill: "#4f46e5" as string | null,
  shadow: { color: "#4f46e5", x: 0, y: 10, blur: 24 } as Shadow | null,
  color: "#ffffff" as string | null,
  weight: "600",
  size: 16,
  align: "center",
  isUppercase: false,
}

const PANEL =
  "corner-curve w-full rounded-xl border border-border bg-card md:max-w-sm"

const ALIGNMENTS = [
  { value: "left", label: "Left", icon: <AlignLeftIcon /> },
  { value: "center", label: "Center", icon: <AlignCenterIcon /> },
  { value: "right", label: "Right", icon: <AlignRightIcon /> },
]

const WEIGHTS = [
  { value: "400", label: "Regular" },
  { value: "500", label: "Medium" },
  { value: "600", label: "Semibold" },
  { value: "700", label: "Bold" },
]

function ButtonPreview({ store }: { store: ControlsStore<typeof BUTTON> }) {
  const { padding, radius, shadow, ...style } = useControlValues(store)
  return (
    <View className="h-44 w-full items-center justify-center rounded-xl bg-muted/40 md:max-w-sm">
      <View
        className="max-w-full"
        style={{
          width:
            style.width === "hug"
              ? undefined
              : style.width === "fill"
                ? "100%"
                : style.width,
          paddingTop: padding.top,
          paddingRight: padding.right,
          paddingBottom: padding.bottom,
          paddingLeft: padding.left,
          borderTopLeftRadius: radius.topLeft,
          borderTopRightRadius: radius.topRight,
          borderBottomRightRadius: radius.bottomRight,
          borderBottomLeftRadius: radius.bottomLeft,
          opacity: style.opacity / 100,
          backgroundColor: style.fill ?? undefined,
          boxShadow: shadow
            ? `${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.color}`
            : undefined,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            color: style.color ?? undefined,
            fontSize: style.size,
            fontWeight: style.weight as "600",
            textAlign: style.align as "center",
            textTransform: style.isUppercase ? "uppercase" : "none",
          }}
        >
          {style.label}
        </Text>
      </View>
    </View>
  )
}

function ControlsExample() {
  return (
    <ExampleWrapper>
      <ButtonStyler />
      <Numbers />
      <Choices />
      <ColorAndMotion />
      <ObjectsAndLists />
      <States />
      <Outline />
    </ExampleWrapper>
  )
}

function ButtonStyler() {
  const store = useControlsStore(BUTTON)
  return (
    <Example title="Panel" framed={false}>
      <ButtonPreview store={store} />
      <Controls store={store} className={PANEL}>
        <ControlsHeader>
          <ControlsTitle>Button</ControlsTitle>
          <ControlsActions>
            <ControlsReset>Reset</ControlsReset>
          </ControlsActions>
        </ControlsHeader>
        <ControlsSearch placeholder="Search settings" />
        <ControlGroup title="Layout">
          <ControlSize name="width" label="Width" min={80} max={320} />
          <ControlSides name="padding" label="Padding" max={64} />
          <ControlCorners name="radius" label="Radius" max={64} />
        </ControlGroup>
        <ControlGroup title="Style" collapsible>
          <ControlColor name="fill" label="Fill" clearable />
          <ControlNumber
            name="opacity"
            label="Opacity"
            min={0}
            max={100}
            unit="%"
            slider
          />
          <ControlObject<Shadow>
            name="shadow"
            label="Shadow"
            icon={<SparklesIcon />}
            summary={({ x, y, blur }) => `${x}, ${y}, ${blur}`}
            createValue={() => ({ color: "#000000", x: 0, y: 8, blur: 16 })}
          >
            <ControlColor name="color" label="Color" />
            <Control label="Offset" names={["x", "y"]}>
              <ControlNumber name="x" prefix="X" />
              <ControlNumber name="y" prefix="Y" />
            </Control>
            <ControlNumber name="blur" label="Blur" min={0} max={80} slider />
          </ControlObject>
        </ControlGroup>
        <ControlGroup title="Text" collapsible>
          <ControlText name="label" label="Label" />
          <ControlColor name="color" label="Color" />
          <Control label="Font" names={["weight", "size"]}>
            <ControlSelect
              name="weight"
              aria-label="Weight"
              options={WEIGHTS}
            />
            <ControlNumber
              name="size"
              aria-label="Size"
              min={10}
              max={32}
              steppers="stacked"
            />
          </Control>
          <ControlSegmented name="align" label="Align" options={ALIGNMENTS} />
          <ControlBoolean name="isUppercase" label="Uppercase" />
        </ControlGroup>
        <ControlsEmpty />
        <ControlsFooter>
          <ControlsCopy />
        </ControlsFooter>
      </Controls>
    </Example>
  )
}

function Numbers() {
  return (
    <Example title="Numbers" framed={false}>
      <Controls
        className={PANEL}
        defaultValues={{
          radius: 12,
          columns: 3,
          blur: 24,
          scale: 1.2,
          zoom: [25, 75] as [number, number],
          rotation: 45,
          offset: { x: 0, y: 8 },
          position: { x: 50, y: 25 },
          anchor: { x: "center", y: "start" },
        }}
      >
        <ControlNumber name="radius" label="Radius" min={0} max={64} />
        <ControlNumber
          name="columns"
          label="Columns"
          min={1}
          max={12}
          steppers="split"
        />
        <ControlNumber
          name="blur"
          label="Blur"
          min={0}
          max={80}
          unit="px"
          slider
        />
        <ControlSlider name="scale" label="Scale" min={1} max={2} step={0.05} />
        <ControlRange name="zoom" label="Zoom" min={0} max={100} />
        <ControlAngle name="rotation" label="Rotation" />
        <ControlVector name="offset" label="Offset" />
        <ControlPoint name="position" label="Position" />
        <ControlAlignment name="anchor" label="Anchor" />
      </Controls>
    </Example>
  )
}

function Choices() {
  return (
    <Example title="Text and choices" framed={false}>
      <Controls
        className={PANEL}
        defaultValues={{
          title: "Fabricator UI",
          domain: "fabricator",
          notes: "",
          theme: "light",
          styles: ["bold"],
          isPinned: true,
          isLooping: true,
          hasGrid: false,
          font: "inter",
          zone: "utc",
        }}
      >
        <ControlText name="title" label="Title" placeholder="Untitled" />
        <ControlText name="domain" label="Domain" suffix=".app" />
        <ControlTextarea
          name="notes"
          label="Notes"
          placeholder="What this section is for"
        />
        <ControlSeparator />
        <ControlSegmented
          name="theme"
          label="Theme"
          options={[
            { value: "light", label: "Light", icon: <SunIcon /> },
            { value: "dark", label: "Dark", icon: <MoonIcon /> },
          ]}
        />
        <ControlSegmented
          multiple
          name="styles"
          label="Style"
          options={[
            { value: "bold", label: "Bold", icon: <BoldIcon /> },
            { value: "italic", label: "Italic", icon: <ItalicIcon /> },
            { value: "underline", label: "Underline", icon: <UnderlineIcon /> },
          ]}
        />
        <ControlBoolean name="isPinned" label="Pinned" />
        <ControlSwitch name="isLooping" label="Loop" />
        <ControlCheckbox name="hasGrid" label="Grid" />
        <ControlSelect
          name="font"
          label="Font"
          options={[
            { value: "inter", label: "Inter" },
            { value: "geist", label: "Geist" },
            { value: "newsreader", label: "Newsreader" },
          ]}
        />
        <ControlCombobox
          name="zone"
          label="Time zone"
          options={[
            { value: "utc", label: "UTC" },
            { value: "lisbon", label: "Lisbon" },
            { value: "new-york", label: "New York" },
            { value: "tokyo", label: "Tokyo" },
          ]}
        />
      </Controls>
    </Example>
  )
}

function ColorAndMotion() {
  return (
    <Example title="Color and motion" framed={false}>
      <Controls
        className={PANEL}
        defaultValues={{
          accent: "#2563eb" as string | null,
          glow: "#db277766" as string | null,
          sheen: {
            type: "linear",
            angle: 135,
            stops: [
              { color: "#4f46e5", position: 0 },
              { color: "#db2777", position: 60 },
              { color: "#f59e0b", position: 100 },
            ],
          },
          halo: {
            type: "conic",
            angle: 0,
            stops: [
              { color: "#22d3ee", position: 0 },
              { color: "#4f46e5", position: 50 },
              { color: "#22d3ee", position: 100 },
            ],
          },
          background: null,
          ease: [0.34, 1.56, 0.64, 1],
          spring: { stiffness: 260, damping: 14, mass: 1 },
          enter: {
            type: "ease",
            ease: [0.22, 1, 0.36, 1],
            duration: 0.4,
            delay: 0,
          },
        }}
      >
        <ControlColor name="accent" label="Accent" />
        <ControlColor name="glow" label="Glow" clearable />
        <ControlGradient name="sheen" label="Sheen" />
        <ControlGradient name="halo" label="Halo" />
        <ControlFill name="background" label="Background" clearable />
        <ControlSeparator />
        <ControlEasing name="ease" label="Easing" />
        <ControlSpring name="spring" label="Spring" />
        <ControlTransition name="enter" label="Enter" />
      </Controls>
    </Example>
  )
}

type Effect = { type: string; radius: number; isVisible: boolean }

const SPACES = [
  { name: "space-2", label: "Space 2", value: 8 },
  { name: "space-4", label: "Space 4", value: 16 },
  { name: "space-6", label: "Space 6", value: 24 },
]

// These two stand in for expo-image-picker and expo-document-picker, which are
// the app's.
function pickImage() {
  return Promise.resolve({
    name: "lakeside.jpg",
    uri: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=800&auto=format&fit=crop&q=80",
  })
}

function pickDocument() {
  return Promise.resolve({
    name: "launch-notes.pdf",
    uri: "https://fabricator.sharphaw.com/launch-notes.pdf",
    size: 248_000,
  })
}

function ObjectsAndLists() {
  return (
    <Example title="Objects, lists and files" framed={false}>
      <Controls
        className={PANEL}
        defaultValues={{
          border: null as { color: string; width: number } | null,
          gap: { variable: "space-4" } as number | { variable: string },
          effects: [
            { type: "Drop shadow", radius: 24, isVisible: true },
            { type: "Background blur", radius: 12, isVisible: true },
            { type: "Noise", radius: 4, isVisible: false },
          ] as Effect[],
          cover: null,
          notes: null,
        }}
      >
        <ControlObject
          name="border"
          label="Border"
          createValue={() => ({ color: "#2563eb", width: 1 })}
        >
          <ControlColor name="color" label="Color" />
          <ControlNumber name="width" label="Width" min={0} max={16} />
        </ControlObject>
        <ControlVariable name="gap" label="Gap" variables={SPACES}>
          <ControlNumber name="gap" min={0} max={96} />
        </ControlVariable>
        <ControlList<Effect>
          name="effects"
          label="Effects"
          itemName="Effect"
          max={5}
          getItemLabel={(effect) => effect.type}
          createItem={() => ({
            type: "Layer blur",
            radius: 8,
            isVisible: true,
          })}
        >
          <ControlSelect
            name="type"
            label="Type"
            options={["Drop shadow", "Background blur", "Layer blur", "Noise"]}
          />
          <ControlNumber name="radius" label="Radius" min={0} max={64} slider />
          <ControlSwitch name="isVisible" label="Visible" />
        </ControlList>
        <ControlImage name="cover" label="Cover" onPick={pickImage} />
        <ControlFile name="notes" label="Notes" onPick={pickDocument} />
      </Controls>
    </Example>
  )
}

function States() {
  return (
    <Example title="Mixed and states" framed={false}>
      <Controls
        className={PANEL}
        defaultValues={{
          width: MIXED as number | typeof MIXED,
          fill: MIXED as string | typeof MIXED,
          align: MIXED as string | typeof MIXED,
          url: "fabricator",
          layer: "Frame 12",
        }}
      >
        <ControlNumber name="width" label="Width" />
        <ControlColor name="fill" label="Fill" />
        <ControlSegmented name="align" label="Align" options={ALIGNMENTS} />
        <ControlText
          name="url"
          label="Link"
          type="url"
          error="Enter a full address, with https://"
        />
        <ControlText
          name="layer"
          label="Layer"
          disabled
          description="Locked by its component"
        />
        <ControlValue label="Frame rate" history={[58, 60, 59, 41, 57, 60, 60]}>
          60 fps
        </ControlValue>
        <ControlButton label="Actions">Replay</ControlButton>
      </Controls>
    </Example>
  )
}

const OUTLINE = { title: "Hero", width: 720, theme: "light" }

function Outline() {
  return (
    <Example title="Outline" framed={false}>
      <Controls variant="outline" className={PANEL} defaultValues={OUTLINE}>
        <ControlText name="title" label="Title" />
        <ControlNumber name="width" label="Width" min={0} unit="px" />
        <ControlSelect
          name="theme"
          label="Theme"
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </Controls>
      <Controls variant="filled" className={PANEL} defaultValues={OUTLINE}>
        <ControlText name="title" label="Title" layout="stacked" />
        <ControlNumber name="width" label="Width" min={0} unit="px" />
      </Controls>
    </Example>
  )
}

export { ControlsExample }
