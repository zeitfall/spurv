# math

Goal: the two-dimensional vector that the input system requires ([0031](../decisions/0031-input-system.md)), as milestone 4 requires ([architecture.md](../architecture.md#milestones)).

## Vector2

- [ ] `Vector2` with the standard methods of [api-conventions.md](../api-conventions.md#standard-methods) and the conventions of [0005](../decisions/0005-math-conventions.md)
- [ ] The operations of `Vector3` that apply in two dimensions
- [ ] Public exports in `src/index.ts`

## Out of scope

`Vector4` and two-dimensional matrices.

## Open questions

- Which operations of `Vector3` apply to `Vector2`, given that the cross product has no two-dimensional counterpart?
