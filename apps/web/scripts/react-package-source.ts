import path from "node:path"
import ts from "@typescript/typescript6"

export const PACKAGE_CLASS_PREFIX = "fab"

// A selector naming a utility class (`[&>.sr-only]:w-auto`, or `> .sr-only` in
// a style string) must name the prefixed class the element now carries.
const UTILITY_SELECTOR = /(?<=[\s>~+(&,"'`])\.((?:not-)?sr-only)(?![\w-])/g

function prefixUtilitySelectors(text: string) {
  return text.replace(
    UTILITY_SELECTOR,
    (_, name: string) => `[class~='${PACKAGE_CLASS_PREFIX}:${name}']`
  )
}

// Elements a browser gives margins, bullets, a size or an underline. The
// package's reset finds its own elements by their prefixed class, so one
// without a class gets this, which no rule names.
const BROWSER_STYLED = new Set(
  "a blockquote dd dl fieldset figure h1 h2 h3 h4 h5 h6 hr menu ol p pre table ul".split(
    " "
  )
)
const RESET_CLASS = `${PACKAGE_CLASS_PREFIX}:reset`

export function transformPackageSource(
  filename: string,
  source: string,
  files: ReadonlySet<string>,
  platform: "web" | "native" = "web"
) {
  const document = ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    true
  )
  const edits = new Map<number, { end: number; text: string }>()
  const dependencies = new Set<string>()
  const candidates = new Set<string>()

  function replace(node: ts.Node, text: string) {
    edits.set(node.getStart(document), { end: node.getEnd(), text })
  }

  function prefix(node: ts.StringLiteralLike, isAttribute = false) {
    const classes = node.text
      .split(/\s+/)
      .filter(Boolean)
      .map((name) => {
        const candidate = `${PACKAGE_CLASS_PREFIX}:${name}`
        candidates.add(candidate)
        return candidate
      })
    const literal = JSON.stringify(classes.join(" "))
    replace(node, isAttribute ? `{${literal}}` : literal)
  }

  // A String.raw class list keeps its backslashes, so it stays a template literal.
  function prefixTemplate(node: ts.NoSubstitutionTemplateLiteral) {
    const classes = (node.rawText ?? node.text)
      .split(/\s+/)
      .filter(Boolean)
      .map((name) => {
        const candidate = `${PACKAGE_CLASS_PREFIX}:${name}`
        candidates.add(candidate)
        return candidate
      })
    replace(node, `\`${classes.join(" ")}\``)
  }

  // Constants that reach a class list: `const hidden = "sr-only"` used as `cn(hidden)`.
  const classNames = new Set<string>()
  function collectNames(node: ts.Node) {
    if (ts.isIdentifier(node)) classNames.add(node.text)
    if (ts.isPropertyAccessExpression(node))
      return collectNames(node.expression)
    ts.forEachChild(node, collectNames)
  }

  /** The class lists in one node: a `className` expression, `cn()` arguments, `cva()` base and variants. */
  function classExpressions(node: ts.Node): ts.Node[] {
    // Native classes stay unprefixed: Uniwind compiles them in the app.
    if (platform !== "web") return []
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(document) === "className"
    ) {
      const value = node.initializer
      return value && ts.isJsxExpression(value) && value.expression
        ? [value.expression]
        : []
    }
    if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression))
      return []
    if (node.expression.text === "cn") return [...node.arguments]
    if (node.expression.text !== "cva") return []
    const [base, config] = node.arguments
    return [
      ...(base ? [base] : []),
      ...(config && ts.isObjectLiteralExpression(config)
        ? config.properties.flatMap((property) =>
            ts.isPropertyAssignment(property) &&
            property.name.getText(document) === "variants"
              ? [property.initializer]
              : []
          )
        : []),
    ]
  }

  function collect(node: ts.Node) {
    classExpressions(node).forEach(collectNames)
    ts.forEachChild(node, collect)
  }
  collect(document)

  function isClassValue(node: ts.Expression): boolean {
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node))
      return isClassValue(node.expression)
    if (ts.isStringLiteralLike(node)) return true
    if (ts.isArrayLiteralExpression(node))
      return node.elements.every((element) => isClassValue(element))
    if (ts.isObjectLiteralExpression(node))
      return node.properties.every(
        (property) =>
          ts.isPropertyAssignment(property) &&
          isClassValue(property.initializer)
      )
    return false
  }

  function visitClassExpression(node: ts.Node) {
    if (
      ts.isTaggedTemplateExpression(node) &&
      ts.isNoSubstitutionTemplateLiteral(node.template)
    )
      return prefixTemplate(node.template)
    if (ts.isStringLiteralLike(node)) return prefix(node)
    if (ts.isPropertyAssignment(node))
      return visitClassExpression(node.initializer)
    if (ts.isConditionalExpression(node)) {
      visitClassExpression(node.whenTrue)
      visitClassExpression(node.whenFalse)
      return
    }
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind
      if (
        operator === ts.SyntaxKind.AmpersandAmpersandToken ||
        operator === ts.SyntaxKind.QuestionQuestionToken
      ) {
        visitClassExpression(node.right)
      }
      return
    }
    if (ts.isCallExpression(node)) return
    ts.forEachChild(node, visitClassExpression)
  }

  /** Points an import, static or `import()`, at the packaged file. */
  function rewriteSpecifier(specifier: ts.StringLiteral) {
    const target = specifier.text
    if (target.startsWith("@/")) {
      const prefix =
        platform === "web"
          ? "@/registry/base-fabricator/"
          : "@/registry/native/"
      const local = target.startsWith(prefix)
        ? target.slice(prefix.length)
        : target
      if (
        ![".ts", ".tsx"].some((extension) => files.has(`${local}${extension}`))
      ) {
        throw new Error(
          `${filename} has an unresolved registry import ${target}`
        )
      }
      const relative = path.posix.relative(path.posix.dirname(filename), local)
      const entry = relative.startsWith(".") ? relative : `./${relative}`
      replace(
        specifier,
        JSON.stringify(platform === "web" ? `${entry}.js` : entry)
      )
    } else if (target.startsWith(".")) {
      const local = path.posix.join(path.posix.dirname(filename), target)
      if (
        ![".ts", ".tsx"].some((extension) => files.has(`${local}${extension}`))
      ) {
        if (!/\.(?:css|js)$/.test(target))
          throw new Error(
            `${filename} has an unresolved relative import ${target}`
          )
      } else if (platform === "web") {
        replace(specifier, JSON.stringify(`${target}.js`))
      }
    } else {
      dependencies.add(
        target
          .split("/")
          .slice(0, target.startsWith("@") ? 2 : 1)
          .join("/")
      )
    }
  }

  function visit(node: ts.Node) {
    const specifier =
      ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
        ? node.moduleSpecifier
        : ts.isCallExpression(node) &&
            node.expression.kind === ts.SyntaxKind.ImportKeyword
          ? node.arguments[0]
          : undefined
    if (specifier && ts.isStringLiteral(specifier)) rewriteSpecifier(specifier)
    if (
      platform === "web" &&
      ts.isJsxAttribute(node) &&
      node.name.getText(document) === "className" &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    )
      prefix(node.initializer, true)
    if (
      platform === "web" &&
      ts.isJsxOpeningLikeElement(node) &&
      BROWSER_STYLED.has(node.tagName.getText(document)) &&
      // A spread may bring a class of its own.
      node.attributes.properties.every(
        (attribute) =>
          ts.isJsxAttribute(attribute) &&
          attribute.name.getText(document) !== "className"
      )
    )
      replace(
        node.tagName,
        `${node.tagName.getText(document)} className="${RESET_CLASS}"`
      )
    classExpressions(node).forEach(visitClassExpression)
    if (
      platform === "web" &&
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      classNames.has(node.name.text) &&
      node.initializer &&
      ts.isVariableDeclarationList(node.parent) &&
      node.parent.flags & ts.NodeFlags.Const &&
      isClassValue(node.initializer)
    ) {
      visitClassExpression(node.initializer)
    }
    ts.forEachChild(node, visit)
  }

  visit(document)
  let content = source
  for (const [start, edit] of Array.from(edits).sort(
    ([left], [right]) => right - left
  )) {
    content = `${content.slice(0, start)}${edit.text}${content.slice(edit.end)}`
  }
  const isWeb = platform === "web"
  return {
    content: isWeb ? prefixUtilitySelectors(content) : content,
    candidates: [...candidates].map((candidate) =>
      isWeb ? prefixUtilitySelectors(candidate) : candidate
    ),
    dependencies: [...dependencies],
  }
}
