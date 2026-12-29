# renderer

Goal: textured surfaces with mip levels and the example `07-textures`, for milestone 7 ([architecture.md](../architecture.md#milestones)), as [0048](../decisions/0048-textures-on-the-gpu.md) and [0049](../decisions/0049-standard-material-textures.md) decide.

## Upload

- [ ] A part of the prepare phase holds one record for each `Texture` in a `WeakMap` ([0048](../decisions/0048-textures-on-the-gpu.md#upload)).
- [ ] The prepare phase uploads a texture once for each version, also when several materials share the texture.
- [ ] The prepare phase replaces the GPU texture when the size of a texture changes and destroys the previous one.
- [ ] The prepare phase holds one white texture of 1 by 1 texel for a missing texture and for a texture without pixels.
- [ ] `render` throws an `Error` for a texture with a closed `ImageBitmap`, and its documentation states this error.

## Mip levels

- [ ] A part of the prepare phase draws each mip level from the previous one ([0048](../decisions/0048-textures-on-the-gpu.md#mip-levels)).
- [ ] The passes of one texture have a command encoder of their own, which the prepare phase submits directly after the upload.
- [ ] The prepare phase records the uploaded version of a texture only after this submission.
- [ ] The device of the tests adds the usage `COPY_SRC` to every texture, and a helper of `src/testing` reads the bytes of one mip level.
- [ ] A test verifies the average of a black and white checkerboard of 2 by 2 texels. The byte is 188 for `SRGB` and 128 for `LINEAR`, with a tolerance of 1.
- [ ] A test verifies that new pixels of the same texture also change its mip levels.
- [ ] A test verifies that a texture beyond the limit of the device leaves the mip levels of another texture intact.

## Samplers

- [ ] The prepare phase holds one `GPUSampler` for each distinct set of settings.
- [ ] The prepare phase passes the anisotropy 1 to WebGPU when a filter is not `LINEAR`.

## Bind group of a material

- [ ] The prepare phase holds one layout of bind group 2 for each `textureCount` ([0049](../decisions/0049-standard-material-textures.md#bind-group-2)).
- [ ] The layout of bind group 2 is visible to the vertex stage and to the fragment stage.
- [ ] The prepare phase creates a bind group again only when the shader, a GPU texture, or a `GPUSampler` of the material changes.
- [ ] A golden image shows a textured quad whose image has a different color in each corner, so the image verifies the orientation.
- [ ] Tests compare pixels with values that are derived by hand for both color spaces and for each address mode.
- [ ] Tests compare pixels with values that are derived by hand for a scale, a rotation, and a position of `uvTransform`.
- [ ] A test verifies that a textured material on a geometry without texture coordinates causes an error.

## Material textures

- [ ] Tests compare pixels with values that are derived by hand for the metallic-roughness texture, the occlusion texture, and the emission.
- [ ] A test verifies that the occlusion texture does not change the reflection of a directional light.
- [ ] The golden images of milestone 6 do not change beyond the tolerance.

## Example

- [ ] The example `07-textures` shows textured shapes, a moving light, and a plane that reaches the horizon.
- [ ] The example loads its images with a function of its own.
- [ ] The images of the example have a license that permits their distribution, and a file beside them names the source and the license.
- [ ] `examples/index.html` links to the example.
- [ ] The milestones and the open questions in [architecture.md](../architecture.md#milestones) agree with [0047](../decisions/0047-textures-and-samplers.md) and [0049](../decisions/0049-standard-material-textures.md).

## Out of scope

Normal maps, the explicit release of GPU resources, transparency, and the front face of mirrored instances.
