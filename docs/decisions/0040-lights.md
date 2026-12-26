# 0040. Lights

- Status: Proposed
- Date: 2026-12-19

## Context

This ADR decides which kinds of light the library provides and which objects represent a light in a scene. It also decides in which units a consumer states the amount of light and how a spot light behaves when its cone changes. Finally, it decides how far a light reaches and from where a light takes its position, its direction, and its color.

Milestone 6 introduces lights in physical units ([architecture.md](../architecture.md#milestones)). The module `lights` of layer 2 holds them.

The decision builds on these ADRs:

- [0005](0005-math-conventions.md), math: space is right-handed with Y up, as in glTF. A camera looks down -Z, as in glTF.
- [0023](0023-camera-and-projection.md), cameras: a camera derives its view from the world matrix of its node. A scale that is not uniform on the node or on an ancestor distorts the view.
- [0025](0025-frozen-enum-objects.md), enum objects: an enumeration is an object literal frozen with `Object.freeze`, from which its union type is derived.
- [0026](0026-scene-components-and-meshes.md), components: the classes of components form no hierarchies. A component holds its variants, as a `Camera` holds a `Projection`. A node holds at most one component of each class. Several components of one class are expressed with child nodes. The renderer traverses the tree on every frame to find the components.
- [0033](0033-scene-component-lifecycle.md), inheritance: a class that extends `SceneComponent` is not extended further. An abstract base inside a module may own state that its subclasses share.
- [0034](0034-controllers.md), controllers: a behavior of a controller moves a node forward along -Z of the node.
- [0036](0036-color-and-tone-mapping.md), color: every shader computes in linear color. The exposure is applied where the lights are evaluated, before a value is written into the HDR target.
- [0038](0038-renderer-and-render-views.md), render views: a setting that describes the content of a scene, such as a skybox, belongs to the scene.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: a module imports only from lower layers, so `scene` in layer 1 cannot import `lights` in layer 2.
- [0041](0041-color.md), color: `Color` of the module `math` holds linear values, which a consumer changes in place.

The extension KHR_lights_punctual of glTF, which the loader of milestone 8 reads, describes a light as an object in an array of the file. Several nodes may refer to one light of glTF. A node refers to at most one light of glTF. A light of glTF shines along -Z of its node. The scale of the node affects none of the properties of the light. The extension states the amount of a directional light in lux. It states the amount of a point light and of a spot light in candela. Each amount is the amount that the light emits when its color is pure white. Each component of the color multiplies the amount. The range is optional and infinite when it is absent. The extension measures the cone angles of a spot light from its axis, with the defaults 0 and `pi / 4`. It recommends a falloff between the two angles that is the square of a linear ramp of the cosine.

## Decision

### Kinds of light

- The library provides four kinds of light: directional, point, spot, and ambient.
- A directional light, a point light, and a spot light are punctual. A punctual light emits from a direction or from a point without size.
- An ambient light is a uniform environment, from which the same luminance arrives from every direction. An ambient light is the case of image-based lighting whose environment is uniform. A later image-based light therefore generalizes the ambient light.
- An ambient light lights both the diffuse and the specular reflection of a material.

### Component and light sources

- A light is the component `Light` of the module `lights`. `Light` extends `SceneComponent` directly. A light holds a light source, which describes what the light emits, as a `Camera` holds a `Projection`.
- The constructor of `Light` accepts a light source. The getter `source` returns the light source. The method `setSource` replaces the light source while the light remains on its node.
- `LightSource` is an abstract class of the module. Its subclasses are `DirectionalLightSource`, `PointLightSource`, `SpotLightSource`, and `AmbientLightSource`. The set of subclasses is closed, so the constructor of `Light` and its method `setSource` accept only an instance of one of these four classes. The renderer distinguishes the kinds by their classes.
- `LightSource` holds the color of the light source. The getter `color` returns the color as a `Color` that the consumer changes in place, as the getters of `Transform` return its vectors. A new light source is white.
- A subclass holds the amount of light and the other properties of its kind. The unit of the amount depends on the kind.
- The constructor of each light source accepts only its amount of light. Every other property has a default value. A method assigns each of these properties, except the color, and returns the light source.
- Several lights may hold one light source, as several meshes hold one geometry and one material.
- The names of the light sources repeat the term "light source" of physics, which names a concept, as `Projection` does.

### Position and direction

- A light takes its position and its direction from the world matrix of its node, as a camera does. A light source holds neither.
- A light shines along -Z of its node. A light on the node of a camera therefore shines where the camera looks. A light of glTF therefore requires no rotation.
- A directional light uses only the rotation of its node. A point light uses only the position of its node. A spot light uses both. An ambient light uses neither.
- The scale of the node affects no property of a light source. The direction is the normalized -Z axis of the world matrix. A negative scale along that axis therefore reverses the direction, as it mirrors the node. The renderer skips a directional light or a spot light whose axis has a length of zero.
- The place of a light in the tree determines only its position and its direction. A light lights the whole scene within its range, if it has one, wherever its node is.

### Units and color

- `DirectionalLightSource` states its illuminance in lux, the illuminance of a surface that faces the light. A light at an infinite distance has neither a finite luminous flux nor a finite luminous intensity. The illuminance is therefore the only quantity that describes such a light.
- `PointLightSource` and `SpotLightSource` state their luminous flux in lumens, the quantity that the package of a lamp states. A point light emits uniformly, so its luminous intensity is its luminous flux divided by `4 * pi`.
- The getter `luminousIntensity` of `PointLightSource` and `SpotLightSource` returns their luminous intensity in candelas. The renderer reads this getter. A light source converts the quantities that the consumer states into the quantity that the renderer requires, as a projection computes its own matrix.
- `AmbientLightSource` states the luminance of its environment in candelas per square meter.
- The getters `illuminance`, `luminousFlux`, and `luminance` return the amounts. The methods `setIlluminance`, `setLuminousFlux`, and `setLuminance` assign them.
- Each component of the color multiplies the amount, as a colored filter in front of a white lamp does. The amount is therefore that of the white lamp, as in glTF. A darker color lowers the emission. A black color stops the emission.

### Spot lights

- A spot light emits within a cone around its axis. The getters `innerConeAngle` and `outerConeAngle` of `SpotLightSource` return angles in radians, which are measured from the axis to the edge of the cone. The methods `setInnerConeAngle` and `setOuterConeAngle` assign them. The defaults are 0 and `pi / 4`, as in glTF.
- Within the inner angle, the falloff is 1. Beyond the outer angle, the falloff is 0. Between the two angles, the falloff is the square of a linear ramp of the cosine of the angle from the axis, as glTF recommends. The ramp is 1 at the inner angle and 0 at the outer angle.
- The enum object `SpotLightHousing` states what the housing of a spot light does with the luminous flux outside the cone. Its values are `REFLECTOR` and `ABSORBER`. The getter `housing` of `SpotLightSource` returns the housing. The method `setHousing` assigns the housing. The default is `REFLECTOR`.
- With `REFLECTOR`, the luminous flux is the flux of the beam. The luminous intensity is the flux divided by the weighted solid angle, which is the solid angle that the falloff weights: `2 * pi * ((1 - cos(inner)) + (cos(inner) - cos(outer)) / 3)`. The beam therefore emits exactly its flux, unless the lower bound of the ramp in [0043](0043-standard-material.md) widens the cone. A narrower cone concentrates the same flux, as the reflector of a spot lamp does. [spot-light-intensity.md](../derivations/spot-light-intensity.md) derives the weighted solid angle.
- With `ABSORBER`, the luminous flux is the flux of a bare bulb inside the housing. The luminous intensity is the flux divided by `4 * pi`, as for a point light, whatever the cone. A narrower cone removes luminous flux and leaves the center equally bright.
- Both housings produce the point light of the same flux when both angles equal `pi`, so that the cone covers the whole sphere.
- The getter `luminousIntensity` computes the intensity in 64-bit floats. It computes each term `1 - cos(angle)` as `2 * sin(angle / 2)^2`, which keeps its precision for a small angle.
- `SpotLightSource` does not validate the inner angle against the outer angle, because a separate method assigns each angle. The projection of 0023 likewise does not validate the near distance against the far distance.
- An inner angle that is not smaller than the outer angle produces a hard edge at the outer angle. In that case, the formula of the weighted solid angle takes the inner angle as equal to the outer angle. The shader of `StandardMaterial` bounds the difference of the cosines from below. 0043 states the formula of the ramp with this bound.

### Range

- A point light and a spot light have an optional range in meters, beyond which they contribute nothing. The getter `range` of `PointLightSource` and `SpotLightSource` returns `Infinity` for a light source without a range. The method `setRange` accepts `Infinity` to remove a range. The default is `Infinity`, as in glTF.
- The illuminance decreases with the square of the distance. The shader multiplies the illuminance by the window `saturate(1 - x^4)^2` of Karis (2013), in which `x` is the distance divided by the range. The window reaches zero at the range with a slope of zero, so the boundary of the reach of a light remains invisible.
- The shader clamps the distance in the law of the inverse square from below at 0.01 m. A surface at the position of a light therefore receives a finite illuminance.
- The renderer passes the inverse of the range to the GPU, because WGSL permits an implementation to assume that no value is infinite. The inverse is 0 for an infinite range.

### Ambient lights

- An ambient light is a component on a node. It therefore belongs to the scene, as 0038 requires for a setting that describes the content of a scene.
- The luminances of several ambient lights add up.
- The rotation of the node of an ambient light is reserved for the orientation of the environment of a later image-based light.

### Validation

- The constructors of the light sources and the methods that assign their properties validate their arguments. They throw a `RangeError` for an amount of light that is negative or not finite. They throw a `RangeError` for a range that is neither positive nor `Infinity`. They throw a `RangeError` for an inner angle outside `[0, pi]` or an outer angle outside `(0, pi]`. They throw a `RangeError` for a value that is not a `SpotLightHousing`.
- The constructor of `Light` and its method `setSource` accept only an instance of one of the four subclasses of `LightSource`. They throw a `TypeError` for any other value.
- A light source does not validate its color, since the consumer changes the color in place. A negative or undefined component is the responsibility of the consumer.

### Rejected alternatives

- One class of light with a kind from an enum object as an argument of its constructor: a directional light would carry a range and cone angles that it ignores. The unit of the amount of light would also depend on the kind.
- A component for each kind, each extending `SceneComponent` directly, as in Bevy: `getComponent` would return the exact class, but the renderer would look up four classes on every node of every frame. Each class would repeat the color. A change of kind would remove one component and add another. The form would depart from that of `Camera` and `Projection`. One light of each kind on one node would give little, since all lights on one node share a position and a direction.
- An abstract component `Light` with a subclass for each kind: 0026 and 0033 exclude a hierarchy of components.
- The color in `Light`: the color multiplies the amount, so the two describe one emission and belong to one object. The light of glTF also holds both. When a consumer replaces the light source, the color would remain, but a new light source describes a new lamp.
- The name `Source` for the base class: it would not identify the class outside its module, since the module `input` names the sources of its actions.
- The four light sources without a common base, under a union type: the classes share the color, which the base holds once.
- A color that a method copies and validates: the consumer would be unable to change the color in place, as it changes the vectors of `Transform`. Every change would require a copy.
- A position or a direction stored in the light source: the node and the light source would hold two copies of the same state.
- The axis -Y, so that a spot light without a rotation shines downward: it would depart from the camera, from the controllers of 0034, and from glTF.
- A luminous intensity that the renderer computes from the luminous flux: `SpotLightHousing` would be declared in `lights` and implemented in `renderer`, whereas a projection computes its own matrix.
- A function of `lights` that the renderer imports through an `@internal` re-export: [code-style.md](../code-style.md#exports) places `@internal` only on a re-export, so the conversion could not be a getter. A consumer also could not read the luminous intensity, which the data sheet of a spot lamp states in candelas.
- Luminous intensity in candelas for a point light and a spot light, as in glTF: the package of a lamp states lumens. With the housing `ABSORBER`, a luminous intensity of glTF converts exactly into a flux of `4 * pi` times that intensity.
- A single housing for every spot light: either housing describes real lamps. Only the housing `ABSORBER` converts a spot light of glTF independently of its cone.
- The intensity of `REFLECTOR` as the flux divided by the solid angle of the outer cone: the beam would emit less than its flux, a third of it for the default angles. For the default inner angle of 0, the weighted solid angle is a third of the solid angle of the outer cone.
- A boolean property that selects the housing: [code-style.md](../code-style.md#classes-and-functions) excludes boolean parameters, and the value of an enum object names its choice at the call site.
- A constructor of `SpotLightSource` that accepts every property: it would require an options object, whereas every property except the amount has a default that suits most lights.
- The window of KHR_lights_punctual without the square: its slope does not vanish at the range, so a ring can appear at the boundary of the reach of a light.
- A range that is always finite, with a default value or with a value derived from the amount of light: every default value is arbitrary. A derived value would change the reach of a light whenever its amount changes.
- An ambient light as a member of `Scene`: `scene` cannot import a type of `lights`. A member that holds only a color and a number could not later hold the texture of an environment.
- An ambient light that lights only the diffuse reflection: a metal has no diffuse reflection, so every metal outside the reach of the punctual lights would appear black. A later image-based light would also have to replace the concept.
- A color divided by its relative luminance, so that a light of any color emits exactly its stated amount: glTF defines the amount as that of a white light, so a loaded colored light would be several times too bright. A consumer also could not dim a light through its color. A color near black would switch from the full amount to none.

## Consequences

- The amounts of light are physical, so a frame appears white or overflows the HDR target until the exposure is applied. [0042](0042-exposure.md) decides the form of the exposure.
- 0043 decides the layout of the data of lights on the GPU and the shader code that evaluates lights. It also decides the approximation of the specular reflection of an ambient light and the transform of normals.
- The shader evaluates every light for every fragment, so a range reduces no work until the renderer culls lights. Culling requires a new ADR. The renderer cannot cull a light with an infinite range.
- The window dims a light also within its range. A surface at half the range receives about 88 percent of the illuminance that the law of the inverse square gives. A surface at 0.8 of the range receives about 35 percent of that illuminance. A range is therefore chosen well beyond the distance at which a light matters.
- The loader of milestone 8 passes the illuminance of a directional light, the color, the range, and the cone angles unchanged. It multiplies the luminous intensity of a point light and of a spot light of glTF by `4 * pi`. It assigns the housing `ABSORBER` to a spot light. A light of glTF to which several nodes refer becomes one light source that several lights hold.
- An outer angle of glTF never exceeds `pi / 2`, so every light of glTF is valid.
- A consumer that changes a light source changes every light that holds it.
- A node holds one light, so a lamp that combines a point light and a spot light requires a child node.
- An ambient light has a node of its own in the examples and in the documentation. The library does not enforce this convention.
- A consumer that changes a property of one kind of light retains its own reference to the light source. Otherwise, the consumer tests the class of the light source. 0026 states the same for `Camera.projection`.
- A consumer cannot define a kind of light, because the shader code of the library evaluates each kind. A new kind requires a new ADR.
- A scale that is not uniform on an ancestor tilts the direction of a light, as it distorts the view of a camera.
- With `REFLECTOR`, the intensity increases without an upper bound as the outer angle approaches 0.
- The getter `luminousIntensity` normalizes the intensity of `REFLECTOR` with the falloff of this ADR. The shader of `StandardMaterial` evaluates the same falloff. A contributor who changes the falloff therefore changes the modules `lights` and `materials`.
- The units lux, lumens, candelas, and candelas per square meter join [api-conventions.md](../api-conventions.md#units). Karis 2013 and KHR_lights_punctual join [references.md](../references.md).
