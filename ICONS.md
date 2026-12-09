# Fabricator UI icon drawings

Fabricator UI icons use a front-on, single-colour 24 × 24 viewBox and a 1.75-unit round stroke. Rounded corners use tangent curves. Open marks use rounded ends and closed bodies provide a flat face for Fill and Duotone. The outer unit of the canvas gives the stroke room. At 14 px, the spaces that distinguish adjacent shapes should still read as gaps.

Duotone tints the material surface at 20% of the icon colour. A face can be bounded by several strokes, as on a closed door. Openings, gaps around badges and the space behind line symbols show the underlying surface. Calendar variants tint the date area below the divider.

The [contribution guide](packages/icons-core/CONTRIBUTING.md#ui-drawing-weights) owns the source format, sizing, paint and motion pipeline. The same geometry serves 14, 16, 18 and 24 px. The runtime adjusts optical size and stroke. Shared frames establish the shape and alignment of a family. State marks use the family's existing slot or a clear opening at the edge.

Compare soft corners with `message-square` and `mail`, document folds with `file`, and badge clearance with `bell-dot`. Use `circle` and `square` to compare weight.

The AI drawings use the same grid and line weight. Connected nodes meet at their rims so the centres stay open. In a family, call and result arrows share a socket, and inference and training marks share a chip. Effort levels share the same three bar silhouettes. Solid bars show the selected effort in every weight, including Fill.

The user, wrench and shield bots share a closed head with a centred antenna and short side tabs. Their badges sit clear of the lower-right corner, and Duotone tints the head.

The fabricator skill carries these rules to projects that draw their own icons, in `skills/fabricator/assets/ICONS.md`. Change both together.
