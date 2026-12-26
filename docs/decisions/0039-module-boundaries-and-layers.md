# 0039. Module boundaries and layers

- Status: Proposed
- Date: 2026-12-14

## Context

This ADR supersedes [0010](0010-module-boundaries-and-layers.md). It decides whether the helpers of image tests in `src/testing` can use `gpu`, WebGPU, and the package `webgpu`, and whether `src/testing` is a module.

Milestone 6 adds image tests ([architecture.md](../architecture.md#milestones)), which render a frame in Node. An image test compares the pixels of the frame with an approved image or with values that are derived by hand. The helpers of the image tests in `src/testing` create a `RenderDevice` on the WebGPU implementation for Node that the package `webgpu` provides. The helpers also read the pixels of a texture through WebGPU. However, 0010 permits only `renderer` to import `gpu`. It also permits only `gpu` and `renderer` to use WebGPU APIs. Moreover, `src/testing` is a directory under `src/` with an `index.ts`, so it matches the definition of a module of 0010. But `src/testing` belongs to no layer ([architecture.md](../architecture.md#modules-and-layers)).

The decision builds on these ADRs:

- [0011](0011-colocated-tests.md), tests: a test lives next to its subject. Shared test helpers live in `src/testing`.
- [0017](0017-toolchain-and-examples.md), toolchain: `scripts/check-imports.ts` enforces the import rules.

## Decision

The rules below are the rules of 0010 with these changes:

- The rules on `gpu` and WebGPU gain an exception for `src/testing`.
- The rule on WebGPU applies only within `src/`.
- The rule on the mark `@internal` gains an exception for an internal that a signature of the public API contains.
- The rule on the package `webgpu` and the statement that `src/testing` is not a module are new.

The complete rules are as follows:

- The library is a single npm package in a single repository.
- A module is a directory under `src/` with an `index.ts` that defines the API of the module. `src/testing` is not a module and belongs to no layer.
- Each module belongs to a numbered layer. The current assignment is in [architecture.md](../architecture.md#modules-and-layers).
- A module imports another module only through the `index.ts` of the other module, and only from a lower layer. Imports within the same layer and upward are forbidden.
- Files inside a module import each other directly by a relative path, never through their own `index.ts`.
- Only `renderer` and `src/testing` import `gpu`. Within `src/`, only `gpu`, `renderer`, and `src/testing` use WebGPU APIs.
- Only `src/testing` imports the package `webgpu`.
- `src/testing` is imported only by `*.test.ts` files and is excluded from the build.
- The examples in `examples/` import only the public package `spurv`.
- `src/index.ts` is the public API. It re-exports public entities explicitly by name. The `index.ts` of a module may export internals for other modules. Such internals are marked `@internal`, unless a signature of the public API contains them. The build removes a marked export from the published declaration files, so the declaration of that signature would refer to a missing type.
- A module directory is created only when its first code exists.

### Rejected alternatives

- The helpers of image tests among the test files of `renderer`, which may already import `gpu`: the tests of every other module would be unable to import these helpers, because every other module lies below `renderer`. Moreover, 0011 places shared test helpers in `src/testing`.

## Consequences

- Every module except `gpu` and `renderer` remains testable in Node without a GPU.
- A test lives next to its subject (0011), so it follows the import rules of the module of its subject. A test of a module below `renderer`, such as a test of `lights` or `materials`, therefore cannot import `renderer` to render a scene. [0043](0043-standard-material.md) decides where the tests that render a `StandardMaterial` or a light live.
- `scripts/check-imports.ts` checks the exception for `src/testing` and the rule on the package `webgpu` together with the other import rules.
- Once the status of this ADR becomes `Accepted`, some documents change their citations of 0010. Each document that cites 0010 for a rule or a consequence that this ADR keeps cites this ADR instead. This change is an editorial correction. These documents are [architecture.md](../architecture.md), the [README](../../README.md), and the `Accepted` ADRs 0011, 0017, [0020](0020-gpu-layer-scope.md), [0023](0023-camera-and-projection.md), [0024](0024-geometry-and-vertex-data.md), [0026](0026-scene-components-and-meshes.md), [0030](0030-code-style-reasons.md), [0031](0031-input-system.md), [0032](0032-input-devices.md), and [0034](0034-controllers.md).
- The statement of 0020 that only `renderer` imports `gpu` concerns the modules of the library, for which this ADR keeps that rule.
- The superseded ADRs [0016](0016-examples-on-github-pages.md) and [0019](0019-scene-components.md) keep their citations of 0010 as history. So do [0027](0027-renderer.md), which [0038](0038-renderer-and-render-views.md) supersedes, and [0028](0028-materials-and-shaders.md), which 0043 supersedes.
