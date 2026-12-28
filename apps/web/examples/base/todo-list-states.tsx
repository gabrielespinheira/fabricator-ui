"use client"

import { TodoList } from "@/styles/base-fabricator/ui/todo-list"

export function TodoListStates() {
  return (
    <div className="grid w-full max-w-3xl items-start gap-(--density-gap-16) sm:grid-cols-2">
      <TodoList items={[]} planning />
      <TodoList
        items={[
          { content: "Find where streaming text is split", status: "pending" },
          { content: "Fade in words as they arrive", status: "pending" },
          { content: "Check reduced motion", status: "pending" },
        ]}
      />
      <TodoList
        items={[
          { content: "Generate the migration", status: "completed" },
          {
            content: "Apply it to staging",
            status: "failed",
            detail: "Lock timeout after 30s on the users table",
          },
          { content: "Backfill the new column", status: "pending" },
        ]}
      />
      <TodoList
        stopped
        items={[
          { content: "Draft the release notes", status: "completed" },
          { content: "Bump the version", status: "completed" },
          { content: "Publish to npm", status: "cancelled" },
          { content: "Announce the release", status: "pending" },
        ]}
      />
      <TodoList
        items={[
          {
            content: "Compare the web and native menus for focus return",
            status: "in_progress",
          },
          { content: "Write it up", status: "pending" },
        ]}
      />
      <TodoList
        defaultOpen={false}
        startedAt={0}
        endedAt={192_000}
        items={[
          { content: "Read the model", status: "completed" },
          { content: "Add groups", status: "completed" },
          { content: "Write tests", status: "completed" },
          { content: "Port the change", status: "completed" },
          { content: "Run the build", status: "completed" },
        ]}
      />
    </div>
  )
}
