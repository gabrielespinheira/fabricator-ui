import type { SourceNode } from "../convert/node-to-element"

/** Reads a live element into plain data. Comments are dropped; a template's content is its children. */
export function readElement(element: Element): SourceNode {
  const children =
    element instanceof HTMLTemplateElement
      ? element.content.childNodes
      : element.childNodes
  return {
    type: "element",
    tag: element.localName,
    attributes: Array.from(
      element.attributes,
      (attribute) => [attribute.name, attribute.value] as const
    ),
    children: readNodes(children),
  }
}

function readNodes(nodes: NodeListOf<ChildNode>): SourceNode[] {
  const read: SourceNode[] = []
  for (const node of Array.from(nodes)) {
    if (node.nodeType === Node.TEXT_NODE)
      read.push({ type: "text", text: node.textContent ?? "" })
    else if (node instanceof Element) read.push(readElement(node))
  }
  return read
}

/** Every `fab-*` tag in a subtree, template content included. */
export function collectTags(node: SourceNode, tags = new Set<string>()) {
  if (node.type === "text") return tags
  if (node.tag.startsWith("fab-")) tags.add(node.tag)
  for (const child of node.children) collectTags(child, tags)
  return tags
}

export function collectAttributeValues(
  node: SourceNode,
  tag: string,
  attribute: string,
  values = new Set<string>()
) {
  if (node.type === "text") return values
  if (node.tag === tag) {
    const value = node.attributes.find(([name]) => name === attribute)?.[1]
    if (value) values.add(value)
  }
  for (const child of node.children)
    collectAttributeValues(child, tag, attribute, values)
  return values
}

/** Whether a component in the subtree has an id another island could point at (`for`, `aria-labelledby`). */
export function hasComponentId(node: SourceNode): boolean {
  if (node.type === "text") return false
  if (
    node.tag.startsWith("fab-") &&
    node.attributes.some(([name]) => name === "id")
  )
    return true
  return node.children.some(hasComponentId)
}
