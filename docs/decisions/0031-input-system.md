# 0031. Input system

- Status: Proposed
- Date: 2026-11-18

## Context

Milestone 4 requires keyboard and pointer input ([architecture.md](../architecture.md#milestones)), and the open questions of the architecture ask which module and layer hold input. Input serves every later milestone and every application of the library, so the architecture of the input system is decided as a whole, whereas milestone 4 implements only the parts that its example requires. This ADR decides the system, its frame update, actions, mapping contexts, sources, triggers, and modifiers, and [0032](0032-input-devices.md) decides the devices that supply its input.

The answers build on these decisions:

- [0010](0010-module-boundaries-and-layers.md), layers: a module imports only from lower layers, and every module except `gpu` and `renderer` is testable in Node.
- [0026](0026-scene-components-and-meshes.md), components: a component is found by its class rather than by a string, which preserves the type of the result and prevents collisions between names.
- [0027](0027-renderer.md), renderer: the library owns no frame loop, the consumer calls `scene.update()` and `render` on every frame, and the method `destroy` releases what the renderer holds.
- [code-style.md](../code-style.md#module-scope), code style: module-level state is forbidden, and the vague noun `Manager` is not used in names.

Two engines serve as sources of knowledge. The Unity Input System collects events in a queue that an explicit update applies and binds actions to controls through bindings that the action holds, including composite bindings that build one value from several controls. Unreal Engine Enhanced Input separates an action, which declares an intent and the type of its value, from the mapping contexts that bind keys to actions, evaluates the contexts in the order of their priority, and keeps the runtime state of the actions of each player outside the actions.

## Decision

### Module and layer

- The input system forms the module `input` in layer 1.
- The module imports only `math`, which provides the two-dimensional vector that pointer motion and two-axis values of actions require.
- The modules `scene` and `input` do not import each other.
- Every class, enum object, and public type of the module begins with `Input`, so its names form one family in the flat public API, as the phases of the renderer begin with `Renderer` ([0029](0029-render-world-and-gpu-resources.md)).

### Entry point

- The class `InputSystem` is the entry point of the module. The consumer creates an instance, and the library holds no input state at module level.
- `InputSystem` provides `addDevice(device)`, `removeDevice(device)`, `addMappingContext(priority, context)`, `removeMappingContext(context)`, `getActionState(action)`, `update(time)`, and `destroy()`.
- The priority precedes the context in `addMappingContext`, as the slot or the index precedes the resource in `setVertexBuffer(slot, buffer)` and `setBindGroup(index, bindGroup)` of WebGPU.
- The methods that add and remove return the system, as `addChild` and `addComponent` return the node.
- The method `destroy` removes every device, so the system leaves no listener on the page.
- The system offers no lookup of actions or contexts by name. The consumer holds references to its actions and contexts, and the type of the value of an action is therefore preserved, as in the lookup of components by class (0026).

### Frame update

- The records that devices write ([0032](0032-input-devices.md)) enter one queue of the system, which preserves their order across devices, and `update` applies the queued records to the controls of the devices and then evaluates the actions, after the Unity Input System.
- The consumer calls `update` once per frame, before any code that reads actions, because the library owns no frame loop (0027).
- Every reader of an action within a frame observes the same state, and a press and a release that both occur between two frames are not lost.
- A control that is both pressed and released after a call of `update` is held during the next call and released during the call after it, so the triggers observe a press that lasts one frame and the phase of the action reports it.
- `update(time)` accepts the current time in seconds, which the consumer derives from the timestamp of `requestAnimationFrame`. A record carries the time of its event on the same clock, so the triggers measure durations, such as that of a hold, by these times, and the system derives the duration of a frame from the times of two consecutive calls.
- The time is passed to `update` rather than read from `performance.now()`, so a test in Node controls it and its results do not depend on the speed of the machine.
- The library holds no clock. The consumer measures the duration of a frame for the code that requires it, such as the motion of a camera, as the example `03-renderer` already measures its time.

### Actions

- An action declares an intent and the type of its value, and it refers to no device and no key, after Unreal Engine Enhanced Input.
- An action is an object that holds configuration only, and mappings refer to it by reference.
- The value of an action has one of four types: a boolean, a number, a `Vector2`, or a `Vector3`. The type states the shape of the value and not its range, because the range depends on the source: a gamepad trigger yields values from 0 to 1, a stick axis yields values from -1 to 1, and pointer motion is unbounded. A modifier guarantees a range where a consumer requires one.
- Whether an action is triggered depends on its triggers and not on the type of its value, so an action of any type can serve as a button.
- The runtime state of every action and every mapping belongs to the system, after Unreal Engine Enhanced Input. For each action, the system provides a state object that every call of `update` changes, and a consumer obtains that object once and reads it during each frame.
- An action and a context therefore serve several systems at once, such as the systems of two canvases or of two players with their own gamepads.
- `getActionState(action)` returns the same state object on every call and creates it on the first call. It never returns null, because every action has a state in every system, so a consumer may obtain the state before any context that maps the action is added.
- The primary way of reading an action is its state in the current frame, after the Unity Input System, because a consumer, such as the code that moves a camera, reads actions during its own update. Notifications of the phases of an action, such as started, triggered, completed, and canceled, are secondary.
- While an action is not triggered, its value is the initial value of its type: false, zero, or a zero vector. A consumer therefore reads the value without a check of the phase, and an action that requires a held button, such as the rotation of an orbit camera, yields no motion while the button is released.
- A boolean or a number is read through the getter `value`, whereas a `Vector2` or a `Vector3` is copied into a given vector by `copyValueTo`, because the state of the system is never returned by reference, as 0014 decides for derived matrices. The state therefore has one class for each type of value, and `getActionState` returns the class that matches the type of the action through a single generic signature, as `getComponent` does.
- The state reports its phase through the getter `phase`, whose values are `IDLE`, `ONGOING`, and `TRIGGERED` of the enum object `InputActionPhase`, because these phases exclude one another.
- The state reports the transitions of the current frame through the boolean getters `started`, `completed`, and `canceled`. `started` is true in the frame in which the phase leaves `IDLE`, `completed` in the frame in which it passes from `TRIGGERED` to `IDLE`, and `canceled` in the frame in which it passes from `ONGOING` to `IDLE`.
- A transition coincides with a phase in one frame: the frame in which a key with a down trigger is pressed both starts and triggers the action. The Unity Input System provides methods such as `WasPressedThisFrame` beside its phase for the same reason.

### Mapping contexts

- A mapping context is an instance of the class `InputMappingContext`, and a mapping is an instance of the class `InputMapping`.
- The constructor of a mapping accepts one action and one source. A mapping also holds triggers and modifiers. One action may appear in several mappings, and one source may feed several actions.
- A mapping is an object, so that its source can be reassigned when a user changes a key and so that the mapping can be removed.
- `InputMappingContext` provides `addMapping(mapping)`, `removeMapping(mapping)`, and the iterator `mappings()`, as a node provides `addChild`, `removeChild`, and `children()`.
- A mapping belongs to at most one context, and `addMapping` throws an error for a mapping that a context already holds, as `addComponent` does. The system keeps the runtime state of a mapping by the mapping itself, so a mapping in two active contexts would be evaluated twice.
- `addMappingContext` throws an error for a context that the system already holds, and `removeMappingContext` throws an error for a context that the system does not hold. The priority of a context changes through its removal and a new addition.
- A change to a context that a system holds takes effect at the next call of `update`.
- A context holds configuration only and no runtime state.
- A system evaluates its contexts from the highest priority to the lowest.
- Every mapping consumes the controls of its source. In the frame in which its triggers leave the idle phase, the mapping claims those controls until they are released, and the mappings of contexts of a lower priority do not receive a claimed control.
- The purpose of consumption follows Unreal Engine Enhanced Input, whereas its timing does not. There, an action that consumes input withholds its keys from lower contexts for as long as its context is active, whether or not the action triggers, and chords rely on a separate mechanism of chord blockers. A claim that starts only when a mapping leaves the idle phase lets a chord of Ctrl and S save a file while S alone still reaches a camera in a lower context.
- A claim lasts until the release of the control because a trigger such as a press holds its action only for one frame. Without the claim, a key that remains held after that frame would reach the lower context.
- Contexts of equal priority do not consume controls from one another, so the result does not depend on the order in which the contexts are added.
- A change of mode, such as a switch from walking to driving, replaces contexts, while the actions and their consumers remain unchanged.
- When a context is removed, the next call of `update` ends every action that no remaining context feeds: a triggered action completes, an ongoing action is canceled, and the value returns to its initial value.
- When a context is added, a control that is held at that moment does not feed the mappings of that context until it is released, after the option `bIgnoreAllPressedKeysUntilRelease` of Unreal Engine Enhanced Input. Without this rule, a switch between two contexts while a key is held would trigger the mapping of the new context at once.

### Sources

#### Classes

- The source of a mapping is an instance of a class that extends the abstract class `InputSource`, a contract inside the module that [0018](0018-encapsulation-and-inheritance.md) permits. The constructor of `InputMapping` accepts a single type, so one control and a composite of controls share this base class.
- `InputControlSource` reads one control. `InputAxis1DSource`, `InputAxis2DSource`, and `InputAxis3DSource` build one value from several controls with named roles, after the composite bindings of the Unity Input System.

#### References to controls

- A source refers to a control through a plain object with two properties: `deviceType`, a value of the enum object `InputDeviceType`, and `control`, the name of a control of that kind of device, which the enum object of that kind of device lists ([0032](0032-input-devices.md)).
- A reference names a kind of device and never an instance. A context can therefore be built before any device is added, and it accepts input from any connected device of that kind.
- The property `control` accepts both a value of the enum object and its string, as [0025](0025-frozen-enum-objects.md) permits, so a consumer may write the name of a key as `'KeyW'`. The enumeration provides completion and a check by the compiler, and it enables a check at runtime of references that are loaded from data.

#### Composites

- `InputAxis1DSource` has the roles `negative` and `positive` and yields a number. `InputAxis2DSource` has the roles `left`, `right`, `down`, and `up` and yields a `Vector2`. `InputAxis3DSource` adds the roles `backward` and `forward` and yields a `Vector3`.
- The roles follow the axes of [0005](0005-math-conventions.md): `right` yields a positive X, `up` a positive Y, and `forward` a negative Z, because the camera looks down -Z. A consumer therefore applies the value of `InputAxis3DSource` in the local space of a node without a conversion, and the value of `InputAxis2DSource` agrees with the two-dimensional controls of the devices.
- The constructor of a composite accepts its roles as the properties of one object, which names each role.
- Each role holds an array of references to controls, and the value of a role is the largest value among its controls. One mapping therefore serves both W, A, S, D and the arrow keys.
- Opposite roles cancel each other: the value along an axis is the value of the positive role minus the value of the negative role.
- Two roles of different axes that act together yield a diagonal vector longer than 1. A modifier that limits the length to 1 belongs to the action, so it corrects a diagonal of keys and leaves a stick that is tilted halfway unchanged.
- No composite combines a key with a modifier key, because chords are expressed by triggers.

#### Types of values

- An action of the type boolean accepts every source, and its value is true while the value of the source is not zero.
- An action of the type number accepts a source that yields a number: a key yields 0 or 1, a gamepad trigger yields values from 0 to 1, and an axis yields values of either sign.
- An action of the type `Vector2` or `Vector3` accepts only a source of the same shape.
- A value is never converted between dimensions. A consumer chooses a child control, such as the X axis of a stick, or a composite with roles, instead of placing a number into one component of a vector.
- The generic types of `InputMapping` turn a mismatch into an error of the compiler, and the constructor of `InputMapping` throws a `TypeError` for a consumer of plain JavaScript.

### Triggers and modifiers

- A trigger decides when an action is triggered. Each trigger is explicit, implicit, or a blocker, after Unreal Engine Enhanced Input. An action is triggered when all of its implicit triggers succeed, none of its blockers succeeds, and, if it has explicit triggers, at least one of them succeeds.
- A modifier transforms a value, as a processor does in the Unity Input System.
- Modifiers and triggers are attached either to a mapping, where they affect one source, or to an action, where they affect every mapping of that action.
- A mapping and an action each provide `addTrigger`, `removeTrigger`, `addModifier`, and `removeModifier`, which return the object, and the iterators `triggers()` and `modifiers()`, so the parts of an object are changed through methods that add and remove them, as elsewhere in the library.

#### Triggers

- A trigger is an instance of a class that extends the abstract class `InputTrigger`. The set follows Unreal Engine Enhanced Input:
  - `InputDownTrigger` triggers in every frame in which its value is actuated.
  - `InputPressedTrigger` triggers once, in the frame in which its value becomes actuated.
  - `InputReleasedTrigger` is ongoing while its value is actuated and triggers once, in the frame in which the value stops being actuated.
  - `InputHoldTrigger` is ongoing while its value is actuated and triggers once the value has been actuated for its threshold of time, whereas a release before the threshold cancels it.
  - `InputHoldAndReleaseTrigger` triggers in the frame of the release, provided that the value has been actuated for its threshold of time, and a shorter actuation cancels it.
  - `InputTapTrigger` triggers in the frame of the release, provided that the release comes before its threshold of time, and a longer actuation cancels it.
  - `InputPulseTrigger` triggers at a fixed interval while its value is actuated.
  - `InputChordTrigger` is implicit and succeeds while another action is triggered.
  - `InputChordBlockerTrigger` is a blocker and succeeds while another action is triggered.
- `InputTapTrigger` and `InputHoldTrigger` together let one key serve two actions, one for a short and one for a long actuation, which `InputPressedTrigger` cannot do, because it triggers before the duration of the actuation is known.
- A mapping without triggers is triggered while its value is not zero, and an action without triggers takes the highest phase among its mappings, so an action whose mappings carry no triggers is triggered while its value is not zero, as in bevy_enhanced_input. A threshold of zero keeps small values, such as a stick that is tilted slightly or slow pointer motion, because the value of an action that is not triggered is zero. The noise of a stick is removed by a dead zone and not by a threshold of a trigger.

#### Modifiers

- A modifier is an instance of a class that extends the abstract class `InputModifier`. Each class transforms one type of value, because the code style permits a method a single signature, so a scale by a number and a scale by a `Vector2` are separate classes. A mismatch between a modifier and a mapping or an action is an error of the compiler.
- The name of a class consists of the prefix `Input`, the type of the value, the operation, and the suffix `Modifier`. The type is named `Number`, `Vector2`, or `Vector3`, after the types of the values of actions, and not `Axis1D`, `Axis2D`, or `Axis3D`, because a modifier transforms the value of every source of that type, such as an `InputControlSource` of a stick, whereas the names of composites describe how a source assembles an axis from roles.
- The set consists of `InputNumberScaleModifier`, `InputVector2ScaleModifier`, and `InputVector3ScaleModifier`, which multiply each component by its own factor, `InputNumberClampModifier`, which limits a number to a range, `InputVector2ClampLengthModifier` and `InputVector3ClampLengthModifier`, which shorten a vector that exceeds a given length and leave a shorter vector unchanged, and `InputNumberDeadZoneModifier` and `InputVector2DeadZoneModifier`, which remove the noise of an axis and of a stick.
- An inversion, such as the inversion of the Y axis of a view, is a scale by a negative factor.
- A modifier that scales a rate, such as the deflection of a stick, by the duration of a frame lets that rate feed one action together with an increment, such as the motion of the pointer. The system supplies that duration from the times of its calls of `update`.

#### Order of evaluation

- In every call of `update`, the system evaluates each action in four steps:
  1. For each mapping, the value of its source passes the modifiers of the mapping in the order of their addition, and the triggers of the mapping then give the mapping a phase.
  2. Among the mappings in the phase `TRIGGERED`, the value of the greatest length prevails: the greatest absolute value for a number, and true for a boolean when any mapping yields true. This is the rule by which a role of a composite takes the largest value of its controls.
  3. The modifiers of the action apply to the prevailing value, so `InputVector2ClampLengthModifier` on an action limits the result of all of its mappings.
  4. The triggers of the action evaluate the modified value and give the action its phase. An action without triggers takes the highest phase among its mappings, in the order `TRIGGERED`, `ONGOING`, `IDLE`, so a hold trigger on a mapping reports its progress through the phase of the action.
- The triggers of a mapping decide whether the mapping contributes its value, such as `InputChordTrigger` on pointer motion that admits the motion only while a button is held, whereas the triggers of the action decide when the whole action triggers.

### Rejected alternatives

- The name `InputManager`: the code style forbids the noun `Manager`, and the Unity Input System itself uses that name only for an internal class behind its public `InputSystem`.
- The name `Input`: it reads as a part of the DOM, which defines the element `input`, `HTMLInputElement`, and `InputEvent`.
- A static entry point, as in the Unity Input System: module-level state is forbidden, and a single system for the page would serve every canvas with the same devices and contexts.
- A clock of the library, as the resource `Time` of Bevy: the library owns no frame loop, and the consumer already holds the timestamp of each frame.
- A queue for each device: the order of events across devices, on which a chord of a mouse button and a key depends, would be lost.
- Bindings held by the action and grouped into maps that are enabled and disabled, as in the Unity Input System: a change of mode or of device would change the actions themselves, and two enabled maps that use one key would both receive it, since maps have no priority.
- A lookup of actions by name: it loses the type of the value and admits collisions between names. A lookup by name returns with the serialization of contexts.
- The runtime state held by the action, as in the Unity Input System: two systems that evaluate one action would overwrite its state without any error, and the Unity Input System copies the actions of each player after the first for this reason. A check that an action belongs to a single system would not hold, because a context can change after it is added to a system.
- A state that is created when a context that maps the action is added: a consumer that obtains the state earlier would receive null, so the order of construction would matter.
- A value that remains readable while the action is not triggered: every consumer would check the phase, and an omitted check would turn an orbit camera while its button is released.
- One enum object for both the phases and the transitions: in the frame in which an action starts and triggers at once, the enum would report only one of the two, and a transition would replace `IDLE` for one frame.
- Separate flags of a press and of a release in one frame, as in Bevy: every trigger would handle such a frame as a special case.
- Separate value types for a number that is either 0 or 1 and for numbers within a range, such as from 0 to 1: the first carries the same information as a boolean, and TypeScript cannot distinguish two numbers by their range.
- Consumption decided by a flag of the action and held for as long as the context is active, as in Unreal Engine Enhanced Input: the flag of an action that several contexts share cannot depend on the context, a key is withheld from lower contexts even while its action does not trigger, and chords require a separate mechanism.
- Consumption decided by the context as a whole: a context of a user interface would withhold the pointer motion together with the keys that it requires.
- Precedence of the later context among contexts of equal priority, as in CSS: a context that is added again during a change of mode would change the precedence without notice.
- Triggers and modifiers passed to the constructor of a mapping in an object of options: the parts of an object in the library are changed through methods that add and remove them.
- One class of source for each kind of device, such as `KeyboardSource`: such a class holds only data, and every new kind of device would require a new class.
- The suffix `Binding` for the classes of sources: the Unity Input System and bevy_enhanced_input use the word binding for the link between an action and its input, which is `InputMapping` here, and WebGPU uses it for a slot of a bind group.
- A threshold of 0.5 for an action without triggers, as the trigger Down of Unreal Engine Enhanced Input has by default: since the value of an action that is not triggered is zero, a stick that is tilted less than halfway and slow pointer motion would yield nothing.
- Modifiers that accept every type of value, as in Unreal Engine Enhanced Input: the method that applies a modifier would select its behavior by the type of its argument, which the code style forbids, and a modifier of the wrong type would reach an action without an error of the compiler.
- A modifier that negates a value beside the modifiers that scale it: an inversion is a scale by a negative factor, and every type of value would require a second class.
- A modifier that normalizes a vector instead of one that limits its length: a normalized stick that is tilted halfway or that drifts slightly yields a full deflection, whereas a limit of the length corrects the diagonal of keys and leaves a stick unchanged.
- A mode of normalization on the composite, as in the Unity Input System: it corrects only the keys, whereas a limit of the length on the action covers every source.
- A sum of the values of several mappings of one action: a keyboard and a stick in use at once would double the speed.
- A two-dimensional value composed from separate mappings with swizzle and negate modifiers, as in Unreal Engine Enhanced Input: the role of each key is encoded indirectly, and the result of two opposite keys depends on the rule that accumulates the values of the mappings.

## Consequences

- The open question of [architecture.md](../architecture.md#open-questions) on input is resolved: the module and the layer are decided here, the devices in [0032](0032-input-devices.md), and the frame time is measured by the consumer.
- This ADR and 0032 refer to each other, so both are accepted together.
- The module `math` gains a two-dimensional vector.
- An event that arrives after a call of `update` reaches the readers of actions only at the next call, so input is observed up to one frame later than a listener of the DOM observes it.
- A consumer that omits the call of `update` receives no input, without any error.
- A context whose sources refer to a kind of device that the system does not hold produces no value, without any error.
- The state of an action that no context of the system maps keeps its initial value, without any error.
- The value of a hold trigger that has not reached its threshold is not readable, so a consumer cannot display the progress of the hold.
- Notifications of the phases of an action are deferred, and they can be added without a breaking change.
- The release of a control that is pressed and released between two frames is reported one frame late, and two presses of a control between two frames count as one press.
- A context that is added while a key is held does not respond to that key until it is released, and no option changes this. An option of `addMappingContext` that admits held controls can be added later without a breaking change.
- Every mapping consumes its controls, and no option disables this. An option of a mapping that passes its controls to lower contexts can be added later without a breaking change.
- Two contexts of equal priority that map one control both receive it, without any error.
- A change of the priority of a context consists of a removal and an addition, so it ends the actions of the context and ignores the controls that are held at that moment.
- A combo of actions, a smoothing of values, a response curve, and a normalization of vectors are deferred, and each can be added later as a new class of trigger or modifier without a breaking change.
- One operation of modification exists as up to three classes, one for each type of value.
- A role of a composite that lists a single control still requires an array.
- A single key cannot feed an action of two or three dimensions without a composite.
- Sources of different scales that feed one action, such as pointer motion in pixels and a stick axis, require modifiers that bring their values to one scale.
- The terms of the library differ from both sources: a mapping together with its source corresponds to a binding of the Unity Input System and to a key mapping of Unreal Engine Enhanced Input.
