import { Scroll } from "@/registry/bases/__base__/ui/scroll-area"

import { Counted, mountFixture } from "./mount"

mountFixture({
  nested: () => (
    <Scroll page smooth>
      <Scroll fade smooth className="h-64" id="panel">
        <Counted>
          <div className="h-12 overflow-auto" id="nested">
            <div className="h-96" />
          </div>
          <div className="h-screen" />
        </Counted>
      </Scroll>
      <div id="body" className="h-screen">
        <div data-scroll-native id="editor" />
      </div>
    </Scroll>
  ),
})
