# Architecture decision records

An architecture decision record (ADR) states one decision of the project together with its reasons. The format of an ADR follows [Michael Nygard, 2011](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions). The text of an ADR follows [writing-style.md](../writing-style.md).

Each ADR is stored in a file named `NNNN-kebab-title.md`. A number is never reused. An ADR starts as `Proposed` and then becomes either `Accepted` or `Rejected`. An `Accepted` ADR can later become `Superseded by NNNN` or `Deprecated`.

A change to the set of modules, the layers, the import rules, or the toolchain requires an ADR. A change to a rule that an existing ADR states also requires an ADR. By contrast, a change to the code style, the API conventions, or the architecture document requires no ADR when the change contradicts no ADR. A module that the architecture document already plans is created without an ADR.

After an `Accepted` ADR is merged into `main`, the ADR is immutable. Only its Status line can change after the merge. An editorial correction that preserves the meaning, such as a correction of a typo, a link, or a character, is also allowed. A decision that changes is therefore recorded in a new ADR, which supersedes the old one.

An `Accepted` ADR builds only on `Accepted` ADRs, although it can refer to superseded ADRs as history.

## Template

Each ADR follows this template. The list after the template states the rules of each part.

```markdown
# NNNN. Title

- Status: Proposed
- Date: YYYY-MM-DD

## Context

The question that requires a decision, and the decisions that it builds on.

## Decision

The statements of the decision, followed by the rejected alternatives.

## Consequences

The effects of the decision that a reader does not expect.
```

An ADR is as short as its decision allows.

- **Context** states the question in a few sentences. It then lists each ADR that the decision builds on. A list item starts with the label "[NNNN](...), <topic>:" and states the fact that the decision takes from that ADR. So the reader does not have to open the linked ADR.
- **Decision** states the decision as a list of short statements. Subheadings group the statements when the decision covers several topics. A reason accompanies a statement only when the statement is not obvious without it.
- **Rejected alternatives** is the last subsection of **Decision**. It lists only the alternatives that were seriously considered. Each list item names an alternative in its label and states the strongest reason against that alternative first. Further reasons can follow.
- **Consequences** lists only the effects that a reader does not expect. It also lists the questions that the ADR resolves and the decisions that it defers.

Apart from its label, every list item of an ADR holds complete sentences.

## Index

The index lists the number, the title, and the status of each ADR.

| ADR                                            | Title                                 | Status             |
| ---------------------------------------------- | ------------------------------------- | ------------------ |
| [0001](0001-record-architecture-decisions.md)  | Record architecture decisions         | Accepted           |
| [0002](0002-webgpu-only.md)                    | WebGPU only                           | Accepted           |
| [0003](0003-scene-graph-with-components.md)    | Scene graph with components           | Accepted           |
| [0004](0004-frame-phases.md)                   | Frame phases and render world         | Accepted           |
| [0005](0005-math-conventions.md)               | Math conventions                      | Accepted           |
| [0006](0006-transform-change-tracking.md)      | Transform change tracking             | Superseded by 0015 |
| [0007](0007-runtime-encapsulation.md)          | Runtime encapsulation and inheritance | Superseded by 0018 |
| [0008](0008-const-objects-over-enums.md)       | Const objects instead of enums        | Superseded by 0025 |
| [0009](0009-toolchain.md)                      | Toolchain                             | Superseded by 0017 |
| [0010](0010-module-boundaries-and-layers.md)   | Module boundaries and layers          | Superseded by 0039 |
| [0011](0011-colocated-tests.md)                | Colocated tests                       | Accepted           |
| [0012](0012-examples-via-public-api.md)        | Examples via the public API           | Superseded by 0017 |
| [0013](0013-reversed-z-depth.md)               | Reversed-Z depth                      | Accepted           |
| [0014](0014-scene-and-scene-nodes.md)          | Scene and scene nodes                 | Accepted           |
| [0015](0015-transform-versions.md)             | Transform versions                    | Superseded by 0035 |
| [0016](0016-examples-on-github-pages.md)       | Examples on GitHub Pages              | Superseded by 0017 |
| [0017](0017-toolchain-and-examples.md)         | Toolchain and examples                | Accepted           |
| [0018](0018-encapsulation-and-inheritance.md)  | Encapsulation and inheritance         | Superseded by 0033 |
| [0019](0019-scene-components.md)               | Scene components                      | Superseded by 0026 |
| [0020](0020-gpu-layer-scope.md)                | Scope of the GPU layer                | Accepted           |
| [0021](0021-render-device.md)                  | Render device                         | Accepted           |
| [0022](0022-render-device-resources.md)        | Render device resources               | Accepted           |
| [0023](0023-camera-and-projection.md)          | Camera and projection                 | Accepted           |
| [0024](0024-geometry-and-vertex-data.md)       | Geometry and vertex data              | Accepted           |
| [0025](0025-frozen-enum-objects.md)            | Frozen enum objects                   | Accepted           |
| [0026](0026-scene-components-and-meshes.md)    | Scene components and meshes           | Accepted           |
| [0027](0027-renderer.md)                       | Renderer                              | Superseded by 0038 |
| [0028](0028-materials-and-shaders.md)          | Materials and shaders                 | Superseded by 0043 |
| [0029](0029-render-world-and-gpu-resources.md) | Render world and GPU resources        | Superseded by 0043 |
| [0030](0030-code-style-reasons.md)             | Reasons for code style rules          | Accepted           |
| [0031](0031-input-system.md)                   | Input system                          | Accepted           |
| [0032](0032-input-devices.md)                  | Input devices                         | Accepted           |
| [0033](0033-scene-component-lifecycle.md)      | Scene component lifecycle             | Accepted           |
| [0034](0034-controllers.md)                    | Controllers                           | Accepted           |
| [0035](0035-scene-update-pass.md)              | Scene update pass                     | Accepted           |
| [0036](0036-color-and-tone-mapping.md)         | Color and tone mapping                | Accepted           |
| [0037](0037-golden-image-tests.md)             | Golden image tests                    | Accepted           |
| [0038](0038-renderer-and-render-views.md)      | Renderer and render views             | Accepted           |
| [0039](0039-module-boundaries-and-layers.md)   | Module boundaries and layers          | Accepted           |
| [0040](0040-lights.md)                         | Lights                                | Accepted           |
| [0041](0041-color.md)                          | Color                                 | Accepted           |
| [0042](0042-exposure.md)                       | Exposure                              | Accepted           |
| [0043](0043-standard-material.md)              | Standard material                     | Accepted           |
| [0044](0044-predefined-shapes.md)              | Predefined shapes                     | Accepted           |
| [0045](0045-msaa.md)                           | MSAA                                  | Accepted           |
| [0046](0046-transforms.md)                     | Transforms                            | Proposed           |
| [0047](0047-textures-and-samplers.md)          | Textures and samplers                 | Proposed           |
| [0048](0048-textures-on-the-gpu.md)            | Textures on the GPU                   | Proposed           |
| [0049](0049-standard-material-textures.md)     | Standard material textures            | Proposed           |
