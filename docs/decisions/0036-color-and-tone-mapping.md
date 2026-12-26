# 0036. Color and tone mapping

- Status: Proposed
- Date: 2026-12-14

## Context

This ADR decides where the renderer stores the result of the lighting and how it maps this result to the range of a display. It also decides how the renderer encodes the result for the display and which object selects the mapping.

Milestone 6 introduces lights and a metallic-roughness material ([architecture.md](../architecture.md#milestones)). The results of the lighting are linear colors that exceed the range of a display. The renderer of milestone 3 draws a frame in one pass directly into the texture of the canvas. This texture has the format that the browser prefers. The renderer of milestone 3 writes the output of a shader without any encoding.

The decision builds on these ADRs:

- [0004](0004-frame-phases.md), frame phases: the render phase executes the passes of a frame. A frame graph replaces this phase later.
- [0022](0022-render-device-resources.md), device resources: a resize of a texture replaces the texture. A resize to the current size does nothing. The getter `version` reveals a replacement to a consumer that retains a bind group created from the texture.
- [0025](0025-frozen-enum-objects.md), enum objects: an enumeration is an object literal frozen with `Object.freeze`, from which its union type is derived.
- [0028](0028-materials-and-shaders.md), shaders: a shader includes shared parts of WGSL code through a template literal. The variants of one shader require a new ADR. The module `shaders` holds the code that the shaders of materials share, such as the declarations of the bind groups that the renderer creates. This module lies below `materials` and `renderer`.
- [0029](0029-render-world-and-gpu-resources.md), render world: the prepare phase creates the pipelines and retains them between frames. The result of the prepare phase is the frame resources, which hold the bind groups of a frame. The prepare phase creates the bind group of the meshes again when their buffer is replaced.
- [0038](0038-renderer-and-render-views.md), renderer: the renderer resizes its depth texture to the size of the canvas at the start of every `render`. A setting that can differ between two views of the same scene through the same camera is a member of `RenderView`. Such a setting is never mutable state of the renderer or a member of the camera. The clear color is a member of `RenderView`. The extract phase is the only phase that reads the render view and its camera.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: a module imports another module only from a lower layer.

## Decision

### Color

- Every shader computes in linear color. A material therefore writes linear values.
- The renderer encodes the color of a frame into sRGB once, when the frame reaches the canvas.

### HDR target

- The main pass of a frame draws into the HDR target, a texture of the format `rgba16float`. WebGPU renders, blends, and filters this format without an optional feature.
- The HDR target has the size of the canvas.
- The HDR target holds linear, exposed values. The exposure is applied where light is computed, before a value is written.
- The largest value of a 16-bit float is 65504. In physical units, the luminance of the disk of the sun or of a specular highlight of the sun exceeds this value. A luminance that is exposed only at the end of a frame can therefore overflow the HDR target.
- Filament also applies the exposure where light is computed and calls this pre-exposure (Filament documentation, section "Pre-exposed lights"). In Filament, the pre-exposure also keeps arithmetic in 16-bit floats within range. The shaders of the library compute in 32-bit floats, so only the storage of a value is at risk.
- The clear color is a linear value of the HDR target.
- `RenderDevice` gains a method that creates a texture of a given size and format into which a pass renders and from which a shader reads.

### Tone mapping pass

- A second render pass, the tone mapping pass, follows the main pass in the same command encoder. The tone mapping pass reads the HDR target, applies the tone mapper of the render view, and writes the result into the canvas.
- The tone mapping pass draws one triangle that covers the canvas. The vertex shader generates the triangle from the vertex index, so the pass binds no vertex buffer.
- The HDR target and the canvas have the same size, so the shader reads texels with `textureLoad` and requires no sampler.
- The pipelines of the tone mapping pass share a pipeline layout of their own, with one bind group that holds the HDR target. [0043](0043-standard-material.md) decides the layouts of the pipelines that draw the batches of materials.
- The render phase fixes the order of the two passes.
- The shader code of the tone mapping pass belongs to the module `renderer`, because it is a part of the renderer. This code is neither a material nor code that the shaders of materials share.

### Resources of a frame

- The prepare phase owns the GPU resources of a frame. These resources include the depth texture, the HDR target, the bind group of the HDR target, and the pipelines of both passes. The render phase owns none of these resources and only encodes the passes.
- On every frame, the prepare phase first resizes the depth texture and the HDR target to the size of the canvas. The method `render` passes this size to the prepare phase.
- The prepare phase creates the bind group of the HDR target again when the version of the HDR target changes.
- The frame resources hold the views of the depth texture and of the HDR target. The render phase builds the attachments of the main pass from these views.
- The frame resources also hold the bind group of the HDR target and the pipeline of the tone mapper of the frame.
- The prepare phase does not own the texture of the canvas, because the context of the canvas provides a new texture on every frame. The render phase obtains this texture from the context when it encodes the tone mapping pass.

### Encoding for the display

- The renderer configures the context of the canvas with the format that the browser prefers, which is `bgra8unorm` or `rgba8unorm`. The property `viewFormats` of the configuration holds the same format with the suffix `-srgb`. The context of a canvas accepts no format with this suffix as its own format.
- The tone mapping pass writes into a view of the texture of the canvas in the `-srgb` format. The pipelines of the pass target that format, so the GPU encodes every value with the sRGB transfer function as it writes the value.

### Tone mappers

- The module `renderer` provides the enum object `ToneMapper` with the values `PBR_NEUTRAL`, `ACES`, and `AGX`.
- `RenderView` provides the getter `toneMapper` and the method `setToneMapper`, because the tone mapper is a setting of one view (0038). The method throws a `RangeError` for a value that is not a `ToneMapper`.
- A new render view uses `PBR_NEUTRAL`.
- `PBR_NEUTRAL` implements the Khronos PBR Neutral tone mapper.
- `ACES` implements the fit by Stephen Hill of the ACES reference rendering transform and output transform.
- `AGX` implements the polynomial approximation by Benjamin Wrensch of the AgX display transform by Troy Sobotka.
- The shader of the tone mapping pass has one variant for each tone mapper. Each variant is a complete shader that includes a part of shader code that all tone mappers share.
- A lookup table of the module `renderer` maps each value of `ToneMapper` to its shader. The shared part and the shaders live in the file of the table ([code-style.md](../code-style.md#shaders)).
- The function that reads the table accepts a `ToneMapper`, so a value without a shader fails the type check.
- The extract phase copies the tone mapper of the render view into the frame packet.
- The prepare phase creates the pipeline of a tone mapper when a frame first requires that tone mapper, and retains the pipeline.

### Rejected alternatives

- Encoding in the shader of the tone mapping pass: the shader would repeat the sRGB transfer function, which the GPU already implements. The GPU also decodes the textures of milestone 7 with this function.
- The format `rg11b10ufloat` for the HDR target: a pass renders into this format only with the optional feature `rg11b10ufloat-renderable`. The format would halve the memory of the HDR target.
- Tone mapping in the shader of each material: a blended surface would mix values that are already mapped. Later passes over the image of a frame, such as bloom, also require the values before the mapping.
- Exposure in the tone mapping pass: the HDR target would hold values that overflow it.
- A single tone mapper as a constant of the renderer: no tone mapper suits every scene. PBR Neutral preserves the base colors of materials, whereas AgX keeps the highlights of a scene with high contrast natural.
- A tone mapper as an option of the renderer: it would apply to every view of the renderer. 0038 excludes this for a setting of a view.
- One pipeline for all tone mappers, which selects the tone mapper by a uniform value: every new tone mapper would enlarge a shader that all tone mappers share.
- The shaders of the tone mappers in the module `shaders`, so that one module holds all shader code except that of materials: `shaders` cannot import `ToneMapper`, so the table would remain in `renderer`. The module `shaders` would then export these shaders only for the table, although they share nothing with materials.
- The part that all tone mappers share in a file of its own: no file other than the file of the table includes it.
- The HDR target and its bind group in the render phase, beside the depth texture of milestone 3: the prepare phase and the render phase would share the bind group layout of the tone mapping pass. The prepare phase requires this layout for the pipelines, and the render phase would require it for the bind group. Two phases would also create bind groups.
- The depth texture in the render phase and the HDR target in the prepare phase: two phases would resize two textures that always change their size together. The ownership of the resources of a frame would also follow no single rule.

## Consequences

- The colors of `NormalMaterial` pass through the tone mapping and the encoding, so the examples `03-renderer`, `04-input`, and `05-controllers` appear lighter and paler.
- A clear color whose components are all 1 appears as a light gray of about 240 out of 255 after `PBR_NEUTRAL` and the encoding.
- Every frame costs a second pass and the memory of the HDR target. This memory is 8 bytes per pixel, or about 17 MB for a canvas of 1920 by 1080 pixels.
- The pipelines of the materials target `rgba16float`, so they no longer depend on the format of the canvas.
- The depth texture moves from the render phase to the prepare phase.
- A later pass, such as bloom, adds its resources to the prepare phase and to the frame resources. The render phase gains only the encoding of that pass.
- The multisampling of milestone 7 resolves into the HDR target before the tone mapping pass.
- A frame graph is introduced only when the set of passes stops being fixed.
- [0042](0042-exposure.md) decides which object holds the exposure and which quantities control it.
- The library does not support a tone mapper that a consumer defines. Such a tone mapper would require a public contract for the WGSL of the tone mapping pass, so it requires a new ADR.
- The acronyms `PBR`, `SRGB`, and `ACES` and the name `AgX` join the vocabulary of [api-conventions.md](../api-conventions.md#vocabulary). The sources of the tone mappers join [references.md](../references.md).
