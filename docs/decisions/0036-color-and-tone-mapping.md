# 0036. Color and tone mapping

- Status: Proposed
- Date: 2026-12-14

## Context

Milestone 6 introduces lights and a metallic-roughness material ([architecture.md](../architecture.md#milestones)). Lighting is computed in linear color, and its results exceed the range of a display. The renderer of milestone 3, however, draws a frame in one pass directly into the texture of the canvas, in the format that the browser prefers, and writes the output of a shader without any encoding. Before lights are written, it has to be decided where the renderer stores the result of the lighting, how it maps that result to the range of a display, how it encodes the result for the display, and which object selects the mapping.

The answers build on these decisions:

- [0004](0004-frame-phases.md), frame phases: the render phase executes the passes of a frame, and a frame graph replaces it later.
- [0022](0022-render-device-resources.md), device resources: a texture is resized by a replacement, and a resize to the current size does nothing.
- [0025](0025-frozen-enum-objects.md), enum objects: an enumeration is an object literal frozen with `Object.freeze`, from which its union type is derived.
- [0028](0028-materials-and-shaders.md), shaders: a shader includes shared parts of WGSL code through a template literal, and the variants of one shader require a new ADR.
- [0029](0029-render-world-and-gpu-resources.md), render world: the prepare phase creates each pipeline when a frame first requires it and retains it, and every pipeline that draws the batches of materials has the same pipeline layout.
- [0038](0038-renderer-and-render-views.md), renderer: the renderer resizes its depth texture to the size of the canvas at the start of every `render`, a setting that belongs to one view of a scene is a member of `RenderView` and never mutable state of the renderer or a member of the camera, the extract phase is the only phase that reads the render view and its camera, and the clear color is a constant of the renderer.

## Decision

### Color

- Every shader computes in linear color. A material writes linear values, and every value that a shader reads from the HDR target is linear.
- The renderer encodes the color of a frame into sRGB once, when the frame reaches the canvas.

### HDR target

- The main pass of a frame draws into an HDR target instead of the texture of the canvas. The HDR target is a texture of the format `rgba16float`, into which WebGPU renders, blends, and filters without an optional feature.
- The HDR target has the size of the canvas, and the renderer resizes it at the start of every `render` together with the depth texture.
- The HDR target holds exposed values. The exposure is applied where light is computed, before a value is written, and not in the tone mapping pass. In physical units, the luminance of a specular highlight of the sun or of the disk of the sun exceeds 65504, the largest value of a 16-bit float, so a value that is exposed only at the end of a frame can overflow the target. Filament applies the exposure at the same place and calls this pre-exposure (Filament documentation, section "Pre-exposed lights"), where it also keeps arithmetic in half precision within range. The shaders of the library compute in 32-bit floats, so only the storage of a value is at risk.
- The clear color is a linear value of the HDR target.
- `RenderDevice` gains a method that creates a texture of a given size and format into which a pass renders and from which a shader reads.

### Tone mapping pass

- A second render pass follows the main pass in the same command encoder. It reads the HDR target, applies the tone mapper of the render view, and writes the result into the canvas.
- The pass draws one triangle that covers the canvas, and the vertex shader generates the triangle from the vertex index, so the pass binds no vertex buffer. The HDR target and the canvas have the same size, so the shader reads texels with `textureLoad` and requires no sampler.
- The pipelines of the pass share a pipeline layout of their own, with one bind group that holds the HDR target. The shared layout of 0029 remains the layout of every pipeline that draws the batches of materials, the only pipelines that 0029 decides.
- The order of the two passes is fixed in the render phase.
- The shader code of the pass belongs to the module `renderer`, since it is a part of the renderer and neither a material nor code that the shaders of materials share.

### Encoding for the display

- The context of the canvas is configured with the format that the browser prefers, which is `bgra8unorm` or `rgba8unorm`, and with the same format with the suffix `-srgb` in `viewFormats`. The context of a canvas accepts no format with this suffix as its own format.
- The tone mapping pass writes into a view of the texture of the canvas in the `-srgb` format, and its pipelines target that format, so the GPU encodes every value with the sRGB transfer function as it writes the value.

### Tone mappers

- The module `renderer` provides the enum object `ToneMapper` with the values `PBR_NEUTRAL`, `ACES`, and `AGX`.
- `RenderView` provides the getter `toneMapper` and the method `setToneMapper`, which throws a `RangeError` for a value that is not a `ToneMapper`, and a new render view uses `PBR_NEUTRAL`. The tone mapper is a setting of one view, as 0038 requires.
- Each tone mapper implements one source. `PBR_NEUTRAL` implements the Khronos PBR Neutral tone mapper, `ACES` implements the fit by Stephen Hill of the ACES reference rendering transform and output transform, and `AGX` implements the polynomial approximation by Benjamin Wrensch of the AgX display transform by Troy Sobotka.
- The code that all tone mappers share is a part of shader code in a file of its own. Each tone mapper is a variant of the shader of the pass: a complete shader that includes this part, and a lookup table of the module `renderer` maps each value of `ToneMapper` to its shader. The shaders live in the file of the table ([code-style.md](../code-style.md#shaders)). The function of the table accepts a `ToneMapper`, so a value without a shader fails the type check.
- The extract phase copies the tone mapper of the render view into the frame packet. The prepare phase creates one pipeline of the tone mapping pass for each tone mapper when a frame first requires that tone mapper, and it retains the pipeline.

### Rejected alternatives

- Encoding in the shader of the tone mapping pass: the shader would repeat the sRGB transfer function that the GPU already implements and with which it decodes the textures of milestone 7.
- The format `rg11b10ufloat` for the HDR target: it halves the memory, but it renders only with the optional feature `rg11b10ufloat-renderable`.
- Tone mapping in the shader of each material: a blended surface would mix values that are already mapped, and later passes over the image of a frame, such as bloom, require the values before the mapping.
- Exposure in the tone mapping pass: the HDR target would hold values that overflow it.
- A single tone mapper as a constant of the renderer: no tone mapper suits every scene, since PBR Neutral preserves the base colors of materials, whereas AgX keeps the highlights of a scene with high contrast natural.
- A tone mapper as an option of the renderer: it would apply to every view of the renderer, which 0038 excludes for a setting of a view.
- One pipeline for all tone mappers, which selects the tone mapper by a uniform value: every new tone mapper would enlarge a shader that all tone mappers share.

## Consequences

- The colors of `NormalMaterial` pass through the tone mapping and the encoding, so the examples `03-renderer`, `04-input`, and `05-controllers` appear lighter and paler.
- A clear color whose channels are all 1 appears as a light gray of about 240 out of 255 after `PBR_NEUTRAL` and the encoding.
- Every frame costs a second pass and the memory of the HDR target, 8 bytes per pixel or about 16 MB for a canvas of 1920 by 1080 pixels.
- The pipelines of the materials target `rgba16float` instead of the format of the canvas.
- The multisampling of milestone 7 resolves into the HDR target before the tone mapping pass.
- A frame graph is introduced only when the set of passes stops being fixed.
- The format `rg11b10ufloat` for the HDR target is reconsidered on measurements.
- The form of the exposure is decided together with the lights.
- A tone mapper that a consumer defines is not supported, since it would require a public contract for the WGSL of the pass. It requires a new ADR.
- The acronyms `PBR`, `SRGB`, and `ACES` and the name `AgX` join the vocabulary of [api-conventions.md](../api-conventions.md#vocabulary), and the sources of the tone mappers join [references.md](../references.md).
