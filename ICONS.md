# Fabricator UI icon drawings

Fabricator UI icons use a front-on, single-colour 24 × 24 viewBox and a 1.75-unit round stroke. Rounded corners use tangent curves. Open marks use rounded ends and closed bodies provide a flat face for Fill and Duotone. The outer unit of the canvas gives the stroke room. At 14 px, the spaces that distinguish adjacent shapes should still read as gaps.

The [contribution guide](packages/icons-core/CONTRIBUTING.md#ui-drawing-weights) owns the source format, sizing, paint and motion pipeline. The same geometry serves 14, 16, 18 and 24 px. The runtime adjusts optical size and stroke. Shared frames establish the shape and alignment of a family. State marks use the family's existing slot or a clear opening at the edge.

Compare soft corners with `message-square` and `mail`, document folds with `file`, and badge clearance with `bell-dot`. Use `circle` and `square` to compare weight.
