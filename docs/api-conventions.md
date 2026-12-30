# API conventions

This document defines the naming and the semantics of the public API of spurv. It relies on the terms that [code-style.md](code-style.md) defines for the form of the code. The math value types of [0005](decisions/0005-math-conventions.md), such as `Vector3`, `Quaternion`, and `Matrix4`, are value types in the sense of the code style.

## Vocabulary

In addition to the short forms that the code style permits ([code-style.md](code-style.md#naming)), the following short forms may appear in names:

- the vector components `x`, `y`, `z`, and `w`;
- the color components `r`, `g`, and `b`;
- the texture coordinates `u` and `v`, as in `addressModeU`;
- matrix elements, written as `m` followed by the row and the column index, both counted from 0: `m00`, `m23`;
- the acronyms `GPU`, `URL`, `JSON`, `WGSL`, `GLTF`, `PNG`, `RGB`, `RGBA`, `HDR`, `SRGB`, `PBR`, `BRDF`, `ACES`, `UV`, `NDC`, `LOD`, `IOR`, and `MSAA`;
- the name of the tone mapper `AgX`, written `AGX` in an enum key;
- the dimension terms `1D`, `2D`, and `3D` within a compound identifier, such as `InputAxis2DSource`;
- the texture term `mip` within a compound identifier, such as `mipLevel`;
- the filter terms `mag` (magnification) and `min` (minification) within a compound identifier, such as `magFilter` and `minFilter`;
- the short form `hex` for a hexadecimal number, either alone or within a compound identifier such as `setFromHex`;
- the interpolation terms `lerp` (linear interpolation) and `slerp` (spherical linear interpolation), either alone or within a compound identifier such as `inverseLerp`.

In the name of a type, a digit without the letter `D` states the size of a vector or a matrix. The size of a vector is the number of its components, as in `Vector2`. The size of a matrix is the number of its rows, as in `Matrix4`. The term `1D`, `2D`, or `3D` states the dimension of the space in which a type operates, as in `Transform3D`.

The mathematical module of the library is `math`. Only the code of this module and shader code name local variables after the notation of a formula ([code-style.md](code-style.md#naming)).

## Units

- Angles are expressed in radians throughout the API, `fieldOfView` included. Angles are converted with `degreesToRadians()` and `radiansToDegrees()`.
- Distances are expressed in meters.
- Time is expressed in seconds. A value that a browser API reports in milliseconds is converted to seconds where the value enters the library.
- Temperature is expressed in kelvins.
- Photometric quantities are expressed in these units: luminous flux in lumens, luminous intensity in candelas, illuminance in lux, and luminance in candelas per square meter.
- An aperture is expressed as an f-number.
- The sensitivity of a sensor is expressed as an ISO speed.
- An exposure value and an exposure compensation are expressed in stops. An exposure value refers to the sensitivity ISO 100.

## Methods

The verbs `copy`, `write`, and `compute` name the kind of the target of a method and state whether the call performs a computation.

- `copy` transfers a value between the receiver and an instance of the type of that value. `copy(vector)` copies into the receiver. A method that copies one of the values of the receiver into a given instance names that value and ends in `To`: `node.copyWorldMatrixTo(matrix)`.
- `write` transfers the components of a value that the receiver holds into an array or a typed array. A method that writes a value other than the receiver itself names that value: `writeWorldMatrixToArray(array, arrayOffset = 0)`.
- `compute` derives a value on every call and stores it in a given instance. Such a method names that value, ends in `Into`, and takes its target as the first parameter: `camera.computeViewMatrixInto(matrix)`.

Every `copy`, `write`, or `compute` method returns its target. The methods of the following list are exceptions to these rules. Each of them writes the given data into the receiver and returns nothing.

- `RenderDeviceBuffer.write(data, bufferOffset, dataOffset = 0)` ([0022](decisions/0022-render-device-resources.md))
- `RenderDeviceTexture.writeBytes(data)` ([0048](decisions/0048-textures-on-the-gpu.md))
- `RenderDeviceTexture.writeImageBitmap(imageBitmap)` ([0048](decisions/0048-textures-on-the-gpu.md))

Every value type provides the methods of the following table, with the same names and the same semantics. The table shows the signatures of `Vector3`. Another value type takes its own components and names the parameter of `copy`, `equals`, and `notEquals` after its own kind ([code-style.md](code-style.md#classes-and-functions)).

| Method                                 | Semantics                                                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `set(x, y, z)`                         | Assigns the components                                                                                    |
| `setFromArray(array, arrayOffset = 0)` | Assigns the components read from an `ArrayLike<number>`                                                   |
| `copy(vector)`                         | Copies the value of an instance of the same type                                                          |
| `clone()`                              | Creates a new instance with the same value                                                                |
| `equals(vector, tolerance = 0)`        | Determines whether every component differs from the matching component of `vector` by at most `tolerance` |
| `notEquals(vector, tolerance = 0)`     | Determines whether `equals` is false                                                                      |
| `writeToArray(array, arrayOffset = 0)` | Writes the components into the given array without allocating and returns the array                       |

These rules supplement the table:

- The parameter `arrayOffset` of `setFromArray` and `writeToArray` is the index of the first element in the given array.
- Methods that assign the receiver from another representation, such as `setFromArray` or `setFromAxisAngle`, belong to the assignment group and follow `set` ([code-style.md](code-style.md#classes-and-functions)).
- `writeToArray` belongs to the conversion group.

Operations follow these rules:

- A binary operation combines the receiver with its operand. When the result has the type of the receiver, the operation stores the result in the receiver. For example, `a.subtract(b)` sets `a` to `a - b`.
- An operation has no variant that takes both values as parameters. A result that involves several values is composed by chaining: `target.copy(a).add(b)`.
- Matrices and quaternions also provide `premultiply(operand)`, which multiplies in the opposite order. `a.multiply(b)` sets `a` to `a * b`. `a.premultiply(b)` sets `a` to `b * a`.
- A method that sets the receiver to a named value or a standard construction of its type is named with a noun only: `identity()`, `perspective()`.
- The method `apply(value)` of an input modifier applies the modifier to the given value. For a vector, `apply` changes the given vector in place and returns that vector. For a number, `apply` returns the result.

A method that transforms a vector by a matrix is named after the kind of the transformation:

| Method                        | Semantics                                                                  |
| ----------------------------- | -------------------------------------------------------------------------- |
| `transformLinear(matrix)`     | Transforms the vector as a direction, by the upper-left 3x3 block only     |
| `transformAffine(matrix)`     | Transforms the vector as a point and assumes the bottom row `(0, 0, 0, 1)` |
| `transformProjective(matrix)` | Transforms the vector by the whole matrix and divides the result by `w`    |

Math value types handle degenerate input as [0005](decisions/0005-math-conventions.md) defines. When a result does not exist for the input, a method of a math value type leaves the receiver unchanged. This rule covers a zero vector or a zero quaternion that a method normalizes. It also covers a zero quaternion or a singular matrix that a method inverts.

## WebGPU

- The library surfaces every GPU error to the caller, whether a validation error, an out-of-memory condition, a device loss, or a shader compilation failure.
- A GPU resource is never held at module level ([code-style.md](code-style.md#module-scope)). It is a field of the renderer or of the device that owns it.
- For enum objects, WebGPU is an external API in the sense of [code-style.md](code-style.md#enum-objects). In `VertexFormat.FLOAT32X3 = 'float32x3'`, the value is the string that WebGPU expects.
- No class, interface, or type alias begins with the prefix `GPU` ([code-style.md](code-style.md#naming)).
