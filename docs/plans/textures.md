# textures

Goal: the textures and the samplers that a consumer creates, for milestone 7 ([architecture.md](../architecture.md#milestones)), as [0047](../decisions/0047-textures-and-samplers.md) decides.

## Module

- [ ] The table of the modules in [architecture.md](../architecture.md#modules-and-layers) contains `textures` in layer 2.
- [ ] `src/textures/index.ts` and `src/index.ts` export the classes and the enum objects of the module.

## Texture

- [ ] The enum object `TextureColorSpace` has the values `SRGB` and `LINEAR`.
- [ ] A new `Texture` has the color space `SRGB`, no pixels, and a width and a height of 0.
- [ ] The constructor of `Texture` throws a `RangeError` for a value that is not a `TextureColorSpace`.
- [ ] `setFromBytes` copies the bytes, assigns the size, and increases the version ([0047](../decisions/0047-textures-and-samplers.md#texture)).
- [ ] `setFromBytes` accepts a `Uint8Array` and a `Uint8ClampedArray`, the type of the bytes of an `ImageData`.
- [ ] `setFromBytes` throws a `RangeError` for an invalid size or number of bytes and keeps the previous pixels.
- [ ] `setFromImageBitmap` holds the `ImageBitmap`, assigns its size, and increases the version.
- [ ] `setFromImageBitmap` throws a `RangeError` for a closed `ImageBitmap` and keeps the previous pixels.
- [ ] The documentation of `setFromImageBitmap` names the options `colorSpaceConversion` and `premultiplyAlpha` and states that the `ImageBitmap` stays open.
- [ ] The documentation of `setFromImageBitmap` states the condition for an image from another server.
- [ ] A function with the tag `@internal` provides the source of the pixels to the renderer, or `null` for a texture without pixels.

## Sampler

- [ ] The enum objects `TextureFilterMode` and `TextureAddressMode` hold the strings of WebGPU.
- [ ] A new `TextureSampler` has the defaults of [0047](../decisions/0047-textures-and-samplers.md#sampler).
- [ ] Each method of `TextureSampler` assigns its setting, increases the version, and returns the sampler.
- [ ] Each method of `TextureSampler` throws a `RangeError` for an invalid value and keeps the previous setting.
- [ ] The documentation of `setMaxAnisotropy` states that the anisotropy has no effect when a filter is not `LINEAR`.

## Out of scope

The loading of images, compressed formats, textures of floating-point numbers, cube maps, texture arrays, videos, and a change of a part of the pixels.
