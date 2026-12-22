# 0041. Color

- Status: Proposed
- Date: 2026-12-19

## Context

This ADR decides where the type of a color lives, which values it holds, and in which color space a consumer states a color. It also decides whether the type holds an alpha component and how a temperature becomes a color.

Milestone 6 introduces lights and a metallic-roughness material ([architecture.md](../architecture.md#milestones)). Both require a color. A light source has the color of its emission. A material has a base color. The library has no type for a color. This decision precedes the code of the lights and of the material.

The decision builds on these ADRs:

- [0005](0005-math-conventions.md), math: a math value type is a mutable class without inheritance, which stores 64-bit floats. Its component fields are public because they carry no invariants. It never throws for degenerate input but produces a result that its documentation states.
- [0036](0036-color-and-tone-mapping.md), color: every shader computes in linear color. The GPU sRGB-encodes the color of a frame as it writes into a view of the canvas with the suffix `-srgb`.
- [0039](0039-module-boundaries-and-layers.md), module boundaries: a module imports only from lower layers. The module `math` lies in layer 0, below every module that requires a color.

A shader never decodes sRGB-encoded values itself. The GPU decodes the color textures of milestone 7 through formats with the suffix `-srgb`. So the GPU decodes every color that reaches the library except a color that a consumer states as numbers. glTF states its color factors, such as `baseColorFactor` and the color of a light, as linear values.

## Decision

### Type

- The module `math` provides the class `Color`, a math value type of 0005 with the public fields `r`, `g`, and `b`.
- A color holds linear values with the primaries and the white point of sRGB.
- A component carries no invariant, so it may exceed 1, as the color of an emissive surface or of a warm light may. A class that returns a color for changes in place cannot validate that color. So the documentation of that class states the range that the class expects.
- The constructor accepts `r`, `g`, and `b` with the default value 0, as the constructor of `Vector3` accepts its components.
- `Color` provides the standard methods of [api-conventions.md](../api-conventions.md#standard-methods).
- The getter `relativeLuminance` returns `0.2126 * r + 0.7152 * g + 0.0722 * b`. These weights are the row of Y in the matrix of IEC 61966-2-1 that converts linear sRGB into CIE XYZ. The getter derives a value from the components, as the getter `length` of `Vector3` does. The name states that the value has no unit, unlike a luminance in candelas per square meter.

### Color spaces

- The method `set(r, g, b)` assigns linear values, which are the values that a color stores and that glTF states.
- The method `setFromSRGB(r, g, b)` decodes each given component with the transfer function of sRGB that IEC 61966-2-1 defines. It assigns the decoded components.
- The method `setFromHex(hex)` reads the red, green, and blue bytes of the given integer, as in `0xff8800`. It divides each byte by 255 and decodes the quotient as `setFromSRGB` does. It reads only the lowest 24 bits of the integer, because 0005 requires a documented result for every input. CSS and color pickers state colors in this form, which is always sRGB-encoded.

### Temperature

- The method `setFromTemperature(temperature)` assigns the color of a black body at the given temperature in kelvins.
- The method approximates the Planckian locus in the CIE 1960 UCS with the rational functions of Krystek (1985). These functions hold from 1000 K to 15000 K. The method converts the result into CIE XYZ and then into linear sRGB with the matrix of IEC 61966-2-1.
- The method clamps to 0 each component that the conversion makes negative. Then it scales the result to a relative luminance of 1. A color of a temperature therefore changes only the chromaticity of white. An amount of light that such a color multiplies keeps its value, so a lamp of 2700 K emits the lumens that its package states.
- The method clamps a temperature outside the interval from 1000 K to 15000 K into that interval.

### Alpha

- A color has no alpha component. The colors of a light, of an ambient light, and of an emissive surface have no alpha. In milestone 8, the opacity of a surface becomes a property of the material, together with the alpha modes of glTF.

### Rejected alternatives

- A module `color`: it would hold a single class, whose conversions require nothing that `math` lacks. It would also add a module and a row to the layers.
- `Vector3` for colors: the names `x`, `y`, and `z` state no channel. Operations such as the cross product have no meaning for a color. A vector would also have to provide conversions between color spaces.
- sRGB-encoded values in the fields: a stored value would differ from the value that a shader computes with, so the renderer would convert it at every upload.
- A method `set` that assigns sRGB-encoded values: the value that a field returns would differ from the value that `set` received. Every caller would also have to encode a factor of glTF before it assigns the factor.
- Separate types for linear values and for sRGB-encoded values: every member that accepts a color would require both types or a conversion. By contrast, the names of the methods already state the color space at the call site.
- An alpha component: it would have no meaning for most uses of a color. It would raise the question of whether the other components are premultiplied. Every standard method would also carry a fourth component.
- A color of a temperature scaled so that its largest component equals 1: a warm color would then have a relative luminance below 1. An amount of light that such a color multiplies would therefore shrink, to about half for 2700 K.
- The getter named `luminance`: a light source states a luminance in candelas per square meter. Two members of the same name with different units would therefore read ambiguously side by side.

## Consequences

- The responsibility of `math` in [architecture.md](../architecture.md#modules-and-layers) becomes vectors, quaternions, matrices, and colors.
- `set` reads a value that a consumer copies from a color picker as a linear value. Such a value therefore appears lighter and paler than the consumer intended. The documentation of `set` points to `setFromSRGB`.
- A color of a temperature may exceed 1 in a component. It therefore suits the color of a light but not a base color, which reflects at most the luminous flux that it receives.
- The Planckian locus passes near the white point of sRGB but not through it. A temperature of about 6500 K therefore produces a color close to white but not exactly white.
- The loader of milestone 8 assigns the RGB part of `baseColorFactor` through `set` and passes its alpha to the opacity of the material.
- A clear color for a transparent canvas, which [0038](0038-renderer-and-render-views.md) leaves for later, requires an opacity beside the color.
- The renderer converts a color into 32-bit floats when it uploads it, as 0005 states for every math value type.
- The short forms `r`, `g`, `b`, and `hex` join the vocabulary of [api-conventions.md](../api-conventions.md#vocabulary). Temperature in kelvins joins the units of that document. IEC 61966-2-1 and Krystek 1985 join [references.md](../references.md).
