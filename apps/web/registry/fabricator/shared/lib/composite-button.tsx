"use client"

import * as React from "react"
import { cn } from "cn"

import { useMessages } from "@/registry/bases/__base__/lib/composite-context"
import {
  controlRadius,
  LinkElement,
  type ShapeName,
  useShape,
} from "@/registry/bases/__base__/lib/composite-frame"
import {
  Selection,
  useSelected,
  useTabStop,
} from "@/registry/bases/__base__/lib/composite-selection"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { Button as Control } from "@/registry/bases/__base__/ui/button"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"

export type ButtonProps = React.ComponentProps<typeof Control> &
  Pick<React.ComponentProps<"a">, "target" | "rel" | "download"> & {
    shape?: ShapeName
    href?: string
    itemId?: string
    /** A toggle state outside a Group. */
    pressed?: boolean
    /** Keep the width, show a spinner and ignore presses. */
    loading?: boolean
    /** Receives the itemId, the same as a ContextMenu action. */
    onPress?(itemId?: string): void
  }

/** An action, a link with href, or one choice of a Group with itemId. */
export function Button(props: ButtonProps) {
  return props.itemId === undefined ? (
    <ActionButton {...props} />
  ) : (
    <ItemButton {...props} itemId={props.itemId} />
  )
}

function ActionButton({
  href,
  target,
  rel,
  download,
  itemId,
  pressed,
  loading,
  onPress,
  onClick,
  shape,
  className,
  children,
  ...props
}: ButtonProps) {
  const messages = useMessages()
  const curve = useShape(shape)
  const isTab = props.role === "tab"
  const look = cn(
    curve === "pill" ? "rounded-full" : controlRadius,
    // A square holds its size, whatever a row or a column is short of.
    props.size?.startsWith("icon") && "shrink-0",
    pressed &&
      (isTab
        ? // The fill behind the selected tab belongs to its list.
          "bg-transparent text-foreground hover:bg-transparent"
        : "bg-active text-foreground hover:bg-active"),
    // The text keeps its place and still names the button. Its fill goes,
    // not its colour, which the spinner draws with. A contrast theme would
    // fill it again.
    loading &&
      "relative cursor-default [-webkit-text-fill-color:transparent] forced-colors:bg-[ButtonFace] forced-colors:forced-color-adjust-none [&>*:not([data-slot=spinner])]:opacity-0"
  )
  return (
    <Control
      type={href === undefined ? "button" : undefined}
      aria-pressed={isTab ? undefined : pressed}
      {...props}
      {...(href !== undefined && {
        role: props.role ?? "link",
        nativeButton: false,
        render: (
          <LinkElement
            href={href}
            disabled={props.disabled}
            target={target}
            rel={rel}
            download={download}
          />
        ),
      })}
      {...(loading && { "aria-busy": true, "aria-disabled": true })}
      data-shape={shape}
      data-composite-id={itemId}
      data-selected={pressed ? "" : undefined}
      data-loading={loading ? "" : undefined}
      className={
        typeof className === "function"
          ? (state) => cn(look, className(state))
          : cn(look, className)
      }
      onClick={(event) => {
        if (loading) return event.preventDefault()
        onClick?.(event)
        if (!event.defaultPrevented) onPress?.(itemId)
      }}
    >
      {children}
      {loading && (
        <>
          <Spinner
            aria-hidden
            className="absolute inset-0 m-auto size-(--density-icon-16)"
          />
          <span className="sr-only">{messages.loading}</span>
        </>
      )}
    </Control>
  )
}

function ItemButton({
  itemId,
  variant,
  pressed,
  onPress,
  onFocus,
  onKeyDown,
  ref,
  ...props
}: ButtonProps & { itemId: string }) {
  const group = React.useContext(Selection)
  const isSelected = useSelected(group, itemId)
  const isTabStop = useTabStop(group, itemId)
  const { disabled } = props
  const register = React.useCallback(
    (node: HTMLElement | null) => {
      if (node && group && !disabled) return group.register(node, itemId)
    },
    [group, itemId, disabled]
  )
  const merged = useMergedRef(ref, register)
  if (!group)
    return (
      <ActionButton
        {...props}
        ref={ref}
        variant={variant}
        itemId={itemId}
        pressed={pressed}
        onPress={onPress}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
      />
    )
  const { tabs, roving } = group
  return (
    <ActionButton
      {...props}
      {...(tabs && {
        id: tabs.tabId(itemId),
        role: "tab",
        "aria-selected": isSelected,
        "aria-controls": tabs.panelId(itemId),
      })}
      {...((tabs || roving) && { tabIndex: isTabStop ? 0 : -1 })}
      ref={merged}
      // Among solid buttons, the selected one would be the quiet one.
      variant={variant ?? "ghost"}
      itemId={itemId}
      pressed={isSelected}
      onPress={(id) => {
        group.select(itemId)
        onPress?.(id)
      }}
      onFocus={(event) => {
        onFocus?.(event)
        group.focus(itemId)
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        group.navigate(event)
      }}
    />
  )
}
