import { Node, Project, SyntaxKind } from "ts-morph"

/** The first preview is the one above Installation on the shared docs page. */
export function getNativeShowcase(page: string) {
  const tag = /<ComponentPreview\b[^>]*>/.exec(page)?.[0]
  if (!tag) return
  const name = /\bname="([a-z0-9-]+)"/.exec(tag)?.[1]
  if (!name) return
  const className = /previewClassName="([^"]+)"/.exec(tag)?.[1]
  return {
    name,
    className: tag.includes('type="frame"') ? "h-[36rem] p-0" : className,
  }
}

const project = new Project({ useInMemoryFileSystem: true })

// Keep HTML layout in the browser. Native slots and controls need their own
// event names even though React Native Web ultimately renders them in the DOM.
export function adaptShowcase(source: string) {
  const file = project.createSourceFile("showcase.tsx", source, {
    overwrite: true,
  })
  const labels = new Map<string, string>()
  for (const label of file.getDescendantsOfKind(SyntaxKind.JsxElement)) {
    const tag = label.getOpeningElement()
    if (!["Label", "FieldLabel"].includes(tag.getTagNameNode().getText()))
      continue
    const target = tag.getAttribute("htmlFor")
    if (!Node.isJsxAttribute(target)) continue
    const id = target.getInitializer()
    const children = label.getJsxChildren()
    if (
      !Node.isStringLiteral(id) ||
      children.length !== 1 ||
      !Node.isJsxText(children[0])
    )
      continue
    labels.set(id.getLiteralValue(), children[0].getText().trim())
    if (tag.getTagNameNode().getText() === "Label") {
      tag.addAttribute({
        name: "onPress",
        initializer: `{()=>{const control=document.getElementById(${id.getText()});control?.focus();control?.click()}}`,
      })
    }
    target.remove()
  }
  let needsPressable = false
  for (const tag of file
    .getDescendants()
    .filter(
      (node) =>
        Node.isJsxSelfClosingElement(node) || Node.isJsxOpeningElement(node)
    )) {
    const name = tag.getTagNameNode().getText()
    if (
      name === "a" &&
      Node.isJsxSelfClosingElement(tag) &&
      tag
        .getFirstAncestorByKind(SyntaxKind.JsxAttribute)
        ?.getNameNode()
        .getText() === "renderLink"
    ) {
      tag.getTagNameNode().replaceWithText("Pressable")
      tag.getAttribute("href")?.remove()
      needsPressable = true
    } else if (!/^[A-Z]/.test(name)) continue
    const id = tag.getAttribute("id")
    if (Node.isJsxAttribute(id)) {
      const value = id.getInitializer()
      if (Node.isStringLiteral(value)) {
        const text = labels.get(value.getLiteralValue())
        if (
          text &&
          !tag.getAttribute("aria-label") &&
          !tag.getAttribute("accessibilityLabel")
        ) {
          id.getNameNode().replaceWithText("nativeID")
          tag.addAttribute({
            name: "accessibilityLabel",
            initializer: JSON.stringify(text),
          })
        }
      }
    }
    const click = tag.getAttribute("onClick")
    if (click && Node.isJsxAttribute(click))
      click.getNameNode().replaceWithText("onPress")
  }
  if (needsPressable)
    file.addImportDeclaration({
      namedImports: ["Pressable"],
      moduleSpecifier: "react-native",
    })
  // The docs shell supplies the toast host on web. The iframe owns its own.
  const toastDemo = file.getFunction("ToastDemo")
  if (toastDemo) {
    file
      .getImportDeclarationOrThrow("@/styles/base-fabricator/ui/toast")
      .addNamedImport("Toaster")
    for (const method of toastDemo.getDescendantsOfKind(
      SyntaxKind.MethodDeclaration
    )) {
      if (method.getName() === "onClick")
        method.getNameNode().replaceWithText("onPress")
    }
    const button = toastDemo.getFirstDescendantByKindOrThrow(
      SyntaxKind.JsxElement
    )
    button.replaceWithText(`<><Toaster />${button.getText()}</>`)
  }
  return file.getFullText()
}
