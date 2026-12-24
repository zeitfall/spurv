# 0043. Standard material

- Status: Proposed
- Date: 2026-12-24

## Context

This ADR decides which parameters the first material that reacts to light has and which formulas its shader evaluates. It also decides how the normals, the parameters of a material, the lights, and the exposure reach that shader.

This ADR supersedes [0028](0028-materials-and-shaders.md) and [0029](0029-render-world-and-gpu-resources.md). It keeps every statement of both ADRs, except the statements that [Changes to 0028 and 0029](#changes-to-0028-and-0029) replaces.

The decision builds on these ADRs:

- [0024](0024-geometry-and-vertex-data.md), geometry: an attribute has a version. The renderer writes a GPU buffer only when the version of the attribute differs from the version that the buffer contains.
- [0025](0025-frozen-enum-objects.md), enum objects: an enumeration of the public API is a frozen object, from which its union type is derived.
- [0031](0031-input-system.md), drivers: an object registers a driver in a side table of its module when it is created. The driver holds functions that the library calls and that a consumer cannot reach.
- [0035](0035-scene-update-pass.md), transforms: a transform compares its vectors with snapshots of them and increases a version when they differ, because a consumer changes the vectors in place.
- [0036](0036-color-and-tone-mapping.md), color: the exposure is applied where light is computed, before a value is written into the HDR target.
- [0037](0037-golden-image-tests.md), image tests: a test on a device lives in a file `<subject>.gpu.test.ts` next to its subject. A golden image is reserved for a result that only a whole image describes.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: a test follows the import rules of its module, so a test of `materials` or `lights` cannot import `renderer`.
- [0040](0040-lights.md), lights: the light sources state their amounts and their shapes. That ADR leaves to this ADR the layout of the lights on the GPU, their evaluation, the ambient specular reflection, and the transform of normals.
- [0041](0041-color.md), color: `Color` holds linear values, which a consumer changes in place.
- [0042](0042-exposure.md), exposure: the getter `exposure` of `Camera` returns the factor that multiplies a luminance.

## Decision

### Material

- The module `materials` provides the class `StandardMaterial`, which describes an opaque surface by the metallic-roughness model. The documentation of the class states in its first sentence that the material is physically based.
- The getter `baseColor` returns a `Color` that the consumer changes in place. The base color is the color of the diffuse reflection of a non-metal and of the specular reflection of a metal. A new material is white.
- The getter `metallic` returns a number in `[0, 1]`, in which 0 is a non-metal and 1 is a metal. The default is 0.
- The getter `roughness` returns the perceptual roughness, a number in `[0, 1]`. The default is 0.5.
- The getter `reflectance` returns the share of light that a non-metal reflects at normal incidence, a number in `[0, 1]`. The default is 0.04, which corresponds to an index of refraction of 1.5. A metal ignores the reflectance.
- The methods `setMetallic`, `setRoughness`, and `setReflectance` assign these numbers and return the material. They throw a `RangeError` for a value outside `[0, 1]`.
- The method `setReflectanceFromIOR` sets the reflectance to `((ior - 1) / (ior + 1))^2`, in which `ior` is an index of refraction. It throws a `RangeError` for a value that is less than 1 or not finite. The material does not store the index of refraction.
- A material does not validate its base color, for the reason that 0040 states for the color of a light source.

### Reflection of a punctual light

- The shader evaluates the reflection model of appendix B of the specification of glTF 2.0.1. It differs from that model only in the visibility term and in the reflectance, which glTF fixes at 0.04.
- The diffuse color is `baseColor * (1 - metallic)`. The specular color at normal incidence, `F0`, is `mix(reflectance, baseColor, metallic)`.
- The Fresnel term `F` is the approximation of Schlick with a reflection of 1 at grazing incidence.
- The distribution of the normals of the microfacets is GGX with the parameter `alpha = roughness^2`.
- The visibility term is the height-correlated form of Smith for GGX.
- The diffuse reflection is that of Lambert, multiplied by `1 - Fd`, because light that a surface reflects at its boundary cannot also scatter below it.
- `Fd` is the Fresnel term of the non-metal, which the shader computes from the reflectance and not from `F0`. A partly metallic surface therefore reflects the mixture of the light that a non-metal and a metal reflect.
- The shader bounds the perceptual roughness from below at 0.045. A smaller value makes the highlight of a light without size unstable in 32-bit floats. The getter `roughness` still returns the value that the consumer assigned.
- The shader bounds every denominator from below, so no surface receives an undefined value.
- The shader code evaluates the distribution, the visibility term, and the Fresnel term in one function each. A replacement of one term therefore changes one function.

### Reflection of an ambient light

- The luminance that a surface reflects from the ambient lights is `L * ((1 - reflectance) * diffuseColor + F0)`, in which `L` is the sum of their luminances.
- This approximation ignores the roughness and the view direction. A later image-based light replaces the approximation without a change of the public API.

### Evaluation of the lights

- The shader adds up the luminance that the surface reflects from every light. It multiplies the sum by the exposure once, after the last light.
- The shader bounds the exposed luminance from above at 65504, the largest value of a 16-bit float. A GPU may otherwise store a greater value as infinity, which a tone mapper can turn into black.
- The shader divides the vector from the surface to a light by the clamped distance of 0040. The direction is therefore defined even at the position of the light.
- The falloff of a spot light is the square of this ramp, in which `minDifference` is 0.00001:

```
ramp = saturate(1 - (cosInner - cosAngle) / max(cosInner - cosOuter, minDifference))
```

- The ramp starts at the inner angle, so the axis of a cone always has a falloff of 1. A ramp that starts at the outer angle darkens the axis of a narrow cone when the lower bound applies.

### Normals

- The vertex shader computes the matrix that transforms normals from the world matrix. The matrix consists of the cross products of the first three columns of the world matrix. It is negated when their determinant is negative.
- This matrix equals the inverse transpose except for a positive factor. It requires no division, so it also exists for a scale of 0.
- The function `computeWorldNormal` of the shared shader code returns the normalized normal, or a zero vector when the normal has no length. Every material calls this function, `NormalMaterial` included.
- The fragment shader normalizes the interpolated normal with the same protection against a normal without length.

### Parameters of a material on the GPU

- Each material that has parameters has a uniform buffer and a bind group of its own, which the renderer creates. Bind group 2 holds the parameters and, in milestone 7, the textures of the material.
- `ShaderDescriptor` gains the property `parametersByteSize`, the size in bytes of the WGSL structure of the parameters, its padding included. The size is 0 for a material without parameters, whose pipeline has no bind group 2.
- `StandardMaterial` holds a private version. A method that assigns a parameter increases the version. A snapshot of the base color reveals a change of the base color.
- A material with parameters registers a `MaterialDriver` in a side table of `materials`. The function `updateVersion` of the driver compares the base color with its snapshot and returns the version. The function `writeParametersToArray` writes the parameters into a given array.
- The function `getMaterialDriver` returns the driver of a material, or `null` for a material without parameters. `materials` re-exports the function for `renderer` as `@internal`.
- The prepare phase calls `updateVersion` for each batch of a frame. It writes the parameters into the buffer only when the version differs from the version that the buffer contains.
- The prepare phase holds the buffer, the bind group, and the version of each material in a `WeakMap`. The browser releases the buffer of an unreachable material at an unspecified time, as it does for a vertex buffer of 0029.
- The record of a batch holds the bind group of its material.

### Lights on the GPU

- Bind group 3 holds the lights: a uniform buffer, a storage buffer of the directional lights, and a storage buffer of the positional lights. A positional light is a point light or a spot light.
- The uniform buffer holds the sum of the luminances of the ambient lights and the number of the elements in each storage buffer.
- An element of either storage buffer holds the amount of light multiplied by the color, so the shader reads one value for each channel.
- An element of the positional lights states its kind in the member `kind`, whose values are the constants `LIGHT_KIND_POINT` and `LIGHT_KIND_SPOT`. The shader evaluates the cone only for a spot light. WGSL reserves the word `type`.
- An element of a spot light holds the cosines of its inner and its outer angle. The inner angle is replaced by the outer angle when it is greater than the outer angle.
- The extract phase reads the lights and computes these values, and the prepare phase uploads them on every frame. A light has no version, because its world matrix is read on every frame in either case.
- `ShaderDescriptor` gains the property `requiresLights`. A pipeline has bind group 3 only when its shader requires lights, so the pipeline of `NormalMaterial` has none.

### Camera on the GPU

- Bind group 0 also holds the position of the camera in world space and the exposure. The vertex stage and the fragment stage read the bind group.

### Changes to 0028 and 0029

- A value that WGSL declares with `const` is named in CONSTANT_CASE, as [code-style.md](../code-style.md#shaders) states. 0028 names it in camelCase.
- Bind group 1 holds the data of the instances. An instance is one drawn copy of a mesh, and each `Mesh` of a frame has one instance. The shader code and the renderer use the term "instance" where 0028 and 0029 use "mesh" for an element of this group.
- The pipelines share the layouts of bind groups 0 and 1, and those with lights also share the layout of bind group 3. The layout of bind group 2 depends on the shader. 0029 gives every pipeline the same pipeline layout.
- The bind group whose layout varies is no longer the last one, as 0028 states, because bind group 3 follows it.
- A render pass binds groups 0, 1, and 3 once. It binds group 2 when the material changes.

### Tests

- The tests that render a `StandardMaterial` or a light belong to `renderer.gpu.test.ts`, because their subject is the frame that `render` draws. A value that can be derived by hand is compared with the pixels, as 0037 requires.

### Rejected alternatives

- The name `PBRMaterial`: a later material for cloth would also be physically based, so the name would no longer distinguish the class. The acronym also helps only a reader who knows it.
- The name `MetallicRoughnessMaterial`: it suggests a metal for surfaces such as wood and plastic.
- A reflectance on a perceptual scale, `F0 = 0.16 * reflectance^2`, as in Filament and Bevy: the number would not be the physical quantity that its name states. The scale also cannot express a reflection above 0.16, such as that of diamond.
- A diffuse reflection without the factor `1 - Fd`, as in Filament: a white non-metal would reflect 4 percent more light than it receives even at normal incidence.
- The factor `1 - F` with the mixed `F0`, as in the simplified listing of glTF 2.0.1: a white surface with a metallic value of 0.5 would lose about a quarter of the ambient light.
- The separable form of the visibility term, as in glTF 2.0.1: that specification itself calls the height-correlated form more accurate.
- A choice of the distribution, the visibility term, and the Fresnel term by the consumer, as a render view offers a choice of the tone mapper: each combination would require a shader of its own. A later image-based light also relies on data that is precomputed for one distribution and one visibility term. Methods for such a choice can be added later without a breaking change.
- A lower bound of the roughness in `setRoughness`: the getter would return a value that the consumer did not assign.
- The split-sum approximation for the ambient specular reflection: it requires a precomputed texture or a fitted function, and only an image-based light justifies that cost.
- A matrix for normals that the extract phase computes and uploads, as in Filament: the matrix is derived data, and the CPU cannot compute it for world matrices that a compute shader produces. Each instance would also occupy 112 bytes instead of 64.
- One storage buffer for the parameters of all materials: a material with textures requires a bind group in any case, because WebGPU has no standard way to select a texture by an index. The data of one material would then lie in two places.
- A public method `update` of `Material`: its name would not state what it updates, and a consumer would not know whether to call it.
- A comparison of all parameters on every frame, without a version: it would depart from the versions of the other classes of the library.
- One array for each of the three kinds of light: a point light and a spot light share their position, their range, and their attenuation, so the shader would repeat this code in two loops.
- A cone that is stored as a factor and an offset of the cosine, as in Filament and Bevy: the two numbers do not explain themselves.
- A point light that is stored as a spot light with special cosines: values that are correct in every direction are not cosines, so they would hide the kind of the light.
- One class of light source for point lights and spot lights: a point light would have cone angles and a housing that it ignores.
- The lights in bind group 0, as in Bevy: one group would hold two subjects, and the pipeline of a material without lighting would include the lights.
- An exposure that multiplies each light: Filament requires this for arithmetic in 16-bit floats, whereas the shaders of the library compute in 32-bit floats.
- The image tests next to the material, with an exception to the import rules: a lower module would depend on `renderer`.
- The image tests in a directory of their own: the directory would require rules of its own, and the test of `NormalMaterial` already belongs to `renderer`.

## Consequences

- This ADR resolves the two questions of [architecture.md](../architecture.md#open-questions) on the image tests of the modules below `renderer` and on the constants of WGSL.
- A reflectance of 0 does not remove the specular reflection at grazing incidence, because the Fresnel term still reaches 1 there.
- A rough metal appears too dark, because the model ignores light that is reflected several times between the microfacets. A white metal reflects on average 88 percent of the light at a roughness of 0.5 and 41 percent at a roughness of 1.
- A smooth non-metal reflects more light than it receives at grazing angles, because the factor `1 - Fd` only reduces this excess.
- A surface that a mirroring world matrix transforms has correct normals but shows its back faces, because the renderer culls the wrong faces. This limit exists since milestone 3. Its removal requires a pipeline with the opposite front face.
- The table values of the index of refraction of metals do not suit `setReflectanceFromIOR`, because the reflection of a metal also depends on its absorption. A metal states its reflection through the base color.
- A default device has four bind groups, and all four are now assigned. A later group would require the lights to share group 0 with the camera. This change would not affect the public API.
- Many different materials cause many changes of bind group 2. A standard way to select textures by an index would allow one buffer for all materials.
- The lower bound of the ramp widens a cone whose angles are equal or almost equal, and every cone below about 0.26 degrees. A cone of 1 degree with equal angles ends at about 1.03 degrees. A much narrower cone with the housing `REFLECTOR` emits several times its flux.
- A change of the reflection model or of the ambient approximation changes the golden images.
- Emission, transparency, and textures remain open. Emission and transparency join the material no later than milestone 8, whose files contain them.
- The documents that cite 0028 or 0029 for their rules cite this ADR once it is accepted, as an editorial correction.
- The acronym `IOR` joins the vocabulary of [api-conventions.md](../api-conventions.md#vocabulary). The sources of the reflection model join [references.md](../references.md).
