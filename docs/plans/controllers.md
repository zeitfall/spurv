# controllers

Goal: orbit and fly controllers on top of `input`, as milestone 5 requires ([architecture.md](../architecture.md#milestones)), on the decisions of [0034](../decisions/0034-controllers.md).

This plan relies on [math.md](math.md) and [scene.md](scene.md).

## Module

- [x] The row of `controllers` in layer 2 in [architecture.md](../architecture.md#modules-and-layers), which the import check reads ([0010](../decisions/0010-module-boundaries-and-layers.md))

## Controller

- [x] `Controller` with `addBehavior(order, behavior)`, `removeBehavior(behavior)`, and `behaviors()` in ascending order, and the errors that 0034 defines
- [x] The side table of the controller of each behavior
- [x] The forwarding of `update` and `attachedCallback` in ascending order and of `detachedCallback` in descending order
- [x] The callbacks of a behavior that is added to or removed from a controller attached to a node

## Behaviors

- [x] The abstract class `ControllerBehavior`
- [x] `LookControllerBehavior` with a range of the pitch and damping, which keeps target angles that the input changes and current angles that approach them, limits the target pitch to the range, builds the rotation from the current angles, returns the current angles from its getters, and assigns both angles in `setYaw`, `setPitch`, and `attachedCallback`
- [x] The range of the pitch of `LookControllerBehavior` through the getters `minPitch` and `maxPitch` and the methods `setMinPitch` and `setMaxPitch`, with the whole range `[-pi/2, pi/2]` by default, which throw a `RangeError` for a pitch outside `[-pi/2, pi/2]` and do not validate the relation of the two limits, as `PerspectiveProjection` does not for its distances ([0023](../decisions/0023-camera-and-projection.md)), so a minimum greater than the maximum holds the pitch at the maximum
- [x] The range of the yaw of `LookControllerBehavior` through the getters `minYaw` and `maxYaw` and the methods `setMinYaw` and `setMaxYaw`, without a limit by default, which throw a `RangeError` for `NaN` and for an infinite limit of the opposite sign, accept an infinite limit of the matching sign, and do not validate the relation of the two limits
- [x] `setYaw`, which throws a `RangeError` for a yaw that is not finite, `setPitch`, which throws a `RangeError` for a pitch outside `[-pi/2, pi/2]`, and `attachedCallback`, all of which limit the angles that they assign to their ranges
- [x] The yaw of `LookControllerBehavior` without a wrap into one turn, so the getter `yaw` returns the accumulated angle
- [x] The damping of `LookControllerBehavior` through the getter `dampingRate` and the method `setDampingRate`, with one rate for both angles, which throws a `RangeError` for a rate that is not positive, `NaN` included, and accepts `Infinity` as no damping, which is the default
- [x] `FlyControllerBehavior` with a speed of 8 meters per second by default, which `setSpeed` assigns and which throws a `RangeError` for a speed that is negative or not finite, and with damping through `dampingRate` and `setDampingRate` as in `LookControllerBehavior`, whose getter `velocity` returns the live current velocity in the space of the parent, which approaches by damping the target velocity that the input and the speed give, and whose update adds to the position of the node the exact displacement of the damped velocity over the duration, independent of the frame rate, and whose `attachedCallback` sets the velocity to zero
- [x] `ArmControllerBehavior` with a range of the distance, from 0.1 meters without an upper limit by default, a factor of the zoom of 1.25 by default, and damping as in `LookControllerBehavior`, whose `setDistance` and `setMinDistance` throw a `RangeError` for a distance that is not positive or not finite, whose `setMaxDistance` throws a `RangeError` for a distance that is not positive and accepts `Infinity`, whose `setZoomFactor` throws a `RangeError` for a factor that is less than 1 or not finite, whose getter `focus` returns the live focus point in the space of the parent, at the origin by default, and which keeps a target distance that the zoom changes and a current distance that approaches it, returns the current distance from its getter, and assigns both distances in `setDistance` and in `attachedCallback`, which reads the distance between the focus point and the position of the node and limits it to the range
- [x] Getters and `set` methods for the state and the settings of each behavior, whose constructor accepts only the action states, whose settings have defaults, and whose `set` methods return the behavior, except a setting of a math value type, which is a live instance behind a getter, as `transform.position` is

## Example

- [x] Public exports in `src/index.ts`
- [x] `examples/05-controllers` with one camera node and one controller, whose `LookControllerBehavior` stays while a key replaces `ArmControllerBehavior` with `FlyControllerBehavior` and back together with the mapping contexts, which places the focus point of the arm in front of the camera at the last distance of the orbit before each switch to the orbit, and which prevents the default actions of the wheel; and its link in the index page

## Out of scope

Panning, a running speed, a gamepad, the lock of the pointer, walking, a camera that follows a moving target, and the release of action states in `input`.
