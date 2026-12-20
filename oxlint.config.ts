// bun lint reads this oxlint config (`bun lint --doctor` shows how).
import { TOOL_EXCLUSIONS } from "./oxfmt.config.ts"

// The rules ESLint ran on the website: Next.js core web vitals, React and its
// hooks, and typescript-eslint's recommended set, with type-only imports inline.
export default {
	ignorePatterns: [
		...TOOL_EXCLUSIONS,
		"apps/web/next-env.d.ts",
		// React Native source, checked by `bun run demo check` and the CLI's Expo test.
		"apps/web/registry/native/hooks/**",
		"apps/web/registry/native/lib/*.tsx",
		"apps/web/registry/native/lib/{apply-look,field-frame,field-model,motion,sounds}.ts",
		"apps/web/registry/native/ui/**",
		"apps/web/registry/native/components/**",
		"apps/web/registry/native/blocks/**",
		"apps/web/examples/native/**",
	],
	plugins: ["eslint", "typescript", "react", "jsx-a11y", "oxc"],
	overrides: [
		{
			files: ["apps/web/**/*.{ts,tsx,mts,js,mjs,cjs}"],
			plugins: ["nextjs", "react", "typescript", "eslint", "jsx-a11y", "oxc"],
			rules: {
				"nextjs/no-html-link-for-pages": "off",
				"nextjs/no-img-element": "off",
			},
		},
	],
	options: { typeAware: true, typeCheck: true },
	rules: {
		"react/rules-of-hooks": "error",
		"react/exhaustive-deps": "warn",
		// Off in the ESLint config this replaces.
		"react/incompatible-library": "off",
		"react/purity": "off",
		"eslint/no-unused-vars": "off",
		"typescript/consistent-type-imports": [
			"error",
			{ prefer: "type-imports", fixStyle: "inline-type-imports" },
		],
	},
}
