import {
  LightbulbIcon,
  MessageCirclePlusIcon,
  PencilIcon,
  WandSparklesIcon,
} from "@fabricator-ui/icons"

import {
  Toolbar,
  ToolbarButton,
  ToolbarSeparator,
} from "@/styles/base-fabricator/ui/toolbar"

export function ToolbarLabels() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-(--density-gap-16)">
      <Toolbar aria-label="Writing assistant">
        <ToolbarButton>
          <WandSparklesIcon data-icon="inline-start" />
          Improve
        </ToolbarButton>
        <ToolbarButton>
          <LightbulbIcon data-icon="inline-start" />
          Explain
        </ToolbarButton>
      </Toolbar>
      <Toolbar aria-label="Selection">
        <ToolbarButton>
          <PencilIcon data-icon="inline-start" />
          Edit
        </ToolbarButton>
        <ToolbarSeparator />
        <ToolbarButton>
          <MessageCirclePlusIcon data-icon="inline-start" />
          Comment
        </ToolbarButton>
      </Toolbar>
    </div>
  )
}
