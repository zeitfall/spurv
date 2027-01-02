# materials

Goal: the textures, the emission, and the normal map of `StandardMaterial`, for milestone 7 ([architecture.md](../architecture.md#milestones)), as [0049](../decisions/0049-standard-material-textures.md) and the ADR on normal maps decide.

## Base color texture

- [x] `MaterialShaderDescriptor` has the property `sampledTextureCount`, which is 0 for `NormalMaterial` and for the untextured shader of `StandardMaterial`.
- [x] `setBaseColorTexture` assigns a texture, and the value `null` removes the texture ([0049](../decisions/0049-standard-material-textures.md#textures)).
- [x] `setBaseColorTextureSampler` assigns a sampler, and the value `null` selects the default settings.
- [x] A test verifies that `setBaseColorTexture` keeps the sampler of the material.
- [x] The getter `shader` returns the textured shader when the material holds at least one texture.
- [x] Both shaders include the shared functions through constants of shader code.
- [x] The driver of `StandardMaterial` provides the textures and the samplers in the order of the bindings.

## Transform of the texture coordinates

- [x] The getter `uvTransform` returns a `Transform2D`, and the driver increases the version of the material after a change of the transform.
- [x] Both shaders declare the structure of the parameters with the field `uvMatrix` of the type `mat3x2f`.
- [x] The vertex shader of the textured shader applies `uvMatrix`.

## Metallic-roughness texture

- [x] `setMetallicRoughnessTexture` assigns a texture and throws a `RangeError` for the color space `SRGB`.
- [x] `setMetallicRoughnessTextureSampler` assigns the sampler of the texture.
- [x] The shader multiplies `roughness` by the channel green and `metallic` by the channel blue.
- [x] The documentation of `setMetallicRoughnessTexture` states the values of `metallic` and `roughness` that leave the texture unchanged.

## Occlusion texture

- [x] `setOcclusionTexture` assigns a texture and throws a `RangeError` for the color space `SRGB`.
- [x] `setOcclusionTextureSampler` assigns the sampler of the texture.
- [x] The shader multiplies only the reflection of the ambient lights by the channel red.

## Emission

- [x] `StandardMaterial` provides `emissionColor`, `emissionLuminance`, and `setEmissionLuminance` with their defaults and validation ([0049](../decisions/0049-standard-material-textures.md#emission)).
- [x] The driver increases the version of the material after a change in place of `emissionColor`.
- [x] Both shaders add the emission before they apply the exposure.
- [x] `setEmissionTexture` assigns a texture, and the textured shader multiplies the emission by the texture.
- [x] `setEmissionTextureSampler` assigns the sampler of the texture.

## Normal maps

- [ ] The ADR on normal maps answers the open questions of this plan and adds the items of this part. The work on this part begins once the other parts of this plan are complete.

## Out of scope

The alpha of the base color, the strength of the occlusion, a transform for each texture, and a second set of texture coordinates.

## Open questions

- How do the tangents follow a rotation or a mirroring of `uvTransform`? The transform rotates the image, but the tangents of the vertices keep their direction.
- How does the sign of the bitangent follow a world matrix that mirrors the node?
- Does the material also accept a normal map whose green channel points down? In glTF, the channel points up.
- Does the material have a factor for the strength of its normal map, as glTF does?
- Does the shader correct the averaged normals of the higher mip levels, which make a distant surface too smooth?
- Which texture replaces a missing normal map in the third shader? White describes a strongly tilted normal.
