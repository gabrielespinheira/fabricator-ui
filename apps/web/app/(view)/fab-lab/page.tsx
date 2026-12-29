import { Suspense } from "react"

import { Lab } from "./lab"

export default function Page() {
  return (
    <Suspense>
      <Lab />
    </Suspense>
  )
}
