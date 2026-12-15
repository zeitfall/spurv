# 0039. Module boundaries and layers

- Status: Proposed
- Date: 2026-12-14

## Context

This ADR supersedes [0010](0010-module-boundaries-and-layers.md). It keeps every rule of 0010, adds an exception for `src/testing` to the rules on `gpu` and WebGPU, permits only `src/testing` to import the package `webgpu`, and states that `src/testing` is not a module.

Milestone 6 adds image tests ([architecture.md](../architecture.md#milestones)), which render a frame in Node and compare its pixels with an approved image. Their helpers in `src/testing` create a `RenderDevice` on the WebGPU implementation for Node that the package `webgpu` provides, and they read the pixels of a texture through WebGPU. 0010, however, permits only `renderer` to import `gpu` and only `gpu` and `renderer` to use WebGPU APIs. Moreover, `src/testing` is a directory under `src/` with an `index.ts`, so it matches the definition of a module of 0010, although it belongs to no layer ([architecture.md](../architecture.md#modules-and-layers)).

The answers build on these decisions:

- [0011](0011-colocated-tests.md), tests: a test lives next to its subject, and shared test helpers live in `src/testing/`.
- [0017](0017-toolchain-and-examples.md), toolchain: `scripts/check-imports.ts` enforces the import rules.

## Decision

These rules are kept from 0010. The rules on `gpu` and WebGPU gain the exception for `src/testing`, and the rule on the package `webgpu` and the statement that `src/testing` is not a module are added.

- The library is a single npm package in a single repository.
- A module is a directory under `src/` with an `index.ts` that defines the API of the module. `src/testing` is not a module and belongs to no layer.
- Each module belongs to a numbered layer. The current assignment is in [architecture.md](../architecture.md#modules-and-layers).
- A module imports another module only through its `index.ts`, and only from a lower layer. Imports within the same layer and upward are forbidden.
- Files inside a module import each other directly by relative path, never through their own `index.ts`.
- Only `renderer` and `src/testing` import `gpu`. Within `src/`, only `gpu`, `renderer`, and `src/testing` use WebGPU APIs.
- Only `src/testing` imports the package `webgpu`.
- `src/testing` is imported only by `*.test.ts` files and is excluded from the build.
- `examples/` import only the public package `spurv`.
- `src/index.ts` is the public API. It re-exports public entities explicitly by name. The `index.ts` of a module may export internals for other modules, and those are marked `@internal`.
- A module directory is created only when its first code exists.

### Rejected alternatives

- The helpers of image tests among the test files of `renderer`, which may already import `gpu`: every other module lies below `renderer`, so its tests could not import them, whereas 0011 places shared test helpers in `src/testing`.

## Consequences

- Every module except `gpu` and `renderer` remains testable in Node without a GPU.
- A test belongs to its module (0011), so a test of a module below `renderer`, such as one of lights or materials, cannot import `renderer` to render a scene. Where the image tests of such a module live is decided together with that module ([architecture.md](../architecture.md#open-questions)).
- `scripts/check-imports.ts` checks the exception for `src/testing` and the rule on the package `webgpu` together with the other import rules.
- Once this ADR is accepted, the documents that cite 0010 for a rule or a consequence that this ADR keeps cite this ADR instead, as an editorial correction: [architecture.md](../architecture.md), the [README](../../README.md), and the Accepted ADRs 0011, 0017, 0020, 0023, 0024, 0026, 0028, 0030, 0031, 0032, and 0034. The rule of 0020 that only `renderer` imports `gpu` concerns the modules of the library, for which this ADR keeps it. The superseded ADRs 0016 and 0019, and 0027, which 0038 supersedes, keep their citations of 0010 as history.
