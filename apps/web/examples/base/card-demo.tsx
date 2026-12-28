import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import { Input } from "@/styles/base-fabricator/ui/input"
import { Label } from "@/styles/base-fabricator/ui/label"

export default function CardDemo() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription className="@max-xs/card-header:col-span-full">
          Use your email and password.
        </CardDescription>
        <CardAction className="@max-xs/card-header:row-span-1 @max-xs/card-header:row-start-1">
          <Button variant="link">Sign up</Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <form>
          <div className="flex flex-col gap-(--density-gap-24)">
            <div className="grid gap-(--density-gap-8)">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                required
              />
            </div>
            <div className="grid gap-(--density-gap-8)">
              <div className="flex flex-wrap items-baseline justify-between gap-x-(--density-gap-12) gap-y-(--density-gap-4)">
                <Label htmlFor="password">Password</Label>
                <a
                  href="#"
                  className="text-(length:--type-sm-size) leading-(--type-sm-leading) underline-offset-4 hover:underline"
                >
                  Forgot password?
                </a>
              </div>
              <Input id="password" type="password" required />
            </div>
          </div>
        </form>
      </CardContent>
      <CardFooter className="flex-col gap-(--density-gap-8)">
        <Button type="submit" className="w-full">
          Sign in
        </Button>
        <Button variant="outline" className="w-full">
          Sign in with Google
        </Button>
      </CardFooter>
    </Card>
  )
}
