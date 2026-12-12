import { ComponentPreviewTabs } from "@/components/component-preview-tabs"
import { NativeExampleSource } from "@/components/native-component-source"
import { NativePreviewFrame } from "@/components/native-preview-frame"

type PreviewProps = { name?: string; src?: string; title: string }

function Capture({ src, title }: PreviewProps) {
  return src ? (
    <img
      src={src}
      alt={`${title} on iOS`}
      width={430}
      height={724}
      loading="lazy"
      className="mx-auto h-auto w-full max-w-[280px] rounded-3xl shadow-surface-3"
    />
  ) : (
    <output className="text-center text-sm text-muted-foreground">
      Preview unavailable. See the example code below.
    </output>
  )
}

export function NativePreview({ name, src, title }: PreviewProps) {
  const fallback = <Capture src={src} title={title} />
  if (!name)
    return (
      <figure className="not-typeset overflow-hidden rounded-xl border bg-background p-6">
        {fallback}
      </figure>
    )
  return (
    <ComponentPreviewTabs
      previewClassName="h-auto p-0"
      component={
        <NativePreviewFrame name={name} title={title} fallback={fallback} />
      }
      source={
        <div>
          <p className="px-4 pt-4 text-sm font-medium">
            {title} examples for React Native
          </p>
          <NativeExampleSource name={name} />
        </div>
      }
    />
  )
}
