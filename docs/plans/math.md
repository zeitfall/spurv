# math

Goal: the transforms in two and three dimensions and the matrix that the two-dimensional transform requires, for milestone 7 ([architecture.md](../architecture.md#milestones)), as [0046](../decisions/0046-transforms.md) decides.

## Three-dimensional transform

- [ ] The class `Transform` of the module `scene` becomes `Transform3D` in `src/math/transform3d.ts`, together with its tests ([0046](../decisions/0046-transforms.md#names-and-module)).
- [ ] `Transform3D` has the members `updateMatrix`, `matrixVersion`, and `copyMatrixTo` in place of the names with the word "local".
- [ ] The documentation of `Transform3D` names neither a node nor a world matrix.
- [ ] `src/math/index.ts` and `src/index.ts` export `Transform3D`.
- [ ] The table of the modules in [architecture.md](../architecture.md#modules-and-layers) states the new responsibilities of `math` and `scene`.
- [ ] The vocabulary of [api-conventions.md](../api-conventions.md#vocabulary) contains `2D` and `3D`.

## Matrix3

- [ ] `Matrix3` provides the standard methods of [api-conventions.md](../api-conventions.md#methods).
- [ ] `Matrix3` provides `determinant`, `identity`, `multiply`, `premultiply`, `transpose`, and `invert`.
- [ ] `invert` leaves a singular matrix unchanged.
- [ ] `compose` applies the scale, the rotation, and the position in this order ([0046](../decisions/0046-transforms.md#matrix)).
- [ ] Tests compare `compose` with elements that are derived by hand for a rotation, a scale that is not uniform, and a position.
- [ ] The documentation of `writeToArray` states that the array does not suit a `mat3x3f` in a buffer.

## Two-dimensional transform

- [ ] `Transform2D` provides `position`, `rotation`, `scale`, and `setRotation` with their defaults ([0046](../decisions/0046-transforms.md#two-dimensional-transform)).
- [ ] `updateMatrix` increases `matrixVersion` once for a change in place of the position or of the scale and once for a new angle.
- [ ] `updateMatrix` keeps `matrixVersion` for an unchanged transform.
- [ ] `copyMatrixTo` copies the matrix into a `Matrix3` and returns that matrix.
- [ ] `src/math/index.ts` and `src/index.ts` export `Matrix3` and `Transform2D`.

## Out of scope

`Vector4`, the transformation of a `Vector2` by a `Matrix3`, a matrix for normals, and a shear.
