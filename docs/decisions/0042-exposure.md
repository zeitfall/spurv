# 0042. Exposure

- Status: Proposed
- Date: 2026-12-23

## Context

This ADR decides which object holds the exposure of a frame and which quantities a consumer states to control it. It also decides how these quantities become the factor that scales the luminance of a scene, and which values a new camera has.

The lights of the library state physical amounts of light. The luminance of a sunlit surface can therefore be several hundred times that of a surface in a room. A tone mapper expects values near the interval `[0, 1]`, so the luminance has to be scaled before it reaches the tone mapper.

The decision builds on these ADRs:

- [0023](0023-camera-and-projection.md), cameras: a `Camera` holds a `Projection` and is the component through which the renderer views a scene. The renderer reads the camera only in the extract phase.
- [0026](0026-scene-components-and-meshes.md), components: a node holds at most one component of each class.
- [0036](0036-color-and-tone-mapping.md), color: the HDR target holds exposed values. The exposure is applied where light is computed, before a value is written.
- [0038](0038-renderer-and-render-views.md), render views: a setting that can differ between two views of the same scene through the same camera belongs to `RenderView`. A setting that cannot differ between such views belongs to the camera when it is a property of a physical camera, such as its projection.
- [0040](0040-lights.md), lights: a light source converts the quantities that the consumer states into the quantity that the renderer requires.

Three terms describe the exposure:

- The exposure settings are the aperture, the shutter time, and the sensitivity of a camera.
- The exposure value describes the exposure settings by one number on a logarithmic scale, on which one unit is a stop. This ADR always states the exposure value for the sensitivity ISO 100. The literature calls this value EV100. A greater exposure value admits less light and produces a darker frame.
- The exposure is the linear factor that multiplies a luminance. An increase of the exposure value by one stop halves the exposure.

## Decision

### Owner

- `Camera` holds the exposure settings and the exposure compensation. Two render views that share a camera share its exposure, as they share its projection.
- A consumer that replaces the camera of a render view therefore also replaces the exposure. A camera in a room and a camera in sunlight each keep the exposure that suits their surroundings.

### Exposure settings

- The getter `aperture` returns the aperture as an f-number, the ratio of the focal length to the diameter of the opening. A greater f-number admits less light.
- The getter `shutterTime` returns the time in seconds during which the sensor receives light.
- The getter `sensitivity` returns the sensitivity of the sensor as an ISO speed.
- The methods `setAperture`, `setShutterTime`, and `setSensitivity` assign the exposure settings.
- The exposure settings affect only the brightness of a frame. They produce no depth of field, no motion blur, and no noise.

### Exposure compensation

- The getter `exposureCompensation` returns an offset in stops, which the method `setExposureCompensation` assigns. An increase by one stop doubles the exposure.
- The exposure compensation lets a consumer brighten or darken a frame in stops without a choice between the three exposure settings.

### Derived values

- The getter `exposureValue` returns `log2(aperture^2 / shutterTime * 100 / sensitivity)`. It describes only the exposure settings and excludes the exposure compensation.
- The getter `exposure` returns the exposure, which includes the exposure compensation:

```
exposure = 2^exposureCompensation / (1.2 * aperture^2 / shutterTime * 100 / sensitivity)
```

- The divisor is the luminance in candelas per square meter that saturates the sensor. With an exposure compensation of 0, a surface of this luminance receives the value 1.
- The factor 1.2 is `78 / (0.65 * 100)`. The number 78 comes from the saturation-based speed of ISO 12232. The number 0.65 is the typical share of light that a lens transmits. Lagarde and de Rousiers (2014) and Filament use both numbers.
- Both getters are read-only and compute their value on every call. No method assigns the exposure value or the exposure, so they change only with the exposure settings and the exposure compensation.
- The renderer reads the getter `exposure` in the extract phase and never converts the exposure settings itself.

### Default values

- A new camera has the aperture f/16, the shutter time 1/125 s, the sensitivity ISO 100, and the exposure compensation 0. Its exposure value is about 15.
- These values follow the rule Sunny 16 of photography. They suit a scene that a directional light of about 100000 lux illuminates.
- The constructor of `Camera` continues to accept only a projection.

### Validation

- The methods `setAperture`, `setShutterTime`, and `setSensitivity` throw a `RangeError` for a value that is not positive and finite.
- The method `setExposureCompensation` throws a `RangeError` for a value that is not finite.

### Rejected alternatives

- The exposure as a member of `RenderView`: a consumer that switches between cameras would have to assign the exposure after every switch. An omission would produce a white or a black frame without any error.
- The exposure value as the only property: it determines the brightness alone, whereas a later depth of field requires the aperture. A later motion blur requires the shutter time. The aperture would then exist beside an exposure value that ignores it. Bevy separates the two in this way.
- A method that assigns the exposure value beside the exposure settings: one exposure value corresponds to many combinations of settings, so the method would have to choose which settings it changes.
- An object that the camera holds, with one class for the exposure settings and one class for an exposure value: a camera with an exposure value would have no aperture for a later depth of field.
- One method that assigns the three exposure settings together, as in Filament: every other property of the library has a method of its own.
- The name `shutterSpeed`: Filament and Unity state it in seconds, whereas Unreal Engine and Godot state its reciprocal. A consumer that passes 125 for a time of 1/125 s would receive a white frame. The course notes of Lagarde and de Rousiers use the name `shutterTime` in their code.
- The name `iso`: it names the scale, whereas the other properties of the library name the quantity and document its unit.
- Methods that raise or lower the exposure by a step: `setExposureCompensation` already provides this. The step and its limits also belong to the application.
- Presets for typical surroundings: a preset is a set of three numbers, which the documentation can list. Presets can be added later without a breaking change.
- Default values with an exposure value of 9.7, as in Bevy: they would suit neither a sunlit scene nor a scene in a room.
- Exposure settings as required arguments of the constructor: a scene without lights would have to state settings that have no effect.
- Values that the methods clamp into a realistic interval, as in Filament: a clamped value would hide an error of the consumer.

## Consequences

- This ADR answers the question on the form of the exposure that 0040 leaves open.
- A scene in a room appears almost black with the default values. A white surface at a distance of 1 m from a lamp of 800 lumens receives a value of about 0.0005. The documentation of `Camera` states this and lists typical exposure settings.
- The exposure applies only to values that a shader computes from light. The colors of `NormalMaterial` and the clear color are not luminances, so the exposure does not change them.
- A consumer that requires a certain exposure value derives the exposure settings from it.
- Two render views with different exposures require two cameras. A node holds one camera, so the second camera requires a node of its own.
- An exposure that suits a dark scene can raise the reflection of a light source above the largest value of the HDR target. [0043](0043-standard-material.md) bounds the value that the shader writes.
- 0043 also decides how the exposure reaches the shader and at which point of the computation it multiplies the light.
- Automatic exposure measures the image of a render view and requires a new ADR. The exposure compensation then offsets the measured exposure value.
- The f-number, the ISO speed, and the stop join the units of [api-conventions.md](../api-conventions.md#units). ISO 12232 and the course notes of Lagarde and de Rousiers join [references.md](../references.md).
