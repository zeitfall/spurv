# Architecture

This document describes the current structure of the library and changes as the library grows. The [ADRs](decisions/README.md) record the reasons for each decision.

## Modules and layers

[0010](decisions/0010-module-boundaries-and-layers.md) defines the rules for modules and layers. A row is added to the table whenever a module is created.

| Layer | Module        | Responsibility                                              | Status  |
| ----- | ------------- | ----------------------------------------------------------- | ------- |
| 0     | `math`        | Vectors, quaternions, matrices, and colors                  | Created |
| 0     | `gpu`         | The WebGPU device and the GPU resources                     | Created |
| 1     | `scene`       | The scene hierarchy and the transforms                      | Created |
| 1     | `input`       | Keyboard and mouse input                                    | Created |
| 2     | `cameras`     | Cameras and projections                                     | Created |
| 2     | `controllers` | Controllers that move scene nodes                           | Created |
| 2     | `geometry`    | Geometries and vertex attributes                            | Created |
| 2     | `lights`      | Lights and light sources                                    | Created |
| 3     | `shaders`     | Shader descriptors and the code that material shaders share | Created |
| 4     | `materials`   | Descriptions of surfaces                                    | Created |
| 5     | `meshes`      | Renderable components                                       | Created |
| 6     | `renderer`    | A renderer that draws a scene to a canvas                   | Created |

Three areas of the repository lie outside the layers. `src/testing` holds the helpers that only tests use and, in `src/testing/fixtures/`, the files that tests read. `scripts/` holds the development tooling. `examples/` holds one example per [milestone](#milestones).

## Stages

The code style orders the files and the types of a module by the stages that this table lists ([code-style.md](code-style.md#stages)). A module that the table omits has no stages.

| Module  | Stages                                                                            |
| ------- | --------------------------------------------------------------------------------- |
| `input` | system, device, control, source, modifier, trigger, mapping, action, action state |

## Milestones

A milestone is a vertical slice of the library that ends in a runnable example in `examples/`.

| # | Example          | Scope                                                                                                                            | Status  |
| - | ---------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1 | `01-cube`        | A rotating cube. `math` only; raw WebGPU; the view and the projection as plain `Matrix4` values.                                 | Done    |
| 2 | `02-hierarchy`   | A hierarchy of cubes and a camera node. `scene`; raw WebGPU; import checks; CI, added last.                                      | Done    |
| 3 | `03-renderer`    | The scene of `02-hierarchy` through the public API. `gpu`, `renderer`, components, `cameras`, `geometry`, `materials`, `meshes`. | Done    |
| 4 | `04-input`       | Keyboard and mouse input through actions and mapping contexts. `input`; a first-person camera that the example computes.         | Done    |
| 5 | `05-controllers` | Orbit and fly camera controllers on top of `input`.                                                                              | Done    |
| 6 | `06-lighting`    | Lights in physical units and a metallic-roughness material. `lights`; exposure; HDR and tone mapping; image tests, added first.  | Planned |
| 7 | `07-textures`    | Textured materials. Image loading; samplers; mipmap generation; sRGB and linear data; normal maps with tangents; MSAA.           | Planned |
| 8 | `08-gltf`        | Static scenes from glTF. All accessor formats; node hierarchies; alpha and double-sided materials; the release of GPU resources. | Planned |

The milestones after milestone 8 have no numbers yet. Their intended order is as follows:

1. Shadows and a frame graph
2. Frustum culling and instancing, with a benchmark example
3. GPU-driven rendering, with compute culling and indirect draws

Image-based lighting, skyboxes, sorted transparency, picking, and post-processing are not yet ordered.

## Open questions

This table lists the questions that span several modules. The plan of a module keeps a question that concerns only that module.

| Topic          | Question                                                          | Resolved in                |
| -------------- | ----------------------------------------------------------------- | -------------------------- |
| Asset loading  | Which modules hold the texture loader and the model loader        | ADRs of milestones 7 and 8 |
| Image tests    | Where the image tests of the modules below `renderer` live        | ADRs of milestone 6        |
| WGSL constants | Which ADR supersedes 0028 to name a WGSL `const` in CONSTANT_CASE | ADRs of milestone 6        |
