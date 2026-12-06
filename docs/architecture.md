# Architecture

This document describes the current structure of the library and changes as the library grows. The rationale behind each decision is recorded in the [ADRs](decisions/README.md).

## Modules and layers

The rules for modules and layers are defined in [0010](decisions/0010-module-boundaries-and-layers.md), and a row is added to the table whenever a module is created.

| Layer | Module      | Responsibility                   | Status  |
| ----- | ----------- | -------------------------------- | ------- |
| 0     | `math`      | Vectors, quaternions, matrices   | Created |
| 0     | `gpu`       | WebGPU device and resources      | Created |
| 1     | `scene`     | Scene hierarchy and transforms   | Created |
| 1     | `input`     | Keyboard and mouse input         | Created |
| 2     | `cameras`   | Cameras and projections          | Created |
| 2     | `geometry`  | Geometries and vertex attributes | Created |
| 3     | `shaders`   | Shader descriptors, shared code  | Created |
| 4     | `materials` | Descriptions of surfaces         | Created |
| 5     | `meshes`    | Renderable components            | Created |
| 6     | `renderer`  | Rendering of a scene to a canvas | Created |

The planned module is `lights` in layer 2.

Three areas of the repository lie outside the layers: `src/testing` holds helpers used only by tests, `scripts/` holds the development tooling, and `examples/` holds one example per milestone.

## Stages

The code style orders the files and the types of a module by the stages that this table lists ([code-style.md](code-style.md#stages)). A module that the table omits has no stages.

| Module  | Stages                                                                   |
| ------- | ------------------------------------------------------------------------ |
| `input` | system, device, control, source, modifier, trigger, mapping, action, action state |

## Milestones

A milestone is a vertical slice of the library that ends in a runnable example in `examples/`.

| # | Example              | Scope                                                                                                                            | Status  |
| - | -------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1 | `01-cube`            | A rotating cube. `math` only; raw WebGPU; view and projection as plain `Matrix4`.                                                | Done    |
| 2 | `02-hierarchy`       | A hierarchy of cubes and a camera node. `scene`; raw WebGPU; import checks; CI, added last.                                      | Done    |
| 3 | `03-renderer`        | The scene of `02-hierarchy` through the public API. `gpu`, `renderer`, components, `cameras`, `geometry`, `materials`, `meshes`. | Done    |
| 4 | `04-input`           | Keyboard and mouse input through actions and mapping contexts. `input`; a first-person camera that the example computes.         | Done    |
| 5 | `05-camera-controls` | Orbit and fly camera controllers on top of `input`.                                                                              | Planned |
| 6 | `06-lighting`        | `lights` and lit materials.                                                                                                      | Planned |
| 7 | `07-assets`          | Textures and model loading from glTF.                                                                                            | Planned |

Shadows, a frame graph, culling, and instancing follow these milestones and are not yet scheduled.

Until `renderer` exists, an example calls WebGPU directly, since the WebGPU restriction of [0010](decisions/0010-module-boundaries-and-layers.md) applies only to `src/`.

## Open questions

This table lists the questions that span several modules; a question confined to one module is kept in the plan of that module.

| Topic              | Question                                                                    | Resolved in        |
| ------------------ | --------------------------------------------------------------------------- | ------------------ |
| Camera controllers | Which module and layer hold camera controllers                              | ADR of milestone 5 |
| Asset loading      | Which module holds the texture and model loaders                            | ADR of milestone 7 |
