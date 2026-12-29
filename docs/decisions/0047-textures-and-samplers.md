# 0047. Textures and samplers

- Status: Proposed
- Date: 2026-12-29

## Context

This ADR decides what a texture is for a consumer, from which data it is created, and how a consumer states its color space. It also decides how a consumer controls the filtering of a texture and which texture coordinates the predefined shapes have.

Milestone 7 introduces textured materials ([architecture.md](../architecture.md#milestones)). The library has no type for a texture. The predefined shapes have no texture coordinates.

WebGPU separates a `GPUTexture`, which holds texels, from a `GPUSampler`, which holds the rules for reading them. Filament makes the same separation with the classes `Texture` and `TextureSampler`. In Bevy, an `Image` holds both the pixels and the settings of its sampler. In glTF, a texture refers to an image and to a sampler.

The decision builds on these ADRs:

- [0022](0022-render-device-resources.md), device resources: the name `Texture` remains available for the texture of a consumer.
- [0024](0024-geometry-and-vertex-data.md), vertex data: a `VertexAttribute` copies the array that it receives and never returns its copy. Its version increases with every change of its data. The enum object `VertexAttributeName` contains `UV`.
- [0025](0025-frozen-enum-objects.md), enum objects: an enumeration is an object literal frozen with `Object.freeze`, from which its union type is derived.
- [0036](0036-color-and-tone-mapping.md), color: every shader computes in linear color. The GPU decodes a texture through a format with the suffix `-srgb`.
- [0038](0038-renderer-and-render-views.md), renderer: the consumer assigns the size of the canvas, because that size is a policy of the page. After the loss of a device, the consumer creates a new renderer.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: only `gpu`, `renderer`, and `src/testing` use WebGPU APIs.
- [0040](0040-lights.md), lights: a constructor accepts only the values without a suitable default. A method assigns each other property.
- [0044](0044-predefined-shapes.md), shapes: the functions of the shapes return positions, normals, and indices. The front faces point away from the origin or, for a plane, to `+Y`. Milestone 7 adds the texture coordinates.

## Decision

### Module

- The new module `textures` in layer 2 holds the classes `Texture` and `TextureSampler` and their enum objects.
- The library provides no function that loads an image. The consumer obtains the pixels, as the consumer assigns the size of the canvas.

### Texture

- A `Texture` holds pixels in the memory of the CPU. It holds no GPU object and no setting of a sampler.
- The method `setFromImageBitmap(imageBitmap)` replaces the pixels with those of an `ImageBitmap`.
- The method `setFromBytes(bytes, width, height)` replaces the pixels with the given bytes. Each pixel has four bytes, in the order red, green, blue, and alpha. The first row is the top of the image.
- Both methods accept pixels of any size. Both return the texture and increase its `version` by one.
- The texture copies the bytes, as a `VertexAttribute` copies its array.
- The texture does not copy an `ImageBitmap`, because JavaScript cannot change its pixels. The documentation states that a consumer does not close an `ImageBitmap` that a texture holds.
- The documentation also states that the browser must permit a page to read the pixels of the `ImageBitmap`. This condition can fail for an image from another server.
- A new texture holds no pixels, so its width and its height are 0. A material can use such a texture before its image exists. [0049](0049-standard-material-textures.md) decides how the material appears in this case.
- The getters `width`, `height`, `colorSpace`, and `version` return the properties of the texture.
- The method `setFromBytes` throws a `RangeError` for a width or a height that is not a positive integer. It throws a `RangeError` when the number of bytes is not `4 * width * height`.
- The method `setFromImageBitmap` throws a `RangeError` for a closed `ImageBitmap`, whose width is 0.

### Color space

- The color space of a texture states whether its red, green, and blue bytes are sRGB-encoded or linear. The alpha is always linear.
- The enum object `TextureColorSpace` has the values `SRGB` and `LINEAR`.
- The constructor of `Texture` accepts a `TextureColorSpace`, whose default is `SRGB`. It throws a `RangeError` for any other value.
- The color space of a texture never changes, not even with new pixels.

### Sampler

- A `TextureSampler` holds the settings with which a shader reads a texture. Its constructor accepts nothing.
- The methods `setMagFilter`, `setMinFilter`, and `setMipmapFilter` assign the filters. The enum object `TextureFilterMode` has the values `NEAREST` and `LINEAR`. Every default is `LINEAR`.
- The methods `setAddressModeU` and `setAddressModeV` assign the address modes. The enum object `TextureAddressMode` has the values `CLAMP_TO_EDGE`, `REPEAT`, and `MIRROR_REPEAT`. Both defaults are `REPEAT`.
- The method `setMaxAnisotropy` assigns the largest anisotropy of the filtering. The default is 1, which disables anisotropic filtering.
- Each method returns the sampler and increases its `version` by one. A getter returns each setting.
- The methods throw a `RangeError` for a value outside their enum object. The method `setMaxAnisotropy` throws a `RangeError` for a value that is not an integer of at least 1.
- Several materials may hold one sampler. A change of the sampler reaches each of them.
- The anisotropy has no effect when a filter is not `LINEAR`. No method rejects this combination, because a separate method assigns each setting.

### Texture coordinates

- The point (0, 0) of the texture coordinates is the upper left corner of the image. U grows to the right, and V grows downward, as in WebGPU and in glTF.
- The functions `createBoxGeometry`, `createPlaneGeometry`, and `createSphereGeometry` add the attribute `UV`.
- The texture coordinates of a shape span the interval from 0 to 1, whatever the size of the shape.
- An image never appears mirrored to a viewer of a front face.
- Each face of a box shows the whole image. On the four side faces, the top of the image points to `+Y`. On the face `+Y`, it points to `-Z`. On the face `-Y`, it points to `+Z`.
- A plane shows the whole image. The top of the image points to `-Z`.
- A sphere shows the image once around the Y axis. The top edge of the image lies at the pole `+Y`, and the bottom edge lies at the pole `-Y`. The center of the image faces `+Z`, so the left edge and the right edge meet at `-Z`.
- Each row of a sphere has a second vertex at the position where the two edges meet. A vertex at a pole takes the U coordinate of the center of its triangle.
- One vertex of each row at a pole belongs to no triangle, so its texture coordinates do not affect the image.

### Rejected alternatives

- One object for the pixels and the sampler, as in Bevy: one image with two samplers would require two copies of its pixels. The name `Texture` would also denote more than a `GPUTexture` does.
- A texture that refers to an image and to a sampler, as in glTF: the name `Texture` would denote a pair for which WebGPU has no term. This pair can be added later if a material must hold more settings for each texture.
- A sampler that a material copies, as in Filament: a later change of the sampler would silently have no effect.
- A new texture with one white pixel: white is neutral for a texture that multiplies a parameter. In a normal map, however, white describes a strongly tilted normal.
- Pixels that only the constructor assigns: a consumer that changes an image would have to assign a new texture to every material that shares the texture. The class would also depart from `VertexAttribute`.
- Pixels whose size cannot change: the consumer could not replace a placeholder with the final image.
- A constructor that accepts either an `ImageBitmap` or bytes: the type of a parameter never selects the behavior of a method ([code-style.md](../code-style.md#classes-and-functions)).
- A color space that the property of the material determines, as in glTF: a texture that two properties share could require two copies on the GPU. The renderer would also have to know the meaning of each property.
- A function `loadTexture(url)`: an image can also come from a file of the user, from a canvas, or from an archive. The consumer can write this function in a few lines.
- A default anisotropy greater than 1: it would increase the cost of every texture, although only a surface at a grazing angle benefits.
- An options object in the constructor of `TextureSampler`: every setting has a suitable default, so 0040 prescribes a method for each.
- Texture coordinates that grow with the size of a shape: an image that must appear once, such as a poster, would require a correction for each size.
- The seam of a sphere at `+Z`: a camera that looks along `-Z` would see it. The front of a glTF model also faces `+Z`.

## Consequences

- No module holds a loader of textures. This answers one half of the open question on asset loading in [architecture.md](../architecture.md#open-questions). The loader of milestone 8 decodes the images of its files itself.
- Image loading leaves the scope of milestone 7 in [architecture.md](../architecture.md#milestones).
- The consumer creates an `ImageBitmap` with the options `colorSpaceConversion: 'none'` and `premultiplyAlpha: 'none'`. Without them, the browser can change the values of the pixels, and no error reports the change. The documentation of `setFromImageBitmap` names both options.
- A texture keeps its pixels as long as it exists, because a new renderer uploads them again. A texture of 2048 by 2048 pixels therefore occupies about 17 MB in the memory of the CPU.
- An image that does not repeat can show a thin line of the opposite edge at its border. The address mode `CLAMP_TO_EDGE` removes the line.
- A sphere compresses the image near its poles.
- The number of vertices of a sphere grows by one for each row.
- A texture holds 8 bits for each channel. Compressed formats, textures of floating-point numbers, cube maps, and videos require new ADRs.
- The options of `createImageBitmap` and the origin of the texture coordinates follow the specification of glTF 2.0, which [references.md](../references.md) lists.
