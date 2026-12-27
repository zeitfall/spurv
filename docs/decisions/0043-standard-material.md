# 0043. Standard material

- Status: Accepted
- Date: 2026-12-24

## Context

This ADR decides which parameters the first material that reacts to light has and which formulas its shader evaluates. It also decides how the normals, the parameters of a material, the lights, and the exposure reach that shader.

This ADR supersedes [0028](0028-materials-and-shaders.md) and [0029](0029-render-world-and-gpu-resources.md). It keeps every statement of both ADRs, except the statements that [Changes to 0028 and 0029](#changes-to-0028-and-0029) replaces.

The decision builds on these ADRs:

- [0024](0024-geometry-and-vertex-data.md), geometry: an attribute has a version. The renderer writes a GPU buffer only when the version of the attribute differs from the version that the buffer contains.
- [0031](0031-input-system.md), drivers: an object registers a driver in a side table of its module when it is created. The driver holds functions that the library calls and that a consumer cannot reach.
- [0035](0035-scene-update-pass.md), transforms: a transform compares its position, its rotation, and its scale with a snapshot of them. It increases a version when they differ. A consumer changes these values in place.
- [0036](0036-color-and-tone-mapping.md), color: the exposure is applied where light is computed, before a value is written into the HDR target.
- [0037](0037-golden-image-tests.md), image tests: a test on a device lives in a file `<subject>.gpu.test.ts` next to its subject. A golden image is reserved for a result that only a whole image describes.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: a test follows the import rules of its module, so a test of `materials` or `lights` cannot import `renderer`.
- [0040](0040-lights.md), lights: a light source holds its color, its amount of light, and the properties that only its kind has, such as a range. The shader clamps the distance in the law of the inverse square from below at 0.01 m. That ADR leaves to this ADR the layout of the lights on the GPU, their evaluation, the ambient specular reflection, and the transform of normals.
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
- The method `setReflectanceFromIOR` sets the reflectance to `((ior - 1) / (ior + 1))^2`, in which `ior` is an index of refraction, as KHR_materials_ior of glTF does. It throws a `RangeError` for a value that is less than 1 or not finite. The material does not store the index of refraction.
- A material does not validate its base color, because the consumer changes the color in place.

### Reflection of a punctual light

- The shader evaluates the reflection model of appendix B of the specification of glTF 2.0.1. It differs from that model only in the visibility term and in the reflectance, which glTF fixes at 0.04.
- The diffuse color is `baseColor * (1 - metallic)`. The specular color at normal incidence, `F0`, is `mix(reflectance, baseColor, metallic)`.
- The Fresnel term `F` is the approximation of Schlick with a reflection of 1 at grazing incidence.
- The distribution of the normals of the microfacets is GGX with the parameter `alpha = roughness^2`.
- The visibility term is the height-correlated form of Smith for GGX (Heitz, 2014).
- The diffuse reflection is that of Lambert, multiplied by `1 - Fd`, because light that a surface reflects at its boundary cannot also scatter below it.
- `Fd` is the Fresnel term of the non-metal, which the shader computes from the reflectance. A partly metallic surface therefore reflects the mixture of the light that a non-metal and a metal reflect.
- The shader bounds the perceptual roughness from below at 0.045. A smaller value makes the highlight of a light without size unstable in 32-bit floats. The getter `roughness` still returns the value that the consumer assigned.
- The shader bounds every denominator from below, so no surface receives an undefined value.
- The shader code evaluates the distribution, the visibility term, and the Fresnel term in one function each. A replacement of one term therefore changes one function. Each function receives vectors and computes the dot products that its term requires.

### Reflection of an ambient light

- The luminance that a surface reflects from the ambient lights is `L * ((1 - reflectance) * diffuseColor + F0)`, in which `L` is the sum of their luminances.
- This approximation ignores the roughness and the view direction. A later image-based light replaces the approximation without a change of the public API.

### Evaluation of the lights

- The shader adds up the luminance that the surface reflects from every light. It multiplies the sum by the exposure once, after the last light.
- The shader bounds the exposed luminance from above at 65504, the largest value of a 16-bit float. A GPU may otherwise store a greater value as infinity, which a tone mapper can turn into black.
- The shader divides the vector from the surface to a point light or a spot light by the clamped distance of 0040. The direction is therefore defined even at the position of the light.
- The falloff of a spot light is the square of this ramp, in which `minDifference` is 0.00001:

```
ramp = saturate(1 - (cosInner - cosAngle) / max(cosInner - cosOuter, minDifference))
```

- The ramp starts at the inner angle, so the axis of a cone always has a falloff of 1. A ramp that starts at the outer angle would darken the axis of a narrow cone when the lower bound applies.

### Normals

- The vertex shader computes the matrix that transforms normals from the world matrix. The matrix consists of the cross products of the first three columns of the world matrix. The shader negates the matrix when the determinant of these columns is negative.
- This matrix equals the inverse transpose except for a positive factor. It requires no division, so it also exists for a scale of 0.
- The function `computeWorldNormal` of the shared shader code returns the normalized normal, or a zero vector when the normal has no length. Every material calls this function, `NormalMaterial` included.
- The fragment shader normalizes the interpolated normal with the same protection against a normal without length.

### Parameters of a material on the GPU

- Each material that has parameters has a uniform buffer and a bind group of its own, which the renderer creates. Bind group 2 holds the parameters and, in milestone 7, the textures of the material.
- `MaterialShaderDescriptor` has the property `parametersByteSize`, the size in bytes of the WGSL structure of the parameters, its padding included. The size is 0 for a material without parameters, whose pipeline has no bind group 2.
- `StandardMaterial` holds a private version. A method that assigns a parameter increases the version. A snapshot of the base color reveals a change of the base color.
- A material with parameters registers a `MaterialDriver` in a side table of `materials`. The function `updateVersion` of the driver compares the base color with its snapshot, increases the version when they differ, and returns the version. The function `writeParametersToArray` writes the parameters into a given array.
- The function `getMaterialDriver` returns the driver of a material, or `null` for a material without parameters. `materials` re-exports the function for `renderer` as `@internal`.
- The prepare phase calls `updateVersion` for each batch of a frame. It writes the parameters into the buffer only when the version differs from the version that the buffer contains.
- The prepare phase holds the buffer, the bind group, and the version of each material in a `WeakMap`. The browser releases the buffer of an unreachable material at an unspecified time, as it does for a vertex buffer of 0029.
- The record of a batch holds the bind group of its material.

### Lights on the GPU

- Bind group 3 holds the lights in four buffers. Binding 0 is a uniform buffer. Bindings 1, 2, and 3 are the storage buffers of the directional lights, the point lights, and the spot lights, in this order.
- The uniform buffer holds the sum of the luminances of the ambient lights and the number of the lights in each storage buffer. The extract phase multiplies the luminance of each ambient light by its color before it adds up the products.
- An element of the directional lights holds the direction, the color, and the illuminance. An element of the point lights holds the position, the inverse of the range, the color, and the luminous intensity. An element of the spot lights holds the same values as an element of the point lights. It also holds the direction and the cosines of the inner and the outer angle.
- The shader multiplies the color by the illuminance or by the luminous intensity.
- The extract phase replaces the inner angle of a spot light by the outer angle when the inner angle is greater than the outer angle.
- One function of the shader evaluates the distance and the range for the point lights and for the spot lights.
- The extract phase copies the color and the amount of each punctual light without a change. It computes the direction, the inverse of the range, the cosines, and the sum of the ambient lights. These values are the same for every fragment.
- The prepare phase uploads the lights on every frame. A light has no version, because its world matrix is read on every frame in either case.
- `MaterialShaderDescriptor` has the property `requiresLights`. A pipeline has bind group 3 only when its shader requires lights, so the pipeline of `NormalMaterial` has none.

### Camera on the GPU

- Bind group 0 holds the view-projection matrix, the position of the camera in world space, and the exposure. The vertex stage and the fragment stage read the bind group.

### Changes to 0028 and 0029

- `ShaderDescriptor` holds only the WGSL code and the names of its two entry points. Every shader has these properties. 0028 also gives it the names of the required vertex attributes.
- The module `materials` provides the type `MaterialShaderDescriptor`, which extends `ShaderDescriptor` with the properties that only the shader of a material has. These properties are `requiredAttributeNames`, `parametersByteSize`, and `requiresLights`.
- The getter `shader` of `Material` returns a `MaterialShaderDescriptor`, so both types are parts of the public API. A tone mapper has a `ShaderDescriptor`.
- A value that WGSL declares with `const` is named in CONSTANT_CASE, as [code-style.md](../code-style.md#shaders) states. 0028 names it in camelCase.
- Bind group 1 holds the data of the instances. An instance is one drawn copy of a mesh. Each `Mesh` of a frame has one instance. The shader code and the renderer use the term "instance" where 0028 and 0029 use "mesh" for an element of this group.
- The pipelines share the layouts of bind groups 0 and 1. The pipelines of materials with parameters also share the layout of bind group 2. The pipelines with lights also share the layout of bind group 3. 0029 gives every pipeline the same pipeline layout.
- Bind group 3 follows bind group 2. The layout of bind group 2 varies between materials once materials have textures, in milestone 7. 0028 places the bind group whose layout varies last.
- A render pass binds groups 0, 1, and 3 once. It binds group 2 when the material changes.
- The prepare phase consists of parts. Each part owns the GPU resources of one subject, such as the camera, the lights, or the pipelines of the materials. 0029 makes the maps of the vertex buffers and of the index buffers fields of the prepare phase itself.
- Only the class of the prepare phase writes to the frame resources, because no part receives them. The members of a part provide each resource that this class requires, such as a bind group or a pipeline.

### Tests

- The tests that render a `StandardMaterial` or a light belong to `renderer.gpu.test.ts`, because their subject is the frame that `render` draws. A value that can be derived by hand is compared with the pixels, as 0037 requires.

### Rejected alternatives

- One descriptor for the shaders of the materials and of the tone mappers: a tone mapper would state vertex attributes, parameters, and lights that it never has. Each new property of a material would also change every tone mapper.
- The name `PBRMaterial`: a later material for cloth would also be physically based, so the name would no longer distinguish the class. The acronym would also help only a reader who knows it.
- The name `MetallicRoughnessMaterial`: it would suggest a metal for surfaces such as wood and plastic.
- A reflectance on a perceptual scale, `F0 = 0.16 * reflectance^2`, as in Filament and Bevy: the number would not be the physical quantity that its name states. The scale also cannot express a reflection above 0.16, such as that of diamond.
- A diffuse reflection without the factor `1 - Fd`, as in Filament: a white non-metal would reflect 4 percent more light than it receives even at normal incidence.
- The factor `1 - F` with the mixed `F0`, as in the simplified listing of glTF 2.0.1: a white surface with a metallic value of 0.5 would lose about a quarter of the ambient light.
- The separable form of the visibility term, as in glTF 2.0.1: that specification itself calls the height-correlated form more accurate.
- A choice of the distribution, the visibility term, and the Fresnel term by the consumer, as a render view offers a choice of the tone mapper: each combination would require a shader of its own. A later image-based light also relies on data that is precomputed for one distribution and one visibility term. Methods for such a choice can be added later without a breaking change.
- A lower bound of the roughness in `setRoughness`: the getter would return a value that the consumer did not assign.
- The split-sum approximation for the ambient specular reflection: it would require a precomputed texture or a fitted function, a cost that only an image-based light justifies.
- A matrix for normals that the extract phase computes and uploads, as in Filament: the matrix is derived data. The CPU also could not compute it for world matrices that a compute shader produces. The size of an instance would grow from 64 to 112 bytes.
- One storage buffer for the parameters of all materials: a material with textures requires a bind group in any case, because WebGPU has no standard way to select a texture by an index. The data of one material would then lie in two places.
- A public method `update` of `Material`: its name would not state what it updates. A consumer would also not know whether to call it.
- A comparison of all parameters on every frame, without a version: it would depart from the versions of the other classes of the library.
- One array for the point lights and the spot lights, as in Filament and Bevy: a point light would hold a direction and cosines that it ignores. Each element would also have to state its kind. One array would simplify the lists of lights that a later culling requires, but the layout can change without a change of the public API.
- A cone that is stored as a factor and an offset of the cosine, as in Filament and Bevy: the two numbers would not explain themselves.
- A color that the renderer multiplies by the amount of light before the upload, as in Bevy: it would save only one multiplication for each light and fragment. An element would not become smaller, because the illuminance occupies the padding after a `vec3f`.
- One class of light source for point lights and spot lights: a point light would have cone angles and a housing that it ignores.
- The lights in bind group 0, as in Bevy: one group would hold two subjects. The pipeline of a material without lighting would also include the lights.
- An exposure that multiplies each light: Filament requires this for arithmetic in 16-bit floats, whereas the shaders of the library compute in 32-bit floats.
- A class with a method `execute` for each step of the prepare phase: several classes would write to the frame resources. The record of a batch also holds resources of several subjects, so the step of the batches would depend on other steps.
- A common interface of the parts that hold buffers, bind groups, or pipelines for the objects of a consumer: no code would use the interface, because the class of the prepare phase calls each part directly. These parts also use different keys and update a resource under different conditions.
- The image tests next to the material, with an exception to the import rules: a lower module would depend on `renderer`.
- The image tests in a directory of their own: the directory would require rules of its own. The test of `NormalMaterial` also belongs to `renderer` already.

## Consequences

- This ADR resolves two former open questions of [architecture.md](../architecture.md). One concerns the image tests of the modules below `renderer`. The other concerns the constants of WGSL.
- A reflectance of 0 does not remove the specular reflection at grazing incidence, because the Fresnel term still reaches 1 there.
- A rough metal appears too dark, because the model ignores light that is reflected several times between the microfacets. A white metal reflects on average 88 percent of the light at a roughness of 0.5 and 41 percent at a roughness of 1.
- A smooth non-metal reflects more light than it receives at grazing angles, because the factor `1 - Fd` only reduces this excess.
- The shader computes some dot products more than once for each light, because the functions of the terms receive vectors. Functions that receive the dot products remain a possible optimization.
- A surface that a mirroring world matrix transforms has correct normals but shows its back faces, because the renderer culls the wrong faces. This limit exists since milestone 3. Its removal requires a pipeline with the opposite front face.
- The table values of the index of refraction of metals do not suit `setReflectanceFromIOR`, because the reflection of a metal also depends on its absorption. A metal states its reflection through the base color.
- A default device has four bind groups, all of which are now assigned. A later group would require the lights to share group 0 with the camera. This change would not affect the public API.
- Many different materials cause many changes of bind group 2. A standard way to select textures by an index would allow one buffer for all materials.
- The lower bound of the ramp widens a cone whose angles are equal or almost equal, and every cone below about 0.26 degrees. A cone of 1 degree with equal angles ends at about 1.03 degrees. A much narrower cone with the housing `REFLECTOR` emits several times its flux.
- A change of the reflection model or of the ambient approximation changes the golden images.
- Emission, transparency, and textures remain open. Emission and transparency join the material no later than milestone 8, whose files contain them.
- The documents that cite 0028 or 0029 for their rules cite this ADR once it is accepted, as an editorial correction.
- The acronyms `IOR` and `BRDF` join the vocabulary of [api-conventions.md](../api-conventions.md#vocabulary). The sources of the reflection model join [references.md](../references.md).
