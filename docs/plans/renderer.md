# renderer

Goal: the golden image tests, the render view, the color output, and the tone mapping of milestone 6 ([architecture.md](../architecture.md#milestones)), as [0039](../decisions/0039-module-boundaries-and-layers.md), [0037](../decisions/0037-golden-image-tests.md), [0038](../decisions/0038-renderer-and-render-views.md), and [0036](../decisions/0036-color-and-tone-mapping.md) define. The items of lights and materials join this plan with their ADRs.

This plan relies on the module `gpu`.

## Golden image tests

- [x] The package `webgpu` as a development dependency with an exactly pinned version
- [x] The exception for `src/testing` in `scripts/import-rules.ts`
- [x] A helper that creates a `RenderDevice` on a device of the package with the preferred canvas format `rgba8unorm`, and that destroys the device and releases the package when the tests of a file end
- [x] A fake canvas whose context is a fake `GPUCanvasContext`
- [x] Helpers that write and read PNG files with 8-bit RGBA pixels
- [x] A comparison helper with a tolerance, the command `UPDATE_GOLDEN_IMAGES=1 npm test`, and the output of a mismatch into `test-output/`
- [x] `test-output/` in `.gitignore`
- [x] The installation of `mesa-vulkan-drivers` and the upload of `test-output/` in the workflow `Continuous Integration`
- [x] The golden images in the description of `src/testing` in `architecture.md`, and the update command in `README.md`

## Render view

- [x] The class `RenderView` with the constructor that accepts a scene and a camera, the getters `scene` and `camera`, and the methods `setScene` and `setCamera`
- [x] The enum object `ToneMapper` with the values `PBR_NEUTRAL`, `ACES`, and `AGX` ([0025](../decisions/0025-frozen-enum-objects.md))
- [x] The getter `toneMapper` of `RenderView`, which returns `PBR_NEUTRAL` for a new render view
- [x] The method `setToneMapper` of `RenderView`, with a `RangeError` for a value that is not a `ToneMapper`
- [x] `render(renderView)` in place of `render(scene, camera)`, with the extract phase as the only phase that reads the render view
- [x] The exports of `RenderView` and `ToneMapper` in `src/renderer/index.ts` and `src/index.ts`
- [x] A render view in the examples `03-renderer`, `04-input`, and `05-controllers`

## HDR target

- [x] The method `createColorTargetTexture` of `RenderDevice`, which creates a texture of a given size and format into which a pass renders and from which a shader reads
- [x] The depth texture moves from the render phase to the prepare phase, which receives the size of the canvas from `render`
- [x] An HDR target of the format `rgba16float` with the size of the canvas, owned by the prepare phase and resized together with the depth texture at the start of the prepare phase of every frame
- [x] The frame resources hold the views of the HDR target and of the depth texture, from which the render phase builds the attachments of its passes
- [x] The main pass draws into the HDR target and clears it to the clear color as a linear value
- [x] The pipelines of the materials target `rgba16float` ([0036](../decisions/0036-color-and-tone-mapping.md))

## Canvas

- [x] The configuration of the canvas context with the preferred format with the suffix `-srgb` in `viewFormats`
- [x] The getter `preferredCanvasViewFormat` of `RenderDevice`, which returns the preferred canvas format with the suffix `-srgb`
- [x] A view of the texture of the canvas in the `-srgb` format on every frame

## Tone mapping pass

- [x] The extract phase copies the tone mapper of the render view into the frame packet
- [x] The part of shader code that all tone mappers share: a triangle generated from the vertex index and a read of the HDR target with `textureLoad`
- [x] A lookup table typed by `ToneMapper` that maps each tone mapper to its complete shader, with the shared part and the shaders in the file of the table
- [x] A pipeline layout of the pass with one bind group that holds the HDR target
- [x] The bind group of the HDR target in the frame resources, which the prepare phase creates again when the version of the HDR target changes ([0022](../decisions/0022-render-device-resources.md))
- [x] The prepare phase creates the pipeline of a tone mapper when a frame first requires it and retains the pipeline, with the `-srgb` format of the canvas as its target, and it places the pipeline of the tone mapper of the frame in the frame resources
- [x] The render phase encodes the tone mapping pass after the main pass in the same command encoder

## Tone mappers

- [x] `PBR_NEUTRAL` after the Khronos PBR Neutral tone mapper
- [x] `ACES` after the fit by Stephen Hill
- [x] `AGX` after the polynomial approximation by Benjamin Wrensch

## Shaders

- [ ] An ADR that supersedes [0028](../decisions/0028-materials-and-shaders.md) with the rule of [code-style.md](../code-style.md#shaders) that a WGSL `const` is named in CONSTANT_CASE: the ADR of the metallic-roughness material if it revises 0028, or an ADR of its own otherwise, after which the row `WGSL constants` leaves the open questions of [architecture.md](../architecture.md#open-questions)

## Out of scope

Multisampling, a frame graph, views into textures, several render views of one canvas, tone mappers that a consumer defines, output to HDR displays, bloom.
