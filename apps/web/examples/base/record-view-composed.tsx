"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  RecordViewActions,
  RecordViewAside,
  RecordViewBody,
  RecordViewColumns,
  RecordViewContent,
  RecordViewCover,
  RecordViewCoverArea,
  RecordViewFooter,
  RecordViewHeader,
  RecordViewHeaderContext,
  RecordViewMain,
  type RecordViewMode,
  RecordViewResizeHandle,
  RecordViewRoot,
  RecordViewSection,
  RecordViewState,
  RecordViewSurface,
  RecordViewTitle,
} from "@/styles/base-fabricator/ui/record-view"

import { PropertiesExample } from "./properties-example"

export function RecordViewComposed() {
  const [isOpen, setIsOpen] = React.useState(false)
  const [mode, setMode] = React.useState<RecordViewMode>("center")
  const [title, setTitle] = React.useState("Northwind Traders")

  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        {title}
      </Button>
      <RecordViewRoot
        open={isOpen}
        onOpenChange={setIsOpen}
        mode={mode}
        onModeChange={setMode}
        title={title}
        onTitleChange={setTitle}
        onCopyLink={() => navigator.clipboard.writeText(location.href)}
      >
        <RecordViewSurface>
          <RecordViewHeader>
            <RecordViewHeaderContext>Accounts</RecordViewHeaderContext>
            <RecordViewActions />
          </RecordViewHeader>
          <RecordViewBody>
            <RecordViewCoverArea>
              <RecordViewCover
                src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1200&auto=format&fit=crop&q=80"
                alt="Northwind’s front desk"
              />
            </RecordViewCoverArea>
            <RecordViewContent>
              <RecordViewTitle />
              <RecordViewState>
                <RecordViewColumns>
                  <RecordViewAside>
                    <PropertiesExample />
                  </RecordViewAside>
                  <RecordViewMain>
                    <RecordViewSection title="Last call">
                      <p className="text-muted-foreground">
                        They want a security review before the trial ends, and a
                        price for 60 seats.
                      </p>
                    </RecordViewSection>
                  </RecordViewMain>
                </RecordViewColumns>
              </RecordViewState>
            </RecordViewContent>
          </RecordViewBody>
          <RecordViewFooter>
            <p className="type-sm text-muted-foreground">
              Maya Chen changed the stage, 2 hours ago
            </p>
          </RecordViewFooter>
          <RecordViewResizeHandle />
        </RecordViewSurface>
      </RecordViewRoot>
    </>
  )
}
