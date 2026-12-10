# math

Goal: the conversions, the damping, and the clamping that the behaviors of [0034](../decisions/0034-controllers.md) require, as milestone 5 requires ([architecture.md](../architecture.md#milestones)).

## Rotations

- [x] `Vector3.rotate(quaternion)` in the transformation group, which rotates the vector by the given quaternion through two cross products, after Reinalter, *A faster quaternion-vector multiplication* ([references.md](../references.md))
- [x] `Quaternion.computeYawPitchInto(vector)` in the conversion group, which computes the yaw about Y into X and the pitch about X into Y, for the decomposition in the order yaw, pitch, and roll ([0035](../decisions/0035-scene-update-pass.md))
- [x] `Quaternion.setFromYawPitch(yaw, pitch)` in the assignment group, which builds the rotation of the same decomposition without a roll, after the object-to-upright quaternion of Dunn, Parberry, *3D Math Primer*, section 8.7.5 ([references.md](../references.md))

## Damping

- [x] `dampingFactor(rate, deltaTime)`, which computes the factor of exponential damping from a rate per second and a duration in seconds, independent of the frame rate, after Holmer, *Lerp smoothing is broken* ([references.md](../references.md))
- [x] `damp(vector, rate, deltaTime)` of `Vector2` and `Vector3` after `lerp`, and `damp(quaternion, rate, deltaTime)` of `Quaternion` after `slerp`, in the interpolation group, each of which interpolates toward the given value by the factor of `dampingFactor`
- [x] A factor of zero from `dampingFactor` for a duration of zero, an infinite rate included

## Clamping

- [x] `clamp(min, max)` of `Vector2` and `Vector3` in the arithmetic group, after `Vec2::clamp` of glam ([references.md](../references.md)), which limits each component to the corresponding components of the given bounds as the function `clamp` does, so a lower bound greater than the upper bound yields the upper bound

## Exports

- [x] Public exports in `src/index.ts`

## Out of scope

Conversions of Euler angles in every order of axes, a roll in the conversion into yaw and pitch, and `Matrix4.lookAt`.
