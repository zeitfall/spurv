# 0046. Transforms

- Status: Proposed
- Date: 2026-12-29

## Context

This ADR decides how the library represents a transformation in two dimensions. It also decides which names the transforms and their members have, and which module holds the transforms.

Milestone 7 introduces textures ([architecture.md](../architecture.md#milestones)). A consumer repeats, shifts, or rotates the textures of a material on a surface. Such a change is a transformation of the texture coordinates in two dimensions. The library has only the class `Transform` of the module `scene`, which transforms a node in three dimensions.

The extension KHR_texture_transform of glTF describes the same transformation by an offset, an angle, and a scale. It applies the scale first, then the rotation, and then the offset.

The decision builds on these ADRs:

- [0005](0005-math-conventions.md), math: a math value type is a mutable class whose component fields are public because they carry no invariants. A matrix stores its elements in a `Float64Array` in column-major order.
- [0014](0014-scene-and-scene-nodes.md), scene: a `SceneNode` holds exactly one `Transform`.
- [0033](0033-scene-component-lifecycle.md), encapsulation: a class that is not a math value type has only `#private` fields. Getters expose these fields, and methods assign them.
- [0035](0035-scene-update-pass.md), transform versions: a transform compares its position, its rotation, and its scale with a snapshot. When they differ, it composes its local matrix again and increases `localMatrixVersion`.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: a module imports only from lower layers. The module `math` lies in layer 0, `scene` in layer 1, and `materials` in layer 4 ([architecture.md](../architecture.md#modules-and-layers)).
- [0049](0049-standard-material-textures.md), standard material: a `StandardMaterial` holds one transform for the texture coordinates of all its textures.

## Decision

### Names and module

- The class `Transform` becomes `Transform3D`. The class for two dimensions is `Transform2D`. Each name states its dimension, as `InputAxis2DSource` and `InputAxis3DSource` do.
- Both classes belong to the module `math`, because both depend only on types of this module.
- Neither class is a math value type, because each holds a snapshot and a version. The rules of 0033 therefore apply to their fields.
- The rules of 0035 on the versions of a transform apply to both classes.
- The names of the members lose the word "local". Both classes have the members `updateMatrix`, `matrixVersion`, and `copyMatrixTo`. They replace `updateLocalMatrix`, `localMatrixVersion`, and `copyLocalMatrixTo` of 0035.
- The distinction between a local matrix and a world matrix belongs to the hierarchy of the scene. A transform of `math` knows no hierarchy and has only one matrix. `SceneNode` keeps the names of its world matrix.

### Two-dimensional transform

- The getters `position` and `scale` of `Transform2D` return a `Vector2` that the consumer changes in place. The defaults are `(0, 0)` and `(1, 1)`.
- The getter `rotation` returns an angle in radians, whose default is 0. The method `setRotation` assigns the angle and returns the transform.
- A positive angle rotates the X axis toward the Y axis around the point `(0, 0)`. The rotation appears counterclockwise when Y points up and clockwise when Y points down.
- The matrix applies the scale first, then the rotation, and then the position. This order is the order of `Transform3D`, of `Affine2::from_scale_angle_translation` of glam, and of KHR_texture_transform.
- The members `updateMatrix`, `matrixVersion`, and `copyMatrixTo` have the same semantics as in `Transform3D`. The method `copyMatrixTo` accepts a `Matrix3`.
- The class does not know what it transforms. Its documentation names neither texture coordinates nor materials.
- The method `setRotation` does not validate the angle, because an animation calls the method on every frame ([code-style.md](../code-style.md#errors)).

### Matrix

- The module `math` provides the class `Matrix3`, a math value type of 0005 with nine elements.
- `Matrix3` provides the standard methods of [api-conventions.md](../api-conventions.md#methods). It also provides `determinant`, `identity`, `multiply`, `premultiply`, `transpose`, and `invert` with the semantics of `Matrix4`.
- The method `setFromAngle(angle)` sets the matrix to a rotation in two dimensions by an angle in radians.
- The method `compose(position, rotation, scale)` sets the matrix to a transformation in two dimensions. It accepts two instances of `Vector2` and an angle in radians.
- The documentation of `setFromAngle` and of `compose` states that the method produces no rotation in three dimensions, although a matrix of this size can also hold one.

### Rejected alternatives

- The names `Transform` and `Transform2D`: only one of the two names would state its dimension. The library has no consumers yet, so a new name costs little.
- The names `Transform2` and `Transform3`, after the pattern of `Vector2` and `Vector3`: the digit would state a dimension, whereas the digit of `Vector2` or `Matrix3` states the size of a value ([api-conventions.md](../api-conventions.md#vocabulary)). A `Transform2` would therefore hold a `Matrix3`. The names would also suggest a math value type, although a transform has neither `clone` nor `equals`.
- Names with the word "affine", as `Affine2` of glam: an affine transformation can contain a shear. A position, a rotation, and a scale cannot express a shear.
- `Transform3D` in `scene` and `Transform2D` in `materials`, each beside its only owner: two classes with the same members would lie in two modules, so they could diverge. A module below `materials` also could not use `Transform2D`.
- Both classes in `scene`: `materials` would import `scene` for a class that no node uses.
- A module of their own: `scene` would import that module, so `scene`, `cameras`, `controllers`, and `lights` would each move to a higher layer.
- A rotation that is stored as a matrix of 2 by 2 elements: four numbers would describe one angle. A consumer could also change them into values that describe no rotation.
- No class `Matrix3`, so that `Transform2D` writes its matrix only into an array: a consumer could copy the matrix of a `Transform3D` but not the matrix of a `Transform2D`.
- Member names with the word "local", as in 0035: the word has a meaning only beside a world matrix, which neither class has.
- An angle in degrees, as in Unity: every angle of the library is in radians ([api-conventions.md](../api-conventions.md#units)). Godot and glam also state the angle of a rotation in two dimensions in radians.

## Consequences

- The new names of `Transform` and of its members are a breaking change. Code that only reads or changes the position, the rotation, or the scale through `node.transform` does not change.
- The ADRs 0014 and 0035 use the previous names. Their decisions apply to `Transform3D` and to its members without another change.
- The documentation of `Transform3D` no longer refers to the world matrix of a node.
- The product of two transforms can contain a shear, which a transform cannot express. A transform therefore has no multiplication, and a consumer multiplies the matrices. This limit exists in two and in three dimensions.
- The module `math` no longer holds only math value types and functions. Its responsibility in [architecture.md](../architecture.md#modules-and-layers) becomes vectors, quaternions, matrices, colors, and transforms. The responsibility of `scene` becomes the scene hierarchy.
- The method `writeToArray` of `Matrix3` writes nine consecutive numbers. These numbers do not suit a `mat3x3f` in a buffer, because WGSL pads each column of that type to 16 bytes.
- Only `Transform2D` and its users require `Matrix3`. The class exists for the symmetry of the two transforms.
- Milestone 7 uses only the scale of `Transform2D`. The position and the rotation precede their first use, so that the API does not change when a consumer requires them.
- KHR_texture_transform contradicts itself on the direction of its angle. Its formula agrees with `Transform2D`, whereas its example requires the opposite sign. A loader that reads the extension decides the sign.
- The terms `1D`, `2D`, and `3D` join the vocabulary of [api-conventions.md](../api-conventions.md#vocabulary). KHR_texture_transform joins [references.md](../references.md).
