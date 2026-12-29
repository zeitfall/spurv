# gpu

Goal: the GPU textures with mip levels and the samplers that the renderer requires, for milestone 7 ([architecture.md](../architecture.md#milestones)), as [0048](../decisions/0048-textures-on-the-gpu.md) decides.

## Textures

- [ ] `RenderDevice.createSampledTexture` creates a texture of the given size and format with all mip levels ([0048](../decisions/0048-textures-on-the-gpu.md#upload)).
- [ ] Tests verify the number of mip levels for the sizes 1 by 1, 4 by 4, 5 by 3, and 256 by 1.
- [ ] `RenderDeviceTexture.writeBytes` writes the given bytes into mip level 0.
- [ ] `RenderDeviceTexture.writeImageBitmap` copies the given `ImageBitmap` into mip level 0.
- [ ] A test on a fake device verifies the arguments of `copyExternalImageToTexture`.
- [ ] `RenderDeviceTexture.createMipLevelView` returns a view of exactly one mip level.
- [ ] The exceptions in [api-conventions.md](../api-conventions.md#methods) contain `writeBytes` and `writeImageBitmap`, and the vocabulary contains `mip`.

## Samplers

- [ ] `RenderDevice.createSampler` creates a `GPUSampler` with the given descriptor.

## Out of scope

The explicit release of GPU resources by a consumer, which milestone 8 introduces.
