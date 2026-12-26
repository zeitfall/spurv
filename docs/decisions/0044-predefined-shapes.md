# 0044. Predefined shapes

- Status: Proposed
- Date: 2026-12-26

## Context

This ADR decides whether the library provides predefined shapes, which shapes it provides, and which form they have.

The example of milestone 6 ([architecture.md](../architecture.md#milestones)) shows the effect of lights on curved and on flat surfaces. The library provides no shapes, so each example states every vertex of its shapes. A golden image of the standard material also requires a sphere.

The decision builds on these ADRs:

- [0023](0023-camera-and-projection.md), projection: the constructor of `PerspectiveProjection` requires each of its three values.
- [0024](0024-geometry-and-vertex-data.md), geometry: a consumer assembles a `Geometry` from vertex attributes and indices. The vertex count of a geometry with several attributes cannot change. The module `geometry` provides no predefined shapes and leaves them to a later ADR.
- [0033](0033-scene-component-lifecycle.md), inheritance: a class extends either an abstract base inside its module or a base that the library offers for extension. `Geometry` is neither.
- [0035](0035-scene-update-pass.md), transforms: a node composes its world matrix from its own transform and from the world matrix of its parent.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: an example imports only the public package `spurv`. Only test files import `src/testing`.
- [0043](0043-standard-material.md), standard material: the shader evaluates the lights for each fragment. The browser releases the buffers of an unreachable geometry at an unspecified time.

## Decision

### Functions

- The module `geometry` provides the functions `createBoxGeometry`, `createPlaneGeometry`, and `createSphereGeometry`.
- Each function returns a new `Geometry` with positions, normals, and indices. The center of the shape is the origin.
- A geometry does not record the parameters of its shape. A consumer that requires other parameters creates another geometry and assigns it with the method `setGeometry` of `Mesh`.
- The front faces of a box and of a sphere point away from the origin. The front face of a plane points to `+Y`.

### Parameters

- `createBoxGeometry(width, height, depth)` creates a box. The width lies along X. The height lies along Y. The depth lies along Z.
- `createPlaneGeometry(width, depth)` creates a rectangle in the plane XZ. The width lies along X. The depth lies along Z.
- `createSphereGeometry(radius, longitudeSegmentCount, latitudeSegmentCount)` creates a sphere.
- Every parameter is required, as the values of `PerspectiveProjection` are. A call therefore always states the size and the detail of its shape.
- `longitudeSegmentCount` is the number of equal angles that divide the full turn around the Y axis.
- `latitudeSegmentCount` is the number of equal angles that divide the half turn from one pole to the other.
- Each function throws a `RangeError` for a dimension that is not positive or not finite.
- `createSphereGeometry` throws a `RangeError` for a `longitudeSegmentCount` that is not an integer of at least 3. It throws a `RangeError` for a `latitudeSegmentCount` that is not an integer of at least 2.

### Rejected alternatives

- A separate module for the shapes: it would hold three functions that depend only on the module `geometry`. The name `shapes` also remains free for mathematical volumes, which frustum culling requires.
- A file in `examples/` that the examples share: the tests in `src/` would still require a sphere of their own. The rule of 0039 on the imports of an example would also need an exception.
- A subclass of `Geometry` for each shape, as in Three.js: 0033 permits no such subclass. A property such as the radius would also suggest that its change affects the vertices.
- Shapes of a fixed size that the transform of a node scales: the children of the node would inherit the scale.
- An options object with default values: a call without a value would hide the size or the detail of the shape. A consumer would also have to know whether the default sphere has a radius or a diameter of 1.
- A shape whose parameters a consumer changes after its creation: a change of a segment count changes the vertex count, so it would require another geometry in any case.
- One number that sets the detail of a sphere in both directions, as in Babylon.js: a consumer could not refine one direction alone, which a stretched sphere requires.
- The names `longitudeCount` and `latitudeCount`: a sphere of 16 segments from pole to pole has 15 circles of latitude between the poles. The second name would therefore state a wrong number.
- The names `columnCount` and `rowCount`: they describe the grid of the vertices and state no direction on the sphere.
- The subdivision of a box and of a plane: the shader evaluates the lights for each fragment, so additional vertices on a flat face would not change the image.

## Consequences

- This ADR answers the question on predefined shapes that 0024 leaves open.
- The geometries hold no texture coordinates. Milestone 7 adds them together with the first texture that verifies them. A sphere then requires a second set of vertices along one meridian, so its vertex count changes.
- A sphere has segments of the same angle in both directions when its `longitudeSegmentCount` is twice its `latitudeSegmentCount`.
- A consumer that creates a geometry on every frame cannot bound its GPU memory (0043). A consumer that alternates between several levels of detail creates their geometries in advance.
- A fourth parameter of a box or of a sphere requires an options object ([code-style.md](../code-style.md#classes-and-functions)), so it is a breaking change.
- A further shape that follows the form of this ADR requires no ADR.
- The examples `01-cube` to `05-controllers` keep their own vertices, because an example never changes only to use a newer part of the library ([architecture.md](../architecture.md#milestones)).
