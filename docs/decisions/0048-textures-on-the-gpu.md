# 0048. Textures on the GPU

- Status: Proposed
- Date: 2026-12-29

## Context

This ADR decides when and how the renderer uploads a texture, how it creates the mip levels, and how it creates samplers. It also decides how a test renders a texture.

A `Texture` holds its pixels in the memory of the CPU ([0047](0047-textures-and-samplers.md)). It holds only the full image, which is mip level 0. WebGPU has no function that creates the other mip levels. In Bevy, an image that is loaded from a PNG file or a JPEG file has no other mip levels. Filament creates them when the consumer calls `generateMipmaps`.

The decision builds on these ADRs:

- [0004](0004-frame-phases.md), frame phases: the prepare phase creates and updates GPU resources. The render phase executes the passes.
- [0021](0021-render-device.md), render device: `RenderDevice` is the single entry point for creating GPU resources.
- [0022](0022-render-device-resources.md), device resources: `RenderDeviceTexture` holds the default view of its texture. A resize retains the number of mip levels. The creation of other views is introduced when the renderer first requires it.
- [0036](0036-color-and-tone-mapping.md), color: a view with the suffix `-srgb` encodes every value that a pass writes.
- [0037](0037-golden-image-tests.md), image tests: tests run in Node on the package `webgpu`. A result that can be derived by hand is compared with the pixels.
- [0043](0043-standard-material.md), prepare phase: the prepare phase consists of parts, each of which owns the GPU resources of one subject. It holds the records of the objects of a consumer in fields of the kind `WeakMap`.
- [0045](0045-msaa.md), MSAA: when a resize cannot perform a change of a texture, the prepare phase replaces the texture.
- [0047](0047-textures-and-samplers.md), textures: a texture has a version, a size that can change, a color space, and a source. The source is an `ImageBitmap` or an array of bytes. A `TextureSampler` has a version.

## Decision

### Upload

- The prepare phase uploads a texture when a frame first uses the texture. It uploads the texture again when the version of the texture differs from the uploaded version.
- Several materials that share a texture cause one upload.
- The format of the GPU texture is `rgba8unorm-srgb` for the color space `SRGB` and `rgba8unorm` for `LINEAR`.
- The queue copies bytes with `writeTexture` and an `ImageBitmap` with `copyExternalImageToTexture`. Both functions leave the bytes unchanged in either format.
- Before the upload of an `ImageBitmap`, the prepare phase verifies that it is open. For a closed `ImageBitmap`, whose width is 0, `render` throws an `Error`.
- The prepare phase uploads nothing for a texture without pixels. The material treats it as a missing texture.
- New pixels of the same size go into the same GPU texture.
- For pixels of another size, the prepare phase destroys the GPU texture and creates another one. A resize cannot perform this change, because it retains the number of mip levels (0022).
- `RenderDevice` gains the method `createMipmappedTexture(width, height, format)`. The texture has all mip levels. A shader can read it, the queue can write to it, and a pass can render into it.
- `RenderDeviceTexture` gains the methods `writeBytes` and `writeImageBitmap`, which write mip level 0. It also gains the method `createMipLevelView`, which returns a view of one mip level.

### Mip levels

- Every texture has all mip levels, down to a size of 1 by 1. The renderer creates them without an action of the consumer.
- Each mip level has half the width and half the height of the previous mip level, rounded down, and at least 1.
- One render pass draws each mip level from the previous one. A linear sampler reads the previous mip level between four texels, which yields their average.
- The GPU decodes and encodes the values of an `-srgb` format, so the average is an average of linear values.
- The prepare phase creates the mip levels directly after the upload.
- The passes of one texture have a command encoder of their own, which the prepare phase submits directly after the upload. An error of one texture therefore does not affect the mip levels of another texture.
- The prepare phase records the uploaded version of a texture only after this submission. When an exception interrupts the phase, the next frame repeats the upload.
- The prepare phase encodes only commands that fill GPU resources. The render phase encodes every command that draws the image of the frame. This rule clarifies 0004.

### Samplers

- The renderer creates one `GPUSampler` for each distinct set of settings and retains it.
- The renderer passes the anisotropy 1 to WebGPU when a filter of the sampler is not `LINEAR`, because WebGPU rejects a greater value.
- A texture that a material holds without a sampler uses a sampler with the default settings.

### Tests

- The tests on a device create their textures from bytes, because Node has no `ImageBitmap`.
- A test on a fake device verifies the arguments of `copyExternalImageToTexture`. The examples verify the result by eye.

### Rejected alternatives

- Mip levels that a compute shader creates, as in Bevy: a compute shader cannot write into a format with the suffix `-srgb`, so the shader would repeat the transfer function. A compute shader is faster for large textures, and it can replace the passes without a change of the public API.
- Mip levels that the CPU creates: JavaScript reads the pixels of an `ImageBitmap` only through a canvas. The CPU would also repeat work that the GPU performs faster.
- One command encoder for the mip levels of all textures of a frame: the GPU rejects every command of an encoder that contains one invalid command. One texture that exceeds a limit would leave all other new textures without mip levels.
- Mip levels on request, as in Bevy and Filament: a texture without them flickers at a distance. A consumer who forgets the request would receive no error.
- An upload in the method that assigns the pixels: a `Texture` knows no device. Two renderers can also use one texture.
- Mip levels that the render phase creates: the render phase would own a part of the content of a resource, whereas 0036 gives all resources to the prepare phase.
- A method `resize` of `RenderDeviceTexture` that computes a new number of mip levels: the class cannot distinguish a texture of 1 by 1 texel with all mip levels from a texture that needs only one.
- A `GPUSampler` for each `TextureSampler`: many equal samplers would exist, although a program requires only a few different ones.

## Consequences

- This ADR answers the question of 0037 on the tests that require `createImageBitmap`.
- The first frame that uses a texture takes longer than the following frames.
- The mip levels increase the memory of a texture by a third. A texture of 2048 by 2048 pixels occupies about 22 MB on the GPU.
- The browser releases the GPU texture of an unreachable `Texture` at an unspecified time, as it does for a vertex buffer. Milestone 8 introduces an explicit release.
- A consumer that changes the size of a texture on every frame causes a new GPU texture on every frame.
- When a size is odd, a mip level is not the exact average of the previous one, because four texels do not cover it completely.
- A texture that exceeds the limit `maxTextureDimension2D` of the device causes a GPU error, which the listeners of the renderer receive. The default limit is 8192 texels for the width and for the height. The GPU also rejects the commands of the render phase, so the frame draws nothing.
- An `ImageBitmap` whose pixels the browser does not permit the page to read causes a `SecurityError` in `render`.
- A consumer that closes an `ImageBitmap` after its upload notices the mistake only when a new renderer uploads the texture.
- The methods `writeBytes` and `writeImageBitmap` return nothing, as `RenderDeviceBuffer.write` does. They join the exceptions of [api-conventions.md](../api-conventions.md#methods). The term `mip` joins the vocabulary of that document.
- The average also includes the color of transparent pixels. Milestone 8 decides whether this effect requires a correction, together with transparency.
- The average of the normals of a normal map is shorter than 1. The ADR on normal maps decides how the shader handles this effect.
