# 0049. Standard material textures

- Status: Proposed
- Date: 2026-12-29

## Context

This ADR decides which textures `StandardMaterial` accepts and how a texture combines with the parameters of the material. It also decides how a consumer repeats a texture and which shaders the material has.

Milestone 7 introduces textured materials ([architecture.md](../architecture.md#milestones)). A material can have no texture or only some of the textures that it accepts. A geometry can lack texture coordinates. However, a shader declares all its inputs in advance, so a pipeline requires every attribute and every texture that its shader declares.

The material of glTF has a texture for the base color, for the metallic value and the roughness, for normals, for occlusion, and for emission. A separate ADR of milestone 7 decides normal maps, because they also require tangents.

The decision builds on these ADRs:

- [0040](0040-lights.md), lights: an ambient light states its luminance in candelas per square meter. Each component of a color multiplies the amount of light.
- [0041](0041-color.md), color: a `Color` holds linear values, which a consumer changes in place.
- [0043](0043-standard-material.md), standard material: bind group 2 holds the parameters and the textures of a material. The getter `shader` returns a `MaterialShaderDescriptor`. The renderer creates its pipelines for each descriptor. The driver of a material provides its version and its parameters. The variants of a shader require an ADR. A geometry without a required attribute causes an error in `render`. Emission joins the material no later than milestone 8.
- [0045](0045-msaa.md), MSAA: the GPU interpolates the inputs of the fragment shader at the center of a pixel, which can lie outside the triangle. Milestone 7 decides whether texture coordinates require a different interpolation.
- [0046](0046-transforms.md), transforms: `Transform2D` holds a position, a rotation, and a scale. It reports a change through `matrixVersion`.
- [0047](0047-textures-and-samplers.md), textures: a `Texture` holds pixels and a color space. A `TextureSampler` holds the settings with which a shader reads a texture.
- [0048](0048-textures-on-the-gpu.md), GPU textures: the renderer replaces the GPU texture of a `Texture` whose size changes. It holds one `GPUSampler` for each distinct set of settings.

## Decision

### Textures

- `StandardMaterial` accepts four textures through the methods `setBaseColorTexture`, `setMetallicRoughnessTexture`, `setOcclusionTexture`, and `setEmissionTexture`.
- Each of these methods accepts a texture, or `null` to remove the texture, and returns the material.
- The methods `setBaseColorTextureSampler`, `setMetallicRoughnessTextureSampler`, `setOcclusionTextureSampler`, and `setEmissionTextureSampler` assign the sampler of each texture. Each method accepts a sampler, or `null` to select the default settings.
- A new material holds no sampler. A method that assigns a texture does not change the sampler of that texture.
- A getter returns each texture and each sampler, or `null`. An example is the pair `baseColorTexture` and `baseColorTextureSampler`.
- The base color texture holds a color in its channels red, green, and blue. The shader ignores its alpha until milestone 8.
- The metallic-roughness texture holds the roughness in the channel green and the metallic value in the channel blue.
- The occlusion texture holds a factor in the channel red. The factor multiplies only the light that the surface reflects from the ambient lights.
- The emission texture holds a color in its channels red, green, and blue.
- These channels are the channels of glTF. One texture can therefore serve as the metallic-roughness texture and as the occlusion texture.
- The methods `setMetallicRoughnessTexture` and `setOcclusionTexture` throw a `RangeError` for a texture with the color space `SRGB`, because their channels hold numbers and no color.

### Combination with the parameters

- Each value of a texture multiplies the matching parameter of the material, as in glTF. The parameters are `baseColor`, `metallic`, `roughness`, and `emissionColor`.
- The defaults of the parameters do not change.
- The documentation of `setMetallicRoughnessTexture` states that a consumer sets `metallic` and `roughness` to 1 in order to use the values of the texture unchanged. With the default metallic value of 0, no texture can describe a metal.

### Emission

- The emission of a material is the light that its surface emits itself. It is visible without any light source.
- The getter `emissionColor` returns a `Color` that the consumer changes in place. The default is white.
- The getter `emissionLuminance` returns a luminance in candelas per square meter. The default is 0, so a new material emits no light.
- The method `setEmissionLuminance` assigns the luminance. It throws a `RangeError` for a value that is negative or not finite.
- The shader adds the product of the emission texture, the color, and the luminance to the reflected luminance before it applies the exposure.

### Transform of the texture coordinates

- The getter `uvTransform` returns a `Transform2D` that the consumer changes in place. It transforms the texture coordinates of all textures of the material.
- The vertex shader applies the transform. The parameters hold its matrix as one `mat3x2f` of 24 bytes, because the last row of the matrix is always `(0, 0, 1)`.
- The transform moves the texture coordinates and not the image. A scale of 16 therefore shows the image 16 times, and each copy is smaller.
- The transform rotates the texture coordinates around the upper left corner of the image, because this corner is their point `(0, 0)`.

### Shaders

- `StandardMaterial` has two shaders. The getter `shader` returns the untextured shader when the material holds no texture. It returns the textured shader when the material holds at least one texture.
- The untextured shader requires the position and the normal. The textured shader also requires the attribute `UV`.
- The renderer replaces each missing texture of the textured shader with a white texture of 1 by 1 texel. A multiplication by white changes nothing.
- A texture without pixels selects the textured shader, but the renderer replaces it as a missing texture. The surface therefore shows the parameters of the material until the image exists.
- Both shaders have the same structure of parameters and share their functions through constants of shader code.
- A textured material on a geometry without the attribute `UV` causes the error of 0043 for a missing attribute.

### Bind group 2

- `MaterialShaderDescriptor` has the property `sampledTextureCount`, the number of textures that the shader samples. The number is 0 or 4.
- Binding 0 holds the parameters. A texture and its sampler occupy two consecutive bindings, in the order base color, metallic-roughness, occlusion, and emission.
- The pipelines of the shaders with the same `sampledTextureCount` share the layout of bind group 2.
- The driver of a material provides its textures and its samplers in the order of the bindings, with `null` for a missing one.
- The prepare phase compares the shader, the GPU textures, and the `GPUSampler` objects of a material with those of its bind group. It creates the bind group again when one of them differs.
- The driver increases the version of the material when `emissionColor` differs from its snapshot or when the version of `uvTransform` changes.

### Interpolation

- The texture coordinates use the default interpolation at the center of a pixel. This answers the question of 0045.

### Rejected alternatives

- One shader for every material: every geometry would require texture coordinates, so existing code would fail with an error.
- One shader for each combination of textures: four textures would produce 16 shaders. Each new combination would compile a pipeline during a frame.
- A sampler as an optional second parameter of the method that assigns a texture: a parameter that accepts `null` is required ([code-style.md](../code-style.md#types)). A call without the sampler would also discard the previous sampler without an error.
- A texture that replaces its parameter: a file of glTF that states both would appear wrong.
- A method that also sets the parameters to 1 when it assigns a texture: the method would change properties that its name does not state. The result would also depend on the order of the calls.
- A factor `uvScale` in place of a transform: an offset and a rotation would later require more properties or a breaking change.
- A transform for each texture, as in KHR_texture_transform: the textures of one surface usually describe the same details and must coincide. Bevy also has one transform for each material.
- A consumer that scales the texture coordinates of the geometry: the geometry can be shared with a material that requires another scale.
- The interpolation `centroid`: it moves the point of the interpolation at the edges of triangles. This movement distorts the differences between neighboring pixels, from which the GPU selects the mip level. The error of the default interpolation is smaller than one pixel.
- The names `emissive` and `emissiveFactor` of glTF: the first name is an adjective without a noun. The second name states no unit.

## Consequences

- A material without a texture and a geometry without texture coordinates work as before.
- The first texture of a material changes its shader, so the renderer can compile a pipeline during that frame.
- A material with one texture reads three white textures in addition. This cost is small, because each of them has one texel.
- Two objects that require different scales of one image require two materials, although the materials share the texture.
- An emissive surface does not light other surfaces. A consumer places a light beside it.
- The default interpolation can read a neighboring image at the edge of a triangle when one texture holds several images side by side.
- The shader with a normal map becomes the third shader of the material. It increases `sampledTextureCount` to 5. A missing normal map requires a replacement that describes a flat surface, because white does not.
- The strength of the occlusion of glTF, a second set of texture coordinates, and the alpha of the base color remain open until milestone 8.
- A default device permits 16 textures and 16 samplers for each shader stage. The textured shader requires four of each.
- Occlusion and emission join the scope of milestone 7 in [architecture.md](../architecture.md#milestones).
