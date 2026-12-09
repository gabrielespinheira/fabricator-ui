import { Card, CardContent, CardHeader } from "@/styles/radix-nova/ui/card"
import { Skeleton } from "@/styles/radix-nova/ui/skeleton"

export function SkeletonLoadingRegion() {
  return (
    <Card aria-busy="true" inert className="w-full max-w-xs">
      <p role="status" className="sr-only">
        Loading the invoice
      </p>
      <CardHeader>
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </CardHeader>
      <CardContent>
        <Skeleton className="aspect-video w-full" />
      </CardContent>
    </Card>
  )
}
