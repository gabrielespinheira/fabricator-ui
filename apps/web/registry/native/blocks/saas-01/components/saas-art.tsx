import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Image, View } from "react-native"
import { SvgUri } from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { type SaasVideo } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-video-data"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Text } from "@/registry/native/ui/text"

/** Where the sample's pictures are. Put your own site's address here. */
const MEDIA_ORIGIN = "https://fabricator.sharphaw.com"

/** A picture's whole address: an app has no page for `/media/…` to start at. */
export function getMediaUrl(path: string) {
  return path.startsWith("/") ? `${MEDIA_ORIGIN}${path}` : path
}

/** A picture that fills its frame, over the muted fill until it loads. */
export function SaasPicture({
  src,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & { src?: string }) {
  const uri = src && getMediaUrl(src)
  return (
    <View
      className={cn("relative overflow-hidden bg-muted", className)}
      {...props}
    >
      {uri ? (
        // A drawing has no pixels for Image to load.
        uri.endsWith(".svg") ? (
          <View className="absolute inset-0">
            <SvgUri uri={uri} width="100%" height="100%" />
          </View>
        ) : (
          <Image
            source={{ uri }}
            alt=""
            resizeMode="cover"
            className="absolute inset-0 size-full"
          />
        )
      ) : null}
      {children}
    </View>
  )
}

/** Says a picture plays. White on a scrim, as it sits on any picture. */
export function SaasPlayBadge() {
  const size = parseNumber(useCSSVariable("--density-icon-20"), 20)
  return (
    <View className="absolute inset-0 items-center justify-center">
      <View className="size-(--density-40) items-center justify-center rounded-full bg-black/50">
        <IconProvider size={size} color="#ffffff">
          {saasIcons.play}
        </IconProvider>
      </View>
    </View>
  )
}

/** A video's picture with its length, for lists. */
export function SaasVideoThumbnail({
  video,
  className,
}: {
  video: SaasVideo
  className?: string
}) {
  return (
    <SaasPicture
      src={video.image}
      aria-hidden
      className={cn("aspect-video rounded-(--radius-control)", className)}
    >
      <SaasPlayBadge />
      <View className="absolute end-(--density-6) bottom-(--density-6) rounded-(--radius-mark) bg-black/65 px-(--density-4)">
        <Text variant="sm" weight="medium" tabular className="text-white">
          {video.length}
        </Text>
      </View>
    </SaasPicture>
  )
}
