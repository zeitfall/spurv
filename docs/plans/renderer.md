# renderer

Goal: the golden image tests, the render view, the color output, the tone mapping, and the lighting of milestone 6 ([architecture.md](../architecture.md#milestones)), as [0039](../decisions/0039-module-boundaries-and-layers.md), [0037](../decisions/0037-golden-image-tests.md), [0038](../decisions/0038-renderer-and-render-views.md), [0036](../decisions/0036-color-and-tone-mapping.md), [0040](../decisions/0040-lights.md), [0042](../decisions/0042-exposure.md), and [0043](../decisions/0043-standard-material.md) define.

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

- [x] An ADR that supersedes [0028](../decisions/0028-materials-and-shaders.md) with the rule of [code-style.md](../code-style.md#shaders) that a WGSL `const` is named in CONSTANT_CASE: the ADR of the metallic-roughness material if it revises 0028, or an ADR of its own otherwise, after which the row `WGSL constants` leaves the open questions of [architecture.md](../architecture.md#open-questions)

## Instances

- [ ] The shader code of bind group 1 declares the structure `Instance` and the array `instances` in the constant `INSTANCES_SHADER_CODE` ([0043](../decisions/0043-standard-material.md#changes-to-0028-and-0029)).
- [ ] The renderer names the elements of bind group 1 and their indices after instances, whereas `mesh` names only the component `Mesh`.
- [ ] The storage buffer of the instances initially has the byte length of the array that the extract phase initially allocates.

## Normals

- [ ] The shared shader code provides `computeWorldNormal`, which receives an `Instance` and a normal ([0043](../decisions/0043-standard-material.md#normals)).
- [ ] `NormalMaterial` calls `computeWorldNormal`, and its golden image does not change.
- [ ] The fragment shader of `NormalMaterial` normalizes the interpolated normal with protection against a normal without length.
- [ ] Tests compare pixels with hand-derived normals for a scale that is not uniform, a mirroring scale, and a scale of 0 along one axis.

## Camera

- [ ] Bind group 0 holds the world position and the exposure of the camera, which the extract phase reads ([0043](../decisions/0043-standard-material.md#camera-on-the-gpu)).
- [ ] The layout of bind group 0 is visible to the vertex stage and to the fragment stage.

## Parameters of a material

- [ ] `ShaderDescriptor` has the property `parametersByteSize`, which is 0 for `NormalMaterial` and for the shaders of the tone mappers.
- [ ] `StandardMaterial` provides its parameters with their defaults and validation ([0043](../decisions/0043-standard-material.md#material)).
- [ ] `StandardMaterial` registers a `MaterialDriver`, and `getMaterialDriver` returns `null` for `NormalMaterial` ([0043](../decisions/0043-standard-material.md#parameters-of-a-material-on-the-gpu)).
- [ ] The shader of `StandardMaterial` returns the base color until the part on directional lights replaces this result.
- [ ] The prepare phase holds one record for each material with parameters in a `WeakMap`.
- [ ] The render phase binds group 2 only when the bind group differs from the one that is bound.
- [ ] Tests verify that an unchanged material causes no write, and that a change in place of the base color causes one write.
- [ ] `src/materials/index.ts` and `src/index.ts` export `StandardMaterial`.

## Directional lights

- [ ] `ShaderDescriptor` has the property `requiresLights`, which is false for `NormalMaterial` and for the shaders of the tone mappers.
- [ ] The extract phase collects the directional lights in the traversal of the instances and skips a light whose axis has no length ([0040](../decisions/0040-lights.md)).
- [ ] Bind group 3 holds the buffers of the lights, whose storage buffers grow as the storage buffer of the instances does ([0043](../decisions/0043-standard-material.md#lights-on-the-gpu)).
- [ ] The shared shader code declares bind group 3 in the constant `LIGHTS_SHADER_CODE`.
- [ ] The shader of `StandardMaterial` evaluates the reflection model for each directional light ([0043](../decisions/0043-standard-material.md#reflection-of-a-punctual-light)).
- [ ] The functions `computeNormalDistribution`, `computeVisibility`, and `computeFresnel` evaluate one term of the reflection model each.
- [ ] The shader multiplies the sum of the luminances by the exposure once and bounds the result at 65504.
- [ ] A test compares the pixel of a metal plane with a hand-derived value for a light and a camera at two different oblique angles.
- [ ] A test compares the pixel of a lit non-metal plane with a value that is derived by hand.
- [ ] A test verifies that a roughness of 0 produces the pixel of a roughness of 0.045.
- [ ] A test verifies that a scene without lights draws a `StandardMaterial` in black without a WebGPU error.

## Positional lights

- [ ] The extract phase collects the point lights and the spot lights, with the constant `LIGHT_KIND_POINT` equal to 0 and the constant `LIGHT_KIND_SPOT` equal to 1.
- [ ] The shader evaluates the inverse square law with the clamped distance and the window of the range ([0040](../decisions/0040-lights.md)).
- [ ] The shader evaluates the falloff of a spot light ([0043](../decisions/0043-standard-material.md#evaluation-of-the-lights)).
- [ ] Tests compare pixels with values that are derived by hand for a point light, beyond a range, and inside and outside a cone.
- [ ] A test verifies that a spot light with both angles equal to `pi` lights a surface behind it as a point light does.

## Ambient lights

- [ ] The extract phase adds up the luminances of the ambient lights of a frame.
- [ ] The shader evaluates the reflection of the ambient lights ([0043](../decisions/0043-standard-material.md#reflection-of-an-ambient-light)).
- [ ] A test compares the pixels of surfaces with the metallic values 0, 0.5, and 1 under an ambient light with hand-derived values.

## Appearance

- [ ] A helper of `src/testing` creates the geometry of a sphere.
- [ ] A golden image shows two rows of spheres, non-metals and metals of a roughness of at least 0.4, in directional and ambient light.
- [ ] A test verifies that lights of different kinds add up in one frame.

## Example

- [ ] The example `06-lighting` creates the geometry of its spheres itself, because an example imports only the public API.
- [ ] The example `06-lighting` shows all four kinds of light and `StandardMaterial`, and two keys change the exposure compensation of its camera.
- [ ] `examples/index.html` links to the example.

## Out of scope

Multisampling, a frame graph, views into textures, several render views of one canvas, tone mappers that a consumer defines, output to HDR displays, bloom, emission, transparency, image-based lighting, shadows, the culling of lights, and the front face of mirrored instances.
