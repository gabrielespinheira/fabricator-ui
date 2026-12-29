import { readFileSync } from "node:fs"
import path from "node:path"
import { ensureSyntaxTree } from "@codemirror/language"
import { languages } from "@codemirror/language-data"
import { EditorState } from "@codemirror/state"
import { beforeAll, describe, expect, it } from "vitest"

import { loadCodeLanguage } from "./code-editor-languages"
import { createTreeHighlighters, readTreeTokens } from "./code-editor-tokens"
import { highlightCode, type SyntaxTokenKind } from "./syntax-highlight-model"

// A snippet in a chat and the same file in the editor are read by two
// grammars. This holds them to one look, on files of our own and on samples
// where we have none.

const ROOT = path.join(import.meta.dirname, "../../../../../..")
const LIB = "apps/web/registry/fabricator/shared"

const GO = `package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"
)

// Server answers requests until it is told to stop.
type Server struct {
	Addr    string
	Timeout time.Duration
	handler http.Handler
}

const defaultPort = 8080

var errClosed = errors.New("server closed")

func New(addr string, handler http.Handler) *Server {
	if addr == "" {
		addr = fmt.Sprintf(":%d", defaultPort)
	}
	return &Server{Addr: addr, Timeout: 30 * time.Second, handler: handler}
}

func (s *Server) Run(ctx context.Context) error {
	server := &http.Server{Addr: s.Addr, Handler: s.handler}
	failed := make(chan error, 1)
	go func() {
		failed <- server.ListenAndServe()
	}()
	select {
	case err := <-failed:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return fmt.Errorf("serve %q: %w", s.Addr, err)
	case <-ctx.Done():
		for i := 0; i < 3; i++ {
			if err := server.Shutdown(ctx); err == nil {
				break
			}
		}
		return errClosed
	}
}
`

const RUST = `use std::collections::HashMap;
use std::fmt::{self, Display};

/// An invoice, in cents.
#[derive(Debug, Clone, PartialEq)]
pub struct Invoice {
    pub id: u64,
    pub total: i64,
    pub lines: Vec<String>,
}

pub enum Status {
    Open,
    Paid { at: u64 },
}

const LIMIT: usize = 1_000;

impl Display for Invoice {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "#{} {:.2}", self.id, self.total as f64 / 100.0)
    }
}

impl Invoice {
    pub fn new(id: u64) -> Self {
        Self { id, total: 0, lines: Vec::new() }
    }

    pub fn add(&mut self, name: &str, cents: i64) -> Result<(), String> {
        if self.lines.len() >= LIMIT {
            return Err(format!("too many lines: {}", self.lines.len()));
        }
        self.lines.push(name.to_string());
        self.total += cents;
        Ok(())
    }
}

pub fn by_id(invoices: &[Invoice]) -> HashMap<u64, &Invoice> {
    let mut found = HashMap::with_capacity(invoices.len());
    for invoice in invoices.iter().filter(|invoice| invoice.total > 0) {
        found.insert(invoice.id, invoice);
    }
    match found.len() {
        0 => println!("none"),
        n if n > 10 => println!("many"),
        _ => {}
    }
    found
}
`

const FILES: Record<string, readonly string[]> = {
  typescript: [
    `${LIB}/lib/code-editor-model.ts`,
    `${LIB}/lib/file-diff-model.ts`,
    "apps/web/registry/fabricator/theme.ts",
  ],
  tsx: [`${LIB}/ui/file-tree.tsx`, `${LIB}/ui/syntax-highlight.tsx`],
  json: ["package.json", "apps/web/components.json"],
  css: [
    "apps/web/registry/styles/fabricator/button.css",
    "apps/web/registry/styles/fabricator/canvas.css",
  ],
  markdown: ["README.md", "COMPONENTS.md"],
  python: ["apps/web/scripts/build-code-font.py"],
  swift: ["packages/editor-native/ios/EditorTheme.swift"],
  bash: ["scripts/publish.sh", "scripts/deploy.sh"],
}
const SAMPLES: Record<string, readonly string[]> = { go: [GO], rust: [RUST] }

/** Kinds that the theme draws in one colour (syntax-highlight.css). */
const SAME_COLOR: Partial<Record<SyntaxTokenKind, string>> = {
  attribute: "constant",
  property: "function",
  variable: "tag",
  regex: "type",
  operator: "punctuation",
  heading: "keyword",
  link: "function",
}
const getColor = (kind: SyntaxTokenKind) => SAME_COLOR[kind] ?? kind

/** Every character's colour, as the editor reads the file. */
async function paint(text: string, language: string) {
  const support = await loadCodeLanguage(language)
  if (!support) throw new Error(`No grammar for ${language}`)
  const state = EditorState.create({ doc: text, extensions: support })
  const tree = ensureSyntaxTree(state, text.length, 20_000)
  if (!tree) throw new Error(`Couldn't read the ${language}`)
  const colors = new Array<string>(text.length).fill("plain")
  const source = {
    tree,
    slice: (from: number, to: number) => text.slice(from, to),
    language,
    highlighters: createTreeHighlighters(support.language, language),
  }
  for (const { kind, from, to } of readTreeTokens(source, 0, text.length)) {
    colors.fill(getColor(kind), from, to)
  }
  return colors
}

beforeAll(async () => {
  // What a Markdown file's code is read with, which would load as it's shown.
  await Promise.all(
    languages
      .filter(({ name }) => /^(?:TypeScript|TSX|Shell|CSS|JSON)$/.test(name))
      .map((language) => language.load())
  )
})

describe("the editor's colours", () => {
  it.each(Object.keys({ ...FILES, ...SAMPLES }))(
    "are Syntax Highlight's in %s",
    async (language) => {
      const texts =
        SAMPLES[language] ??
        (FILES[language] ?? []).map((file) =>
          readFileSync(path.join(ROOT, file), "utf8")
        )
      let same = 0
      let total = 0
      for (const file of texts) {
        const text = file.replace(/\n$/, "")
        const colors = await paint(text, language)
        let at = 0
        for (const line of highlightCode(text, language)) {
          for (const { content, kind } of line.tokens) {
            for (const character of content.split("")) {
              if (/\S/.test(character)) {
                total += 1
                if (colors[at] === getColor(kind)) same += 1
              }
              at += 1
            }
          }
          at += 1
        }
      }
      expect(same / total).toBeGreaterThan(0.95)
    }
  )
})
