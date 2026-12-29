import { cva } from "class-variance-authority"

import type {
  SyntaxToken,
  SyntaxTokenKind,
} from "@/registry/bases/__base__/lib/syntax-language-model"

// A token in its colour. Apart from Syntax Highlight, whose reader brings
// Prism's grammars: the Code Editor draws tokens and reads them itself.

// One class per kind. Each is a cva() of its own, where the build reaches
// the placeholder; a token is not a variant anyone picks.
const TOKEN_CLASS_NAMES: Record<SyntaxTokenKind, string> = {
  plain: "",
  comment: cva("cn-syntax-highlight-token-comment")(),
  keyword: cva("cn-syntax-highlight-token-keyword")(),
  string: cva("cn-syntax-highlight-token-string")(),
  constant: cva("cn-syntax-highlight-token-constant")(),
  function: cva("cn-syntax-highlight-token-function")(),
  type: cva("cn-syntax-highlight-token-type")(),
  tag: cva("cn-syntax-highlight-token-tag")(),
  attribute: cva("cn-syntax-highlight-token-attribute")(),
  property: cva("cn-syntax-highlight-token-property")(),
  variable: cva("cn-syntax-highlight-token-variable")(),
  regex: cva("cn-syntax-highlight-token-regex")(),
  operator: cva("cn-syntax-highlight-token-operator")(),
  punctuation: cva("cn-syntax-highlight-token-punctuation")(),
  inserted: cva("cn-syntax-highlight-token-inserted")(),
  deleted: cva("cn-syntax-highlight-token-deleted")(),
  heading: cva("cn-syntax-highlight-token-heading")(),
  link: cva("cn-syntax-highlight-token-link")(),
}
const strongClassName = cva("cn-syntax-highlight-token-strong")()
const emphasisClassName = cva("cn-syntax-highlight-token-emphasis")()

/** The class a token is drawn with, for what draws code by itself: the Code Editor. */
function getSyntaxTokenClassName({
  kind,
  isStrong,
  isEmphasis,
}: Omit<SyntaxToken, "content">) {
  // A plain join: token classes never clash, and a long file has thousands
  // of tokens to skip class merging for.
  return [
    TOKEN_CLASS_NAMES[kind],
    isStrong ? strongClassName : "",
    isEmphasis ? emphasisClassName : "",
  ].join(" ")
}

function renderToken(token: SyntaxToken, index: number) {
  if (token.kind === "plain" && !token.isStrong && !token.isEmphasis) {
    return token.content
  }
  return (
    <span
      key={index}
      data-token={token.kind}
      className={getSyntaxTokenClassName(token)}
    >
      {token.content}
    </span>
  )
}

/** A line's tokens in their colours, for parts that lay out their own rows. */
function SyntaxHighlightTokens({ tokens }: { tokens: readonly SyntaxToken[] }) {
  return <>{tokens.map(renderToken)}</>
}

export { getSyntaxTokenClassName, SyntaxHighlightTokens }
