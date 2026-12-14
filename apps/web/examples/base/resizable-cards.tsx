import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/styles/base-fabricator/ui/resizable"

export default function ResizableCards() {
  return (
    <ResizablePanelGroup orientation="horizontal" className="h-72 max-w-xl">
      <ResizablePanel defaultSize="40%" minSize="30%" className="p-1">
        <Card className="h-full">
          <CardHeader>
            <CardTitle>Inbox</CardTitle>
            <CardDescription>12 unread</CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            Mara Lindqvist, Q3 invoice
          </CardContent>
        </Card>
      </ResizablePanel>
      <ResizableHandle variant="gutter" withHandle />
      <ResizablePanel defaultSize="60%" minSize="30%" className="p-1">
        <Card className="h-full">
          <CardHeader>
            <CardTitle>Q3 invoice</CardTitle>
            <CardDescription>From Mara Lindqvist</CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            Payment is due on the 30th.
          </CardContent>
        </Card>
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
