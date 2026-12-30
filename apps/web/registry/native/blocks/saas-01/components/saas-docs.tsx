import * as React from "react"
import { StarIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { TextInput, View } from "react-native"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"
import { useResolveClassNames } from "uniwind"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  DOC_COVERS,
  DOC_PROPERTIES,
  DOC_SECTIONS,
  getDocRows,
  getDocStatus,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-doc-data"
import {
  createDoc,
  createId,
  getDocPath,
  getDocTree,
  type PersonId,
  type SaasDoc,
  type SaasDocComment,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { SaasPicture } from "@/registry/native/blocks/saas-01/components/saas-art"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  SaasWaiting,
  SaasWaitingRows,
} from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasHeader,
  SaasIconButton,
  SaasLinkButton,
  SaasList,
  SaasRow,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { AppShellContent, useAppShell } from "@/registry/native/ui/app-shell"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/registry/native/ui/breadcrumb"
import { Button } from "@/registry/native/ui/button"
import {
  Editor,
  EditorBubbleMenu,
  EditorContent,
  EditorKeyboardBar,
  EditorLinkPopover,
} from "@/registry/native/ui/editor"
import { PropertyList } from "@/registry/native/ui/properties"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

const INDENT = 24

/** Pages like a notebook's: a cover, properties, and blocks people write. */
export function SaasDocs() {
  const { state, dispatch } = useSaas()
  const { isLoading } = useSaasQuery("docs")
  const { size } = useAppShell()
  const { color } = useResolveClassNames("text-warning-text")
  const doc = state.docs.find(({ id }) => id === state.open.docs)
  // The sidebar lists the pages. A phone keeps it closed, so Docs opens on them.
  const isList = size === "phone" && !state.isDetail

  return (
    <>
      <SaasHeader
        title="Docs"
        detail={doc?.title || "Untitled"}
        path={!isLoading && doc && !isList ? <DocBreadcrumb doc={doc} /> : null}
      >
        {doc && !isLoading && !isList ? (
          <>
            {size === "desktop" ? (
              <Text variant="sm" tone="muted">
                Edited {doc.edited}
              </Text>
            ) : null}
            <SaasIconButton
              label={
                doc.isFavorite ? "Remove from favorites" : "Add to favorites"
              }
              accessibilityState={{ selected: doc.isFavorite }}
              onPress={() =>
                dispatch({
                  type: "doc",
                  id: doc.id,
                  patch: { isFavorite: !doc.isFavorite },
                })
              }
            >
              {doc.isFavorite && typeof color === "string" ? (
                <StarIcon color={color} fill={color} />
              ) : (
                saasIcons.star
              )}
            </SaasIconButton>
          </>
        ) : null}
        <SaasIconButton
          label="New page"
          onPress={() =>
            dispatch({ type: "doc-add", doc: createDoc(createId("doc")) })
          }
        >
          {saasIcons.compose}
        </SaasIconButton>
      </SaasHeader>
      {isList ? (
        <AppShellContent>
          <DocList isLoading={isLoading} />
        </AppShellContent>
      ) : isLoading ? (
        <WaitingPage />
      ) : doc ? (
        <DocPage key={doc.id} doc={doc} />
      ) : null}
    </>
  )
}

/** The pages the open one is inside, each a press away. */
function DocBreadcrumb({ doc }: { doc: SaasDoc }) {
  const { state, open } = useSaas()
  const { size } = useAppShell()
  return (
    <Breadcrumb className="min-w-0 flex-1">
      <BreadcrumbList className="flex-nowrap">
        <BreadcrumbSeparator />
        {size === "desktop"
          ? getDocPath(state.docs, doc).map((parent) => (
              <React.Fragment key={parent.id}>
                <BreadcrumbItem className="min-w-0 shrink">
                  <BreadcrumbLink onPress={() => open("docs", parent.id)}>
                    <Text numberOfLines={1} tone="muted">
                      {parent.title || "Untitled"}
                    </Text>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </React.Fragment>
            ))
          : null}
        <BreadcrumbItem className="min-w-0 shrink">
          <BreadcrumbPage numberOfLines={1}>
            {doc.title || "Untitled"}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/** Every page, by section, with the ones inside another set in under it. */
function DocList({ isLoading }: { isLoading: boolean }) {
  const { state, open } = useSaas()
  const rows = getDocRows(getDocTree(state.docs))
  return (
    <View className="gap-(--density-gap-16) px-(--density-8) pb-(--density-gap-16)">
      {DOC_SECTIONS.map((section) => (
        <View key={section}>
          <SectionTitle className="px-(--density-8)">{section}</SectionTitle>
          {isLoading ? (
            <SaasWaitingRows
              count={section === "Private" ? 3 : 7}
              rowClassName="h-10"
            />
          ) : (
            <SaasList>
              {rows
                .filter(({ doc }) => doc.section === section)
                .map(({ doc, depth }) => (
                  <View key={doc.id} style={{ paddingStart: depth * INDENT }}>
                    <SaasRow
                      media={<Text>{doc.icon}</Text>}
                      title={doc.title || "Untitled"}
                      onPress={() => open("docs", doc.id)}
                    />
                  </View>
                ))}
            </SaasList>
          )}
        </View>
      ))}
    </View>
  )
}

function SectionTitle({
  children,
  className,
}: {
  children: string
  className?: string
}) {
  return (
    <Text
      role="heading"
      aria-level={2}
      variant="sm"
      tone="muted"
      className={cn("pb-(--density-4)", className)}
    >
      {children}
    </Text>
  )
}

/** The pages inside this one, at its end. */
function DocChildren({ doc }: { doc: SaasDoc }) {
  const { state, open } = useSaas()
  const children = state.docs.filter(({ parentId }) => parentId === doc.id)
  if (children.length === 0) return null
  return (
    <View className="mt-(--density-gap-32)">
      <SectionTitle>Pages inside</SectionTitle>
      <SaasList className="-mx-(--density-8)">
        {children.map((child) => (
          <SaasRow
            key={child.id}
            media={<Text>{child.icon}</Text>}
            title={child.title || "Untitled"}
            meta={child.edited}
            onPress={() => open("docs", child.id)}
          />
        ))}
      </SaasList>
    </View>
  )
}

/** The page's column, and whether it has the website's wide margins. */
function getPageClass(isWide: boolean) {
  return cn(
    "w-full max-w-3xl self-center",
    isWide ? "px-14" : "px-(--density-16)"
  )
}

function WaitingPage() {
  const { width, onLayout } = useContentWidth()
  const isWide = reaches(width, "2xl")
  return (
    <SaasWaiting onLayout={onLayout} className="min-h-0 flex-1 overflow-hidden">
      <Skeleton
        className={cn("shrink-0 rounded-none", isWide ? "h-44" : "h-32")}
      />
      <View
        className={cn("gap-(--density-gap-24) pt-11", getPageClass(isWide))}
      >
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-16 w-full max-w-md" />
        <Skeleton className="h-96 w-full" />
      </View>
    </SaasWaiting>
  )
}

function DocPage({ doc }: { doc: SaasDoc }) {
  const { dispatch, open } = useSaas()
  const { width, onLayout } = useContentWidth()
  const isWide = reaches(width, "2xl")
  const update = (patch: Partial<SaasDoc>) =>
    dispatch({ type: "doc", id: doc.id, patch: { edited: "Now", ...patch } })

  return (
    <KeyboardAvoidingView
      behavior="padding"
      automaticOffset
      style={{ flex: 1 }}
    >
      <AppShellContent
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View onLayout={onLayout}>
          <SaasPicture
            src={DOC_COVERS[doc.cover]}
            className={isWide ? "h-44" : "h-32"}
          >
            <Button
              variant="secondary"
              size="sm"
              className="absolute end-(--density-16) bottom-(--density-16) bg-surface-4 shadow-surface-2 active:bg-surface-4"
              onPress={() =>
                update({ cover: (doc.cover + 1) % DOC_COVERS.length })
              }
            >
              Change cover
            </Button>
          </SaasPicture>
          <View className={cn("pb-24", getPageClass(isWide))}>
            <Text
              aria-hidden
              className="-mt-9 mb-(--density-16) self-start text-[64px] leading-[72px]"
            >
              {doc.icon}
            </Text>
            <TextInput
              multiline
              scrollEnabled={false}
              accessibilityLabel="Page title"
              placeholder="Untitled"
              placeholderTextColorClassName="accent-muted-foreground"
              submitBehavior="blurAndSubmit"
              returnKeyType="done"
              value={doc.title}
              onChangeText={(title) =>
                update({ title: title.replaceAll("\n", " ") })
              }
              className={cn(
                "p-0 font-heading font-bold tracking-tight text-foreground",
                isWide
                  ? "text-[40px] leading-[48px]"
                  : "text-[32px] leading-[40px]"
              )}
            />
            <PropertyList
              className="mt-(--density-gap-16) w-full max-w-md"
              properties={DOC_PROPERTIES}
              getValue={(id) => (id === "owner" ? doc.owner : doc.status.label)}
              onValueChange={(id, value) => {
                if (typeof value !== "string") return
                update(
                  id === "owner"
                    ? { owner: value as PersonId }
                    : { status: getDocStatus(value) }
                )
              }}
            />
            {doc.links.length > 0 ? (
              <View
                accessibilityLabel="Linked records"
                className="mt-(--density-gap-12) flex-row flex-wrap gap-(--density-gap-8)"
              >
                {doc.links.map((link) => (
                  <SaasLinkButton key={link.title} link={link} onOpen={open} />
                ))}
              </View>
            ) : null}
            <DocBody doc={doc} onChange={(markdown) => update({ markdown })} />
            <DocChildren doc={doc} />
          </View>
        </View>
      </AppShellContent>
    </KeyboardAvoidingView>
  )
}

/**
 * The page's blocks, then what people said about them. The website puts each
 * comment beside its block where it has a margin; here the page is one text
 * view, which has no places to put them.
 */
function DocBody({
  doc,
  onChange,
}: {
  doc: SaasDoc
  onChange: (markdown: string) => void
}) {
  const { dispatch } = useSaas()
  return (
    <View className="mt-(--density-gap-24)">
      <Editor
        value={doc.markdown}
        onValueChange={onChange}
        placeholder="Write, or press + for blocks"
        // The page is the surface.
        className="rounded-none border-0 bg-transparent shadow-none"
      >
        <EditorContent
          size="lg"
          accessibilityLabel="Page"
          className="min-h-40 p-0 data-[size=lg]:p-0"
        />
        <EditorBubbleMenu />
        <EditorLinkPopover />
        <EditorKeyboardBar />
      </Editor>
      {doc.comments.map((comment) => (
        <DocComment
          key={comment.id}
          comment={comment}
          onResolve={() => {
            dispatch({
              type: "comment-resolve",
              id: doc.id,
              commentId: comment.id,
            })
            notifySaas("Comment resolved")
          }}
        />
      ))}
    </View>
  )
}

function DocComment({
  comment,
  onResolve,
}: {
  comment: SaasDocComment
  onResolve: () => void
}) {
  return (
    <View className="corner-curve mt-(--density-gap-24) flex-row gap-(--density-10) rounded-(--radius-surface) bg-muted p-(--density-12)">
      <PersonAvatar id={comment.author} size="sm" />
      <View className="min-w-0 flex-1 gap-(--density-4)">
        <View className="flex-row items-baseline gap-(--density-6)">
          <Text weight="medium">{PEOPLE[comment.author].name}</Text>
          <Text variant="sm" tone="muted" tabular>
            {comment.time}
          </Text>
        </View>
        <Text>{comment.text}</Text>
        <Button
          variant="outline"
          size="sm"
          className="mt-(--density-4) self-start"
          onPress={onResolve}
        >
          Resolve
        </Button>
      </View>
    </View>
  )
}
