# Architecture

This document describes the current structure of the library and changes as the library grows. The [ADRs](decisions/README.md) record the reasons for each decision.

## Modules and layers

[0039](decisions/0039-module-boundaries-and-layers.md) defines the rules for modules and layers. A row is added to the table of the modules whenever a module is created.

| Layer | Module        | Responsibility                                              | Status  |
| ----- | ------------- | ----------------------------------------------------------- | ------- |
| 0     | `math`        | Vectors, quaternions, matrices, colors, and transforms      | Created |
| 0     | `gpu`         | The WebGPU device and the GPU resources                     | Created |
| 1     | `scene`       | The scene hierarchy                                         | Created |
| 1     | `input`       | Keyboard and mouse input                                    | Created |
| 2     | `cameras`     | Cameras, projections, and exposure                          | Created |
| 2     | `controllers` | Controllers that move scene nodes                           | Created |
| 2     | `geometry`    | Geometries, vertex attributes, and predefined shapes        | Created |
| 2     | `lights`      | Lights and light sources                                    | Created |
| 2     | `textures`    | Textures and samplers                                       | Created |
| 3     | `shaders`     | Shader descriptors and the code that material shaders share | Created |
| 4     | `materials`   | Descriptions of surfaces                                    | Created |
| 5     | `meshes`      | Renderable components                                       | Created |
| 6     | `renderer`    | Render views and a renderer that draws them to a canvas     | Created |

Three areas of the repository lie outside the layers. `src/testing` holds the helpers that only tests use and, in `src/testing/fixtures/`, the files that tests read. `scripts/` holds the development tooling. `examples/` holds one example per [milestone](#milestones).

The code style orders the files and the types of a module by the stages that the following table lists ([code-style.md](code-style.md#files)). A module that the table of the stages omits has no stages.

| Module     | Stages                                                                            |
| ---------- | --------------------------------------------------------------------------------- |
| `input`    | system, device, control, source, modifier, trigger, mapping, action, action state |
| `renderer` | render target, camera, instance, light, geometry, texture, material               |

## Milestones

A milestone is a vertical slice of the library that ends in a runnable example in `examples/`.

| # | Example          | Scope                                                                                                                                                            | Status  |
| - | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1 | `01-cube`        | A rotating cube. `math` only; raw WebGPU; the view and the projection as plain `Matrix4` values.                                                                 | Done    |
| 2 | `02-hierarchy`   | A hierarchy of cubes and a camera node. `scene`; raw WebGPU; import checks; CI, added last.                                                                      | Done    |
| 3 | `03-renderer`    | The scene of `02-hierarchy` through the public API. `gpu`, `renderer`, components, `cameras`, `geometry`, `materials`, `meshes`.                                 | Done    |
| 4 | `04-input`       | Keyboard and mouse input through actions and mapping contexts. `input`; a first-person camera that the example computes.                                         | Done    |
| 5 | `05-controllers` | Orbit and fly camera controllers on top of `input`.                                                                                                              | Done    |
| 6 | `06-lighting`    | Lights in physical units and a metallic-roughness material. `lights`; exposure; render views; HDR and tone mapping; predefined shapes; image tests, added first. | Done    |
| 7 | `07-textures`    | Textured materials. Samplers; mipmap generation; sRGB and linear data; occlusion and emission; normal maps with tangents.                                        | Planned |
| 8 | `08-gltf`        | Static scenes from glTF. All accessor formats; node hierarchies; alpha and double-sided materials; the release of GPU resources.                                 | Planned |

The milestones after milestone 8 have no numbers yet. Their intended order is as follows:

1. Shadows and a frame graph
2. Frustum culling and instancing, with a benchmark example
3. GPU-driven rendering, with compute culling and indirect draws

Image-based lighting, skyboxes, sorted transparency, picking, and post-processing are not yet ordered.

An example shows the library at the milestone that introduced the example. After that milestone, an example changes only in these cases:

- A change of the library breaks the example.
- The example no longer shows what its milestone describes.
- The example contains an error.
- A rule of the code style changes. A separate pull request makes this change.

An example never changes only to use a newer part of the library.

## Open questions

This table lists the questions that span several modules. The plan of a module keeps a question that concerns only that module.

| Topic         | Question                            | Resolved in        |
| ------------- | ----------------------------------- | ------------------ |
| Asset loading | Which module holds the model loader | ADR of milestone 8 |
