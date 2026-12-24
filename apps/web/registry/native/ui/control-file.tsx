// An image and a file. The app picks with a library of its choice, so `onPick`
// opens its picker; with `onUpload` the row shows the upload, its failure and a
// way to try again.
import * as React from "react"
import { FileIcon, ImageIcon, XIcon } from "@fabricator-ui/icons-react-native"
import { Image, Pressable, View } from "react-native"

import {
  type ControlValueProps,
  useControl,
} from "@/registry/fabricator/shared/hooks/use-controls"
import {
  formatControlBytes,
  getFileNameFromUrl,
} from "@/registry/fabricator/shared/lib/controls-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useMarkIcon } from "@/registry/native/lib/icon-stroke"
import { LabelSpinner } from "@/registry/native/lib/loading-label"
import {
  ControlField,
  type ControlRowOptions,
  renderInRow,
} from "@/registry/native/ui/control"
import { ControlUnit } from "@/registry/native/ui/control-text"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** What a picker answers with, as expo-document-picker's assets are. */
type ControlPickedFile = {
  uri: string
  name: string
  size?: number
  type?: string
}

type UploadState =
  | { status: "idle" }
  | { status: "uploading"; file: ControlPickedFile }
  | { status: "failed"; file: ControlPickedFile }

/** One upload at a time: a newer file wins over one still on its way. */
function useControlUpload(
  onUpload: ((file: ControlPickedFile) => Promise<string>) | undefined,
  onStored: (url: string, file: ControlPickedFile) => void
) {
  const [state, setState] = React.useState<UploadState>({ status: "idle" })
  const latest = React.useRef(0)
  React.useEffect(
    () => () => {
      latest.current = -1
    },
    []
  )
  const upload = async (file: ControlPickedFile) => {
    if (!onUpload) {
      onStored(file.uri, file)
      return
    }
    latest.current += 1
    const turn = latest.current
    setState({ status: "uploading", file })
    try {
      const url = await onUpload(file)
      if (turn !== latest.current) return
      setState({ status: "idle" })
      onStored(url, file)
    } catch {
      if (turn === latest.current) setState({ status: "failed", file })
    }
  }
  return { state, upload, dismiss: () => setState({ status: "idle" }) }
}

function ControlClear({
  label,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  label: string
}) {
  const icon = useMarkIcon()
  return (
    <Pressable
      data-slot="control-clear"
      role="button"
      accessibilityLabel={label}
      hitSlop={8}
      className="cn-control-clear shrink-0 items-center justify-center active:bg-active"
      {...props}
    >
      <TextStyle className="cn-control-unit-text">
        <XIcon size={icon.size} strokeWidth={icon.strokeWidth} />
      </TextStyle>
    </Pressable>
  )
}

type FilePickerProps = {
  control: Pick<
    ReturnType<typeof useControl>,
    "label" | "variant" | "isDisabled" | "isReadOnly" | "isInvalid" | "isMixed"
  >
  placeholder: string
  name: string | undefined
  detail?: string
  mark: React.ReactNode
  upload: ReturnType<typeof useControlUpload>
  onPick: (() => Promise<ControlPickedFile | null | undefined>) | undefined
  onClear: () => void
}

function FilePicker({
  control,
  placeholder,
  name,
  detail,
  mark,
  upload: { state, upload, dismiss },
  onPick,
  onClear,
}: FilePickerProps) {
  const feedback = useFeedback()
  const icon = useMarkIcon()
  const canEdit = !control.isDisabled && !control.isReadOnly
  const isUploading = state.status === "uploading"
  const hasFailed = state.status === "failed"
  const text = isUploading
    ? state.file.name
    : hasFailed
      ? "Upload failed"
      : control.isMixed
        ? "Mixed"
        : (name ?? placeholder)
  const pick = async () => {
    feedback("tick")
    // A picker someone closes, or one that throws, leaves the value alone.
    const file = await onPick?.().catch(() => null)
    if (file) await upload(file)
  }
  return (
    <ControlField
      data-slot="control-file"
      variant={control.variant}
      isDisabled={control.isDisabled}
      isInvalid={control.isInvalid || hasFailed}
      className="cn-control-file"
    >
      <Pressable
        data-slot="control-file-trigger"
        role="button"
        accessibilityLabel={control.label ?? placeholder}
        accessibilityValue={{ text }}
        aria-busy={isUploading}
        disabled={!canEdit || isUploading || !onPick}
        className="cn-control-file-trigger min-w-0 flex-1 flex-row items-center self-stretch"
        onPress={() => void pick()}
      >
        {/* The spinner takes the mark's place in the mark's own room. */}
        <View
          data-slot="control-file-mark"
          className="shrink-0 items-center justify-center"
        >
          <View className={isUploading ? "opacity-0" : undefined}>{mark}</View>
          {isUploading ? <LabelSpinner size={icon.size} /> : null}
        </View>
        <Text
          data-empty={!name && !isUploading && !hasFailed}
          data-failed={hasFailed}
          numberOfLines={1}
          accessibilityLiveRegion="polite"
          className="cn-control-trigger-text min-w-0 flex-1"
        >
          {text}
        </Text>
        {detail && !isUploading && !hasFailed ? (
          <ControlUnit>{detail}</ControlUnit>
        ) : null}
      </Pressable>
      {hasFailed ? (
        <Pressable
          data-slot="control-retry"
          role="button"
          hitSlop={8}
          className="cn-control-retry shrink-0 justify-center active:bg-active"
          onPress={() => void upload(state.file)}
        >
          <Text className="cn-control-retry-text">Retry</Text>
        </Pressable>
      ) : null}
      {canEdit && (name || hasFailed) && !isUploading ? (
        <ControlClear
          label={hasFailed ? "Dismiss" : `Remove ${name}`}
          onPress={hasFailed ? dismiss : onClear}
        />
      ) : null}
    </ControlField>
  )
}

type PickProps = {
  /** Opens the app's own picker and answers with what was picked. */
  onPick?: () => Promise<ControlPickedFile | null | undefined>
  /** Stores a picked file and returns its address. */
  onUpload?: (file: ControlPickedFile) => Promise<string>
  /** Kept so code moves across: the app's picker filters by itself. */
  accept?: string
  placeholder?: string
}

type ControlImageProps = ControlValueProps<string | null> &
  ControlRowOptions &
  PickProps

function ControlImage(props: ControlImageProps) {
  return renderInRow(ImageField, props)
}

function ImageField({
  onPick,
  onUpload,
  accept: _accept,
  placeholder = "Add image",
  ...props
}: Omit<ControlImageProps, keyof ControlRowOptions>) {
  const control = useControl<string | null>(props)
  const upload = useControlUpload(onUpload, (url) => control.choose(url))
  const src = control.value ?? undefined
  return (
    <FilePicker
      control={control}
      placeholder={placeholder}
      name={src && getFileNameFromUrl(src)}
      mark={
        src ? (
          <Image
            source={{ uri: src }}
            accessible={false}
            resizeMode="cover"
            className="cn-control-image-thumb shrink-0"
          />
        ) : (
          <FileMark icon={ImageIcon} />
        )
      }
      upload={upload}
      onPick={onPick}
      onClear={() => control.choose(null)}
    />
  )
}

function FileMark({ icon: Icon }: { icon: typeof FileIcon }) {
  const { size, strokeWidth } = useMarkIcon()
  return (
    <TextStyle className="cn-control-unit-text">
      <Icon size={size} strokeWidth={strokeWidth} />
    </TextStyle>
  )
}

type ControlFileValue = { name: string; size: number; url: string }

type ControlFileProps = ControlValueProps<ControlFileValue | null> &
  ControlRowOptions &
  PickProps

function ControlFile(props: ControlFileProps) {
  return renderInRow(FileField, props)
}

function FileField({
  onPick,
  onUpload,
  accept: _accept,
  placeholder = "Add file",
  ...props
}: Omit<ControlFileProps, keyof ControlRowOptions>) {
  const control = useControl<ControlFileValue | null>(props)
  const upload = useControlUpload(onUpload, (url, file) =>
    control.choose({ name: file.name, size: file.size ?? 0, url })
  )
  return (
    <FilePicker
      control={control}
      placeholder={placeholder}
      name={control.value?.name}
      detail={
        control.value ? formatControlBytes(control.value.size) : undefined
      }
      mark={<FileMark icon={FileIcon} />}
      upload={upload}
      onPick={onPick}
      onClear={() => control.choose(null)}
    />
  )
}

export {
  ControlClear,
  ControlFile,
  ControlImage,
  type ControlFileProps,
  type ControlFileValue,
  type ControlImageProps,
  type ControlPickedFile,
}
