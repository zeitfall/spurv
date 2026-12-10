# 0034. Controllers

- Status: Accepted
- Date: 2026-12-06

## Context

Milestone 5 ([architecture.md](../architecture.md#milestones)) requires orbit and fly controllers of a camera on top of `input`, and the open questions of the architecture ask which module and layer hold them. This ADR decides the model of controllers, its relation to input, the behaviors of milestone 5, and the module.

The answers build on these decisions:

- [0010](0010-module-boundaries-and-layers.md), layers: a module imports only from lower layers, and `scene` and `input` share layer 1.
- [0026](0026-scene-components-and-meshes.md), components: a node holds at most one component of each class, and the variants of a component are held inside it, as a `Camera` holds a `Projection`.
- [0033](0033-scene-component-lifecycle.md), lifecycle: a component receives `attachedCallback(node)`, `detachedCallback(node)`, and `update(node, deltaTime)`, and `scene.update(time)` updates the components before the world matrices.
- [0031](0031-input-system.md), input: the state of an action belongs to the system, `getActionState` returns the same state object on every call, an action is an intent that serves several systems, the priority of a context is a number and a larger priority comes first, and a modifier that scales a value by the duration of a frame is deferred.
- [0035](0035-scene-update-pass.md), transforms: a rotation is stored as a quaternion, and Euler angles serve only as conversion helpers.
- [0005](0005-math-conventions.md), math: space is right-handed with Y up, and a camera looks down -Z.
- [code-style.md](../code-style.md#absence-of-a-value), code style: `?` appears only on the properties of options objects.

Several sources compose a camera from parts. Unity Cinemachine composes a camera of behaviors that apply in the order of pipeline stages, such as `CinemachinePanTilt`, which rotates the camera, and `CinemachineOrbitalFollow`, which positions it. These behaviors read no input, and `CinemachineInputAxisController` drives them from actions of the application. dolly builds a rig of a chain of drivers, in which each driver transforms the result of the previous one, and its orbit consists of `YawPitch`, `Smooth`, and `Arm`, which offsets the camera in the frame of the rotation before it. Unreal Engine Gameplay Cameras build a rig of camera nodes, whose order a sequence node sets and whose input slots read actions of Enhanced Input. Bevy offers the monolithic controller `FreeCamera`, and the crate bevy_panorbit_camera offers the monolithic controller `PanOrbitCamera`, each a component with its own settings.

## Decision

### Module and layer

- The module `controllers` holds the controllers in layer 2. It imports `math`, `scene`, and `input`, and it does not import `cameras`, because a controller moves any node and not only the node of a camera.

### Controller

- `Controller` extends `SceneComponent` directly and holds an ordered list of behaviors. A node therefore holds one controller, whose behaviors compose the motion of the node, as the variants of a component are held inside it (0026).
- `Controller` provides `addBehavior(order, behavior)`, `removeBehavior(behavior)`, and the iterator `behaviors()`, which yields the behaviors in ascending order. The methods that add and remove return the controller.
- The order is an integer, which may be negative, and a behavior of a smaller order runs earlier. The order precedes the behavior, as the priority precedes the context in `addMappingContext`.
- The priority of `addMappingContext` is an integer under the same rule, and `addMappingContext` throws a `RangeError` for a priority that is not an integer. 0031 states only that a priority is a number, so the rule narrows that statement and changes no other rule of 0031.
- `addBehavior` throws a `RangeError` for an order that is not an integer, for an order that the controller already holds, for a behavior that it already holds, and for a behavior that another controller holds.
- `addBehavior` throws a `TypeError` for an object that is not an instance of `ControllerBehavior`, and `removeBehavior` throws a `RangeError` for a behavior that the controller does not hold.
- A behavior belongs to at most one controller. The module records the controller of each behavior in a side table and exposes it through no getter.
- `update` of the controller calls `update` of each behavior in ascending order, and `attachedCallback` of the controller calls `attachedCallback` of each behavior in the same order. `detachedCallback` of the controller calls `detachedCallback` of each behavior in descending order, so the behaviors are detached in the reverse order of their attachment.
- `addBehavior` on a controller that is attached to a node calls `attachedCallback` of the behavior after it has added the behavior, and `removeBehavior` on such a controller calls `detachedCallback` before it removes the behavior. A behavior therefore receives `attachedCallback` when it starts to control a node, whichever of the two attachments comes last.
- The behaviors change `node.transform` directly, one after another. Each reads the changes that the behaviors before it have made in the same update, and of two behaviors that write one value, the later prevails.

### Behaviors

- A behavior is an instance of a class that directly extends the abstract class `ControllerBehavior`, as 0033 permits. The class declares the abstract method `update(node, deltaTime)` and the methods `attachedCallback(node)` and `detachedCallback(node)` with empty bodies, with the semantics of the hooks of a component (0033).
- The behaviors of the library extend the same class, so a behavior of a consumer has every capability of a behavior of the library.
- A behavior holds its own runtime state, such as angles and velocities, which is why it belongs to one controller.
- A behavior reads input through action states that its constructor accepts as positional parameters. It never creates an action and never receives the input system.
- The documentation of each such parameter states the units of the value and whether the value is an increment, which a behavior applies as it is, or a rate, which a behavior multiplies by `deltaTime`. A source of the other kind is converted by a modifier of its mapping.
- A behavior that smooths its motion does so in its own state, with exponential damping that does not depend on the frame rate. The rate of the damping is given per second, and the module `math` provides the function of the damping.
- The state of a behavior that a consumer changes, such as the angles of a rotation or the distance from a focus point, is exposed through getters and assigned through `set` methods, so a script, an element of a user interface, or a test changes it without input.
- The name of a class of behavior consists of its role and the suffix `ControllerBehavior`.

### Behaviors of milestone 5

- `LookControllerBehavior` rotates its node in place. Its constructor accepts the state of a `Vector2` action, whose value is an increment of the yaw in X and of the pitch in Y, in radians. Both angles follow the right-hand rule of the right-handed space of 0005, so a positive yaw turns the node to the left, counterclockwise when seen from above, and a positive pitch turns it upward.
- The motion of the pointer to the right yields a positive X ([0032](0032-input-devices.md)), so a mapping of the pointer scales X by a negative factor, which is how 0031 expresses an inversion.
- `LookControllerBehavior` keeps a yaw and a pitch, limits the pitch to a range, and builds the rotation of the node from both angles in every update, so the limit holds and no roll accumulates. The yaw turns about the Y axis of the space of the parent, and the pitch turns about the X axis of the node. `attachedCallback` reads both angles from the rotation of the node.
- `FlyControllerBehavior` moves its node. Its constructor accepts the state of a `Vector3` action, whose value is a rate along the axes of the node, as the roles of `InputAxis3DSource` yield it: a positive X moves to the right, a positive Y upward, and a negative Z forward. The behavior multiplies the value by its speed in meters per second and by `deltaTime`.
- `FlyControllerBehavior` applies the X and Z components along the whole rotation of the node, so the node flies where it looks, and it applies the Y component along the Y axis of the space of the parent, so the node rises and descends vertically whatever its pitch.
- `ArmControllerBehavior` keeps its node at a distance from a focus point, behind the node along the Z axis of the node, and does not rotate the node. Its constructor accepts the state of a number action, whose value is an increment of the zoom, and a positive value brings the node closer to the focus point. Each unit of the value scales the distance by a constant factor, so a step of the zoom appears equal near the focus point and far from it, and the distance stays within a range.
- An orbit consists of `LookControllerBehavior` followed by `ArmControllerBehavior`, and a fly camera consists of `LookControllerBehavior` followed by `FlyControllerBehavior`. The arm reads the rotation that the look behavior has already damped, so a damped orbit moves along an arc around the focus point.
- The settings and the initial state of each behavior, such as the range of the pitch, the speed, the factor of the zoom, the initial distance, and the rates of the damping, are decided in the plan of the module.
- Panning, a running speed, input from a gamepad, the lock of the pointer, and walking are deferred.

### Rejected alternatives

- Each behavior as a component of its own: a node holds one component of each class, so two behaviors of one class could not share a node, and the order of the behaviors would follow the order of the calls of `addComponent`.
- A controller that the consumer updates itself, as the rig of dolly: the consumer would call every controller on every frame, and the lifetime of a controller would not follow its node.
- A pose that the controller passes through the chain of behaviors and writes into the transform at the end, as dolly and Cinemachine do: its only gain is a separate behavior that smooths the result of all others, and such a behavior moves an orbit along a chord through the sphere around the focus point instead of along an arc.
- Damping as a fixed fraction per update: the motion would depend on the frame rate.
- A priority under which a larger number runs first, after `addMappingContext`: the number states a position in a sequence, and a higher priority would read as the opposite of its effect on a value that two behaviors write.
- An order or a priority of any number, which places a behavior or a context between two others without a change of their numbers: gaps between integers serve the same purpose, and `NaN`, which no comparison orders, would pass the check of an order that the controller already holds.
- An order of addition, either without numbers or among equal orders: a behavior that is removed and added again would change its position without notice, as 0031 observes for contexts that are added again.
- An interface `ControllerBehavior`: the code style forbids `?` outside options objects, so every behavior would implement both callbacks. The empty callbacks are the implementation that the base shares, which the abstract bases that 0031 rejects for modifiers and triggers lack.
- A getter of the controller or of the node on a behavior: the getter returns null for a behavior outside a controller, so every hook would begin with a comparison with null that never fails.
- Behaviors that create their own actions and expose them through getters: the input system keeps every action whose state has been requested and cannot release it, so every created behavior would add its actions to every update for the lifetime of the system. Two behaviors could not share an action, and a behavior would require the input system to read its own actions.
- A getter on a behavior that states whether it works with increments or with rates: the kind belongs to each input of a behavior rather than to the behavior, and nothing would read the getter, since an action state does not know the kind of its source.
- A value of `LookControllerBehavior` in the directions of the screen, in which a positive X turns the node to the right: the getter of the yaw and the value that changes it would have opposite signs.
- A monolithic orbit behavior, as `PanOrbitCamera` of bevy_panorbit_camera: it would repeat the rotation of `LookControllerBehavior`.
- The name `OrbitControllerBehavior` for the arm: the behavior rotates nothing, and a consumer who adds it alone would expect an orbit.
- One movement behavior with a setting that selects flying or walking: walking grows into gravity, ground, and collisions, which a flying camera does not require, so walking becomes a behavior of its own.
- The module name `controls`: a control of `input` is a key, a button, or an axis of a device.
- The suffix `Behavior` alone: the names of a family repeat the full name of its base, as `SceneComponent` repeats `Scene`.
- The terms driver, modifier, and node for a behavior: `input` already names the hidden parts of its devices, sources, and triggers drivers, `input` defines modifiers, and a node is a `SceneNode`.

## Consequences

- The open question of [architecture.md](../architecture.md#open-questions) on camera controllers is resolved, and the architecture lists `controllers` as a planned module of layer 2 until its first code exists.
- [references.md](../references.md) gains the domain of camera controllers.
- The module `math` gains the conversion of a quaternion into a yaw and a pitch, the rotation of a vector by a quaternion, and a function of exponential damping, which the behaviors of milestone 5 require.
- A behavior that writes a part of the transform, as `LookControllerBehavior` writes the rotation and `ArmControllerBehavior` the position, overwrites a change that a consumer makes to that part, without any error.
- `addMappingContext` rejects a fractional priority, which 0031 accepts, so a consumer that relies on such a priority breaks.
- The input system cannot release the state of an action, which limits every consumer that creates actions at runtime. The limitation belongs to `input` and is resolved separately.
- A stick that feeds `LookControllerBehavior` yields a rate, so it requires the deferred modifier that scales a value by the duration of a frame, and with it the time as a parameter of `InputSystem.update`.
- `InputMouseDevice` does not prevent default actions ([0032](0032-input-devices.md)), so the wheel over the canvas scrolls the page and a pinch on a trackpad zooms the page, unless the consumer prevents these actions.
- A callback whose name a consumer misspells, such as `attachCallback`, overrides nothing and is never called, without any error.
