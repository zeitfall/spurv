# 0031. Input system

- Status: Accepted
- Date: 2026-11-18

## Context

Milestone 4 requires keyboard and pointer input ([architecture.md](../architecture.md#milestones)), and the open questions of the architecture ask which module and layer hold input. Input serves every later milestone and every application of the library, so this ADR decides the architecture of the input system as a whole, including the parts that are implemented later. It decides the system, its frame update, actions, mapping contexts, sources, triggers, and modifiers, and [0032](0032-input-devices.md) decides the devices that supply its input.

The answers build on these decisions:

- [0039](0039-module-boundaries-and-layers.md), layers: a module imports only from lower layers, and every module except `gpu` and `renderer` is testable in Node.
- [0026](0026-scene-components-and-meshes.md), components: a component is found by its class rather than by a string, which preserves the type of the result and prevents collisions between names.
- [0038](0038-renderer-and-render-views.md), renderer: the library owns no frame loop, the consumer calls `scene.update()` and `render` on every frame, and the method `destroy` releases what the renderer holds.
- [code-style.md](../code-style.md#module-scope), code style: module-level state is forbidden, and the vague noun `Manager` is not used in names.

Two engines serve as sources of knowledge. The Unity Input System collects events in a queue that an explicit update applies and binds actions to controls through bindings that the action holds, including composite bindings that build one value from several controls. Unreal Engine Enhanced Input separates an action, which declares an intent and the type of its value, from the mapping contexts that bind keys to actions, evaluates the contexts in the order of their priority, and keeps the runtime state of the actions of each player outside the actions.

## Decision

### Terms

- An update is one call of `update`.
- A control is held while its value is not zero, and it is released when its value returns to zero.
- The magnitude of a value is the absolute value of a number and the length of a vector. A value is actuated while its magnitude is not zero.
- A trigger, a mapping, and an action each have one of the phases `IDLE`, `ONGOING`, and `TRIGGERED` in every update, and they are called idle, ongoing, and triggered accordingly.
- A mapping claims controls, and a claimed control is withheld from the contexts of a lower priority. Consumption is the name of this mechanism.
- A control that is held when a context is added is excluded from that context.

### Module and layer

- The input system forms the module `input` in layer 1.
- The module imports only `math`, which provides the two-dimensional vector that pointer motion and two-axis values of actions require.
- The modules `scene` and `input` do not import each other.
- Every class, enum object, and public type of the module begins with `Input`, so its names form one family in the flat public API, as the phases of the renderer begin with `Renderer` ([0043](0043-standard-material.md)).

### Entry point

- The class `InputSystem` is the entry point of the module. The consumer creates an instance, and the library holds no input state at module level.
- `InputSystem` provides `addDevice(device)`, `removeDevice(device)`, `enqueueDeviceRecord(record)`, `addMappingContext(priority, context)`, `removeMappingContext(context)`, `getActionState(action)`, `update()`, and `destroy()`.
- The priority precedes the context in `addMappingContext`, as the slot or the index precedes the resource in `setVertexBuffer(slot, buffer)` and `setBindGroup(index, bindGroup)` of WebGPU.
- The methods that add and remove return the system, as `addChild` and `addComponent` return the node.
- The method `destroy` removes every device, so the system leaves no listener on the page.
- The system offers no lookup of actions or contexts by name. The consumer holds references to its actions and contexts, so the type of the value of an action is preserved, as in the lookup of components by class (0026).

### Frame update

- The records that devices write ([0032](0032-input-devices.md)) enter one queue of the system, which preserves their order across devices. The listeners of devices, tests, and virtual devices enter records into the queue through `enqueueDeviceRecord`, after `InputSystem.QueueEvent` of the Unity Input System. `update` applies the queued records to the controls of the devices and then evaluates the actions, after the Unity Input System.
- The consumer calls `update` once per frame, before any code that reads actions, because the library owns no frame loop (0038).
- Every reader of an action observes the same state until the next update, and a press and a release that both occur between two updates are not lost.
- A control that is both pressed and released between two updates is held during the next update and released during the update after it, so the triggers observe a press that lasts one update and the phase of the action reports it.
- `update` takes no arguments while no trigger and no modifier measures a duration. The first trigger or modifier that does, such as a hold trigger or a scale by the duration of a frame, adds the current time in seconds as a parameter of `update`.
- The consumer derives that time from the timestamp of `requestAnimationFrame`, a record carries the time of its event on the same clock, and the system derives the duration of a frame from the times of two consecutive updates.
- The time is a parameter of `update`, so a test in Node controls it and its results do not depend on the speed of the machine.
- The library holds no clock. The consumer measures the duration of a frame for the code that requires it, such as the motion of a camera, as the example `03-renderer` already measures its time.

### Actions

- An action declares an intent and the type of its value, and it refers to no device and no key, after Unreal Engine Enhanced Input.
- An action is an object that holds configuration only, and mappings refer to it by reference.
- The value of an action has one of four types: a boolean, a number, a `Vector2`, or a `Vector3`.
- The type states the shape of the value. The range of the value depends on the source: a gamepad trigger yields values from 0 to 1, a stick axis yields values from -1 to 1, and pointer motion is unbounded. A modifier guarantees a range where a consumer requires one.
- Whether an action is triggered depends only on its triggers, so an action of any type can serve as a button.
- The runtime state of every action and every mapping belongs to the system, after Unreal Engine Enhanced Input. For each action, the system provides a state object that every update changes, and a consumer obtains that object once and reads it during each frame.
- An action and a context therefore serve several systems at once, such as the systems of two canvases or of two players with their own gamepads.
- `getActionState(action)` returns the same state object on every call and creates it on the first call. It never returns null, because every action has a state in every system, so a consumer may obtain the state before any context that maps the action is added.
- The primary way of reading an action is its state in the current update, after the Unity Input System, because a consumer, such as the code that moves a camera, reads actions during its own update. Notifications of the phases of an action, such as started, canceled, triggered, and completed, are secondary.
- While an action is not triggered, its value is the initial value of its type: false, zero, or a zero vector. A consumer therefore reads the value without a check of the phase, and an action that requires a held button, such as the rotation of an orbit camera, yields no motion while the button is released.
- A boolean or a number is read through the getter `value`, and a `Vector2` or a `Vector3` is copied into a given vector by `copyValueTo`, because the state of the system is never returned by reference, as [0014](0014-scene-and-scene-nodes.md) decides for derived matrices. The state therefore has one class for each type of value, `InputBooleanActionState`, `InputNumberActionState`, `InputVector2ActionState`, and `InputVector3ActionState`, and `getActionState` returns the class that matches the type of the action through a single generic signature, as `getComponent` does.
- The state reports its phase through the getter `phase`, whose values are `IDLE`, `ONGOING`, and `TRIGGERED` of the enum object `InputActionPhase`, because these phases exclude one another.
- The state reports the transitions of the current update through the boolean getters `started`, `canceled`, and `completed`. `started` is true in the update in which the phase leaves `IDLE`, `canceled` in the update in which it passes from `ONGOING` to `IDLE`, and `completed` in the update in which it passes from `TRIGGERED` to `IDLE`.
- A transition coincides with a phase in one update: the update in which a key with a down trigger is pressed both starts and triggers the action. The Unity Input System provides methods such as `WasPressedThisFrame` beside its phase for the same reason.

### Mapping contexts

- A mapping context is an instance of the class `InputMappingContext`, and a mapping is an instance of the class `InputMapping`.
- The constructor of a mapping accepts one action and one source. A mapping also holds triggers and modifiers. One action may appear in several mappings, and one source may feed several actions.
- A mapping is an object, so that it can be removed and replaced by a mapping of another source when a user changes a key.
- `InputMappingContext` provides `addMapping(mapping)`, `removeMapping(mapping)`, and the iterator `mappings()`, as a node provides `addChild`, `removeChild`, and `children()`.
- A mapping belongs to at most one context, and `addMapping` throws an error for a mapping that a context already holds, as `addComponent` does. The system keeps the runtime state of a mapping by the mapping itself, so a mapping in two active contexts would be evaluated twice.
- `addMappingContext` throws an error for a context that the system already holds, and `removeMappingContext` throws an error for a context that the system does not hold. The priority of a context changes through its removal and a new addition.
- A change to a context that a system holds takes effect at the next update.
- A context holds configuration only and no runtime state.
- A priority is a number, and a larger number denotes a higher priority, as in Unreal Engine Enhanced Input.
- A system evaluates its contexts from the highest priority to the lowest.
- Every mapping consumes the controls of its source, so that a context keeps its controls from the contexts below it, as in Unreal Engine Enhanced Input.
- From the update in which a mapping stops being idle until the update in which it becomes idle again, the mapping claims each held control of its source, including a control that becomes held after the mapping has stopped being idle.
- A claim starts only when a mapping stops being idle, so a chord of Ctrl and S saves a file while S alone still reaches a camera in a lower context.
- A claim lasts until its control is released, because a trigger such as a press keeps its action triggered for one update only, and a key that remains held after that update would otherwise reach the lower context. A claim also outlives the removal of its context, so the contexts of a lower priority receive the control only after its release.
- Contexts of equal priority do not withhold controls from one another, so the result does not depend on the order in which the contexts are added.
- A change of mode, such as a switch from walking to driving, replaces contexts, while the actions and their consumers remain unchanged.
- When a context is removed, the next update ends every action that no remaining context feeds: a triggered action completes, an ongoing action is canceled, and the value returns to its initial value.
- A control that is excluded from a context stays excluded until it is released, after the option `bIgnoreAllPressedKeysUntilRelease` of Unreal Engine Enhanced Input. A switch between two contexts while a key is held would otherwise trigger the mapping of the new context at once.

### Sources

#### Classes

- The source of a mapping is an instance of a class that implements the interface `InputSource`, whose only member is the getter `valueType`. The constructor of `InputMapping` accepts a single type, so one control and a composite of controls share this interface.
- `InputControlSource` reads one control. `InputAxis1DSource`, `InputAxis2DSource`, and `InputAxis3DSource` build one value from several controls with named roles, after the composite bindings of the Unity Input System.

#### References to controls

- A source refers to a control through a plain object with two properties: `deviceType`, a value of the enum object `InputDeviceType`, and `control`, the name of a control of that kind of device, which the enum object of that kind of device lists ([0032](0032-input-devices.md)).
- A reference names a kind of device and never an instance. A context can therefore be built before any device is added, and it accepts input from any connected device of that kind.
- The property `control` accepts both a value of the enum object and its string, as [0025](0025-frozen-enum-objects.md) permits, so a consumer may write the name of a key as `'KeyW'`. The enumeration provides completion and a check by the compiler, and it enables a check at runtime of references that are loaded from data.

#### Composites

- `InputAxis1DSource` has the roles `negative` and `positive` and yields a number. `InputAxis2DSource` has the roles `left`, `right`, `up`, and `down` and yields a `Vector2`. `InputAxis3DSource` adds the roles `backward` and `forward` and yields a `Vector3`.
- The roles follow the axes of [0005](0005-math-conventions.md): `right` yields a positive X, `up` a positive Y, and `forward` a negative Z, because the camera looks down -Z. A consumer therefore applies the value of `InputAxis3DSource` in the local space of a node without a conversion, and the value of `InputAxis2DSource` agrees with the two-dimensional controls of the devices.
- The constructor of a composite accepts its roles as the properties of one object, which names each role.
- Each role holds an array of references to controls, and the value of a role is the largest value among its controls. A negative value counts as zero, so a role never reverses its direction. One mapping therefore serves both W, A, S, D and the arrow keys.
- Opposite roles cancel each other: the value along an axis is the value of the positive role minus the value of the negative role.
- Two roles of different axes that act together yield a diagonal vector longer than 1. A modifier that limits the length to 1 belongs to the action, so it corrects a diagonal of keys and leaves a stick that is tilted halfway unchanged.
- No composite combines a key with a modifier key, because chords are expressed by triggers.

#### Drivers

- The system reaches the rest of a source through the driver of the source: an object of the function `getValue`, the function `copyValueTo`, or both, of which the system calls the one that matches the type of the source, and which the source registers in a side table of the module when it is created, as a device registers its driver ([0032](0032-input-devices.md)). These functions are therefore not members of the source, and a consumer cannot call them.
- Each source builds its own value in its driver, so the system knows neither the roles nor the rules of a composite, and a new class of source requires no change to the system.
- `getValue` returns the value of a source of a number, and `copyValueTo` copies the value of a source of a vector into a given vector, as the driver of a device does. Both read the controls of the source through an object of the type `InputControlReader`, which the system passes to them.
- `InputControlReader` provides `getValue` for a control that yields a number and `copyValueTo` for a two-dimensional control. It reads the control from the devices of the kind that the reference names, and it yields zero for a control that is withheld from the context of the mapping or excluded from it.
- Each mapping has a reader of its own, which records every control for which it yields a value that is not zero, and the record is cleared before each reading of the source. When the mapping is not idle, the system claims the recorded controls, so a source never lists its controls and never reports which of them are held. A reader of its own keeps the record of a mapping intact while `InputChordTrigger` evaluates another mapping during the evaluation of the first.
- When a context is added, the system reads the source of each of its mappings through the reader of that mapping and excludes every control that the reader records from that mapping. A mapping reads only the controls of its own source, so the exclusions of the mappings of a context together amount to the exclusions of the context. The exclusion therefore relies on the same record as a claim, and neither a source nor the driver of a device lists its controls.
- A source therefore never reaches a device or its driver, and it knows neither contexts nor claims.
- An object that implements `InputSource` without being an instance of a class of the library has no driver, so the constructor of `InputMapping` throws a `TypeError` for it, as `addDevice` does for an object without the driver of a device.

#### Types of values

- An action of the type boolean accepts every source, and a value of a source that is not zero counts as true.
- An action of the type number accepts a source that yields a number: a key yields 0 or 1, a gamepad trigger yields values from 0 to 1, and an axis yields values of either sign.
- An action of the type `Vector2` or `Vector3` accepts only a source of the same shape.
- A value is never converted between dimensions. A consumer chooses a child control, such as the X axis of a stick, or a composite with roles, instead of placing a number into one component of a vector.
- The generic types of `InputMapping` turn a mismatch into an error of the compiler, and the constructor of `InputMapping` throws a `TypeError` for a consumer of plain JavaScript.

### Triggers and modifiers

- A trigger decides when an action is triggered. Each trigger is explicit, implicit, or a blocker, after Unreal Engine Enhanced Input.
- The triggers of a mapping or of an action combine into one phase by the first of these rules that applies:
  1. A triggered blocker gives `IDLE`.
  2. An idle implicit trigger gives `IDLE`.
  3. When every implicit trigger is triggered and either at least one explicit trigger is triggered or no explicit trigger exists and the value is actuated, the result is `TRIGGERED`.
  4. An explicit or implicit trigger that is not idle gives `ONGOING`.
  5. Otherwise the result is `IDLE`.
- Triggers without an explicit trigger among them therefore act as if they held a down trigger: they trigger only while the value is actuated. A mapping of S whose only trigger is a chord on Ctrl is ongoing while Ctrl alone is held and triggers once S is pressed as well, and a mapping whose only triggers are blockers behaves as a mapping without triggers while no blocker is triggered.
- An ongoing blocker affects nothing, and an idle implicit trigger keeps its mapping idle. A mapping of Ctrl and S is therefore idle whenever Ctrl is released, and S alone claims nothing ([Mapping contexts](#mapping-contexts)).
- A modifier transforms a value, as a processor does in the Unity Input System.
- Modifiers and triggers are attached either to a mapping, where they affect one source, or to an action, where they affect every mapping of that action.
- A mapping and an action each provide `addTrigger`, `removeTrigger`, `addModifier`, and `removeModifier`, which return the object, and the iterators `triggers()` and `modifiers()`, so the parts of an object are changed through methods that add and remove them, as elsewhere in the library.

#### Triggers

- A trigger is an object that implements the interface `InputTrigger`, which declares the getter `type`. The getter returns `EXPLICIT`, `IMPLICIT`, or `BLOCKER` of the enum object `InputTriggerType`, after the trigger type of Unreal Engine Enhanced Input. Each class of the library fixes the type of its triggers, and its constructor accepts no type.
- The set of classes follows Unreal Engine Enhanced Input:
  - `InputDownTrigger` triggers in every update in which its value is actuated.
  - `InputPressedTrigger` triggers once, in the update in which its value becomes actuated.
  - `InputReleasedTrigger` is ongoing while its value is actuated and triggers once, in the update in which the value stops being actuated.
  - `InputHoldTrigger` is ongoing while its value is actuated and triggers once the value has been actuated for its threshold of time, whereas a release before the threshold cancels it.
  - `InputHoldAndReleaseTrigger` triggers in the update of the release, provided that the value has been actuated for its threshold of time, and a shorter actuation cancels it.
  - `InputTapTrigger` triggers in the update of the release, provided that the release comes before its threshold of time, and a longer actuation cancels it.
  - `InputPulseTrigger` triggers at a fixed interval while its value is actuated.
  - `InputChordTrigger` is implicit and is triggered while another action is triggered.
  - `InputChordBlockerTrigger` is a blocker and is triggered while another action is triggered.
- Every class of the set other than `InputChordTrigger` and `InputChordBlockerTrigger` is explicit.
- `InputDownTrigger` and `InputPressedTrigger` take no settings, so a value counts as actuated as soon as its magnitude is not zero.
- `InputChordTrigger` reads the phase of the other action from the current update, so the system evaluates an action before every mapping and every action whose chord refers to it. A chord of Ctrl and S therefore saves a file even when both keys are pressed between two updates, and pointer motion that a held button admits starts and stops in the updates of the press and the release.
- When the chords of several actions form a cycle, a chord that refers to an action whose evaluation is in progress reads the phase of that action from the previous update. The actions of the cycle therefore lag by one update instead of failing.
- An action that a chord evaluates in advance reads its controls with the claims that exist at the moment of the request. Its mappings in contexts of a lower priority than the mapping of the chord therefore read their controls before the mappings of a higher priority that the system has not reached yet claim them in the current update.
- The system evaluates a trigger through the driver of the trigger, which the trigger registers in a side table of the module when it is created, as a source registers its driver. The function `getPhase` of the driver is therefore not a member of the trigger, and a consumer cannot call it. The function returns a value of `InputActionPhase`, because the results of triggers combine into the phase of a mapping or of an action, which has the same three values.
- `getPhase` receives `previousValueMagnitude` and `currentValueMagnitude`, the magnitudes of the value of the mapping or the action of the trigger in the previous and in the current update, and an object of the type `InputActionReader`, whose method `getPhase(action)` yields the phase of another action, which `InputChordTrigger` reads. The system passes the reader as it passes an `InputControlReader` to the driver of a source.
- A trigger receives only the magnitude of the value, because it decides by actuation alone, so one driver serves values of every type.
- The system keeps the magnitude of the value of every mapping and every action from the previous update. A mapping or an action that the system did not evaluate in the previous update, such as one of a context added since, has a previous magnitude of zero. A trigger therefore holds its settings only, as an action and a source do, and one trigger serves several mappings and actions.
- One action reader serves every trigger of a system, and the magnitudes reach each driver as arguments, so the evaluation of triggers allocates nothing and a nested evaluation of another action leaves the magnitudes of the outer trigger intact.
- An object that implements `InputTrigger` without being an instance of a class of the library has no driver, so `addTrigger` throws a `TypeError` for it, as the constructor of `InputMapping` does for a source without a driver.
- `addTrigger` throws a `RangeError` for a trigger that the mapping or the action already holds, because a second occurrence of a trigger leaves the combined phase unchanged, and `removeTrigger` throws a `RangeError` for a trigger that the object does not hold.
- `InputTapTrigger` and `InputHoldTrigger` together let one key serve two actions, one for a short and one for a long actuation, which `InputPressedTrigger` cannot do, because it triggers before the duration of the actuation is known.
- A mapping without triggers is triggered while its value is actuated, and an action without triggers takes the highest phase among its mappings, so an action whose mappings carry no triggers is triggered while its value is actuated, as in bevy_enhanced_input. A dead zone removes the noise of a stick.

#### Modifiers

- A modifier is an object that implements the interface `InputModifier`, which declares the getter `valueType` and the method `apply`. Each class of the library transforms one type of value, because the code style permits a method a single signature, so a scale by a number and a scale by a `Vector2` are separate classes.
- `apply` receives a value and returns the transformed value. It returns a number as a new value, and it changes a vector in place and returns that vector, so a modifier allocates nothing during `update`. The system passes a vector of its own, which no state and no source holds, through the modifiers in turn, and after each call it reads its own vector, whatever the modifier returns.
- A modifier receives only a value, whereas the driver of a source receives the reader of the system. A consumer that calls `apply` itself therefore changes nothing in the system, so `apply` is a public member, and a consumer may define a class of modifier of its own.
- The modifiers of a mapping transform the value of its source, and the modifiers of an action transform the value of the action. A modifier of a mapping therefore has the type of the source. That type differs from the type of the action only for a boolean action: a mapping of a boolean action whose source yields a `Vector2` accepts a modifier of a `Vector2`. `InputMapping` takes the type of its source as its second type parameter, so the compiler checks the modifiers of such a mapping as well.
- No modifier transforms a boolean, so an action of the type boolean accepts no modifier.
- A mismatch between a modifier and a mapping or an action is an error of the compiler, and `addModifier` throws a `TypeError` for a modifier whose `valueType` differs from the type of the source of the mapping or from the type of the action. The check covers a consumer of plain JavaScript and a mapping whose type has been widened, such as to `InputMapping`, which the compiler does not check. It runs when a modifier is added, so `update` checks nothing.
- One modifier may be added several times. `removeModifier` removes every occurrence of the modifier and throws a `RangeError` for a modifier that the object does not hold.
- The name of a class consists of the prefix `Input`, the type of the value, the operation, and the suffix `Modifier`. The type is named `Number`, `Vector2`, or `Vector3`, after the types of the values of actions.
- The set consists of `InputNumberScaleModifier`, `InputVector2ScaleModifier`, and `InputVector3ScaleModifier`, which multiply each component by its own factor, `InputNumberClampModifier`, which limits a number to a range, `InputVector2LimitLengthModifier` and `InputVector3LimitLengthModifier`, which shorten a vector that exceeds the length `maxLength` and leave a shorter vector unchanged, and `InputNumberDeadZoneModifier` and `InputVector2DeadZoneModifier`, which remove the noise of an axis and of a stick.
- An inversion, such as the inversion of the Y axis of a view, is a scale by a negative factor.
- A modifier that scales a rate, such as the deflection of a stick, by the duration of a frame lets that rate feed one action together with an increment, such as the motion of the pointer. The system supplies that duration from the times of its updates.

#### Order of evaluation

- In every update, the system evaluates each action in four steps:
  1. For each mapping, the value of its source passes the modifiers of the mapping in the order of their addition, and the triggers of the mapping then give the mapping a phase.
  2. Among the triggered mappings, the value of the greatest magnitude prevails, and the value of a boolean action is true when the value of any triggered mapping is not zero. This is the rule by which a role of a composite takes the largest value of its controls. When no mapping is triggered, the initial value of the type of the action prevails.
  3. The modifiers of the action apply to the prevailing value, so `InputVector2LimitLengthModifier` on an action limits the result of all of its mappings.
  4. The triggers of the action evaluate the modified value and give the action its phase. An action without triggers takes the highest phase among its mappings, in the order `TRIGGERED`, `ONGOING`, `IDLE`, so a hold trigger on a mapping reports its progress through the phase of the action.
- The system runs step 1 for the mappings of every context, in the order of the priority of the contexts, and then steps 2 to 4 for every action, so a context reads its controls only after the contexts of a higher priority have claimed theirs. The only exception is an action that `InputChordTrigger` requests: it runs all four steps at the moment of the request, including step 1 for each of its mappings that the system has not reached yet.
- The triggers of a mapping decide whether the mapping contributes its value, such as `InputChordTrigger` on pointer motion that admits the motion only while a button is held, whereas the triggers of the action decide when the whole action triggers.

### Rejected alternatives

- The name `InputManager`: the code style forbids the noun `Manager`, and the Unity Input System itself uses that name only for an internal class behind its public `InputSystem`.
- The name `Input`: it reads as a part of the DOM, which defines the element `input`, `HTMLInputElement`, and `InputEvent`.
- A static entry point, as in the Unity Input System: module-level state is forbidden, and a single system for the page would serve every canvas with the same devices and contexts.
- A clock of the library, as the resource `Time` of Bevy: the library owns no frame loop, and the consumer already holds the timestamp of each frame.
- A time that the system reads from `performance.now()`: a test in Node could not control it, and its results would depend on the speed of the machine.
- A parameter `time` of `update` that no trigger and no modifier reads: the compiler rejects an unused parameter.
- A queue for each device: the order of events across devices, on which a chord of a mouse button and a key depends, would be lost.
- Bindings held by the action and grouped into maps that are enabled and disabled, as in the Unity Input System: a change of mode or of device would change the actions themselves, and two enabled maps that use one key would both receive it, since maps have no priority.
- A lookup of actions by name: it loses the type of the value and admits collisions between names. Such a lookup belongs to the serialization of contexts.
- The runtime state held by the action, as in the Unity Input System: two systems that evaluate one action would overwrite its state without any error, and the Unity Input System copies the actions of each player after the first for this reason. A check that an action belongs to a single system would not hold, because a context can change after it is added to a system.
- A state that is created when a context that maps the action is added: a consumer that obtains the state earlier would receive null, so the order of construction would matter.
- A value that remains readable while the action is not triggered: every consumer would check the phase, and an omitted check would turn an orbit camera while its button is released.
- One enum object for both the phases and the transitions: in the update in which an action starts and triggers at once, the enum would report only one of the two, and a transition would replace `IDLE` for one update.
- Separate flags of a press and of a release in one update, as in Bevy: every trigger would handle such an update as a special case.
- Separate value types for a number that is either 0 or 1 and for numbers within a range, such as from 0 to 1: the first carries the same information as a boolean, and TypeScript cannot distinguish two numbers by their range.
- Consumption decided by a flag of the action and held for as long as the context is active, as in Unreal Engine Enhanced Input: the flag of an action that several contexts share cannot depend on the context, a key is withheld from lower contexts even while its action does not trigger, and chords require a separate mechanism of chord blockers.
- Consumption decided by the context as a whole: a context of a user interface would withhold the pointer motion together with the keys that it requires.
- Precedence of the later context among contexts of equal priority, as in CSS: a context that is added again during a change of mode would change the precedence without notice.
- Triggers and modifiers passed to the constructor of a mapping in an object of options: the parts of an object in the library are changed through methods that add and remove them.
- A method on the source that builds its value, or an abstract base class `InputSource` that declares such a method: a consumer could call it with a reader of its own, since a modifier such as `protected` exists only at compile time, and a function that the system calls during `update` would become part of the public API. Without that method, an abstract base class would declare only the getter `valueType` and serve as an interface.
- A system that builds the value of every class of source: the system would know the roles and the rules of every composite, and a new class of source would require a change to the system.
- A driver of a source that reads the drivers of devices directly: each source would find the devices of a kind and apply the claims and the exclusions, which depend on contexts that a source does not know.
- A function of the driver of a source that lists the references of the source, through which the system learns the controls that a mapping claims: a claim concerns only the held controls, which the reader already records while it serves the mapping, whereas every class of source would repeat the traversal of its references.
- A source that returns the held controls of its own together with its value: every class of source would repeat the collection of these controls, a class that omits it would leave its controls unclaimed without any error, and the source would decide which value counts as actuated, although the claims and the triggers of the system depend on that decision.
- A function of the driver of a device that lists its held controls, through which the system learns the controls to exclude from an added context: every class of device would implement it, and the system would translate the names of a device into the names that the mappings read, since one motion of the pointer is named by `DELTA`, by its axes, and by its half-axes.
- One class of source for each kind of device, such as `KeyboardSource`: the kind of device is already a property of a reference, so such classes would differ only in the type of their references, and every new kind of device would require a new class.
- The suffix `Binding` for the classes of sources: the Unity Input System and bevy_enhanced_input use the word binding for the link between an action and its input, which is `InputMapping` here, and WebGPU uses it for a slot of a bind group.
- A threshold of 0.5 for an action without triggers, as the trigger Down of Unreal Engine Enhanced Input has by default: since the value of an action that is not triggered is zero, a stick that is tilted less than halfway and slow pointer motion would yield nothing.
- A threshold of a trigger that removes the noise of a stick: a dead zone removes it and leaves the trigger a threshold of zero, which keeps small values.
- An enum object of the kinds of triggers, such as `DOWN` and `PRESSED`, behind the getter `type`: the class of a trigger already states its kind, and nothing names a trigger by its kind without an instance, as a reference names a kind of device without a device. The getter `type` therefore states how the result of a trigger combines with the results of the others.
- An abstract base class `InputTrigger`: the classes of triggers share no implementation, since the system combines their results and the drivers evaluate them, so the base class would only declare the getter `type`.
- A method on the trigger that evaluates it, as `apply` transforms the value of a modifier: the runtime state that the system keeps for the trigger and the access to the states of other actions would become part of the public API, and a class of a consumer could keep its state in the trigger itself, which two mappings or two systems would then share without any error.
- The combination of Unreal Engine Enhanced Input, in which an explicit trigger that is not idle makes a mapping ongoing while an implicit trigger is idle: a mapping of Ctrl and S would stop being idle when S alone is pressed and would claim S until its release, so a camera in a lower context would lose S. Unreal Engine Enhanced Input does not meet this case, because its consumption does not depend on the phase of a mapping.
- Claims that start only when a mapping triggers: a key whose hold is in progress would also reach the contexts of a lower priority.
- An `InputChordTrigger` that also requires an actuated value of its own mapping: the chord would repeat the work of the down trigger, and a chord together with a released trigger, which triggers once the value has stopped being actuated, would never trigger.
- The phase of the other action from the previous update for `InputChordTrigger`: every chord would lag by one update, and a chord of Ctrl and S whose keys are pressed between two updates would never save, because the pressed trigger of S triggers only in the update that applies both presses, in which the chord still reads Ctrl as idle.
- The phase from the previous update only for an action that has a mapping in a context of a lower priority than the chord that requests it: in such a configuration, a chord of Ctrl and S whose keys are pressed between two updates would never save, whereas the claim that the delay would respect is missed only in the update of the press.
- One reader that holds both the magnitudes and the phases of actions: the magnitudes belong to one mapping or action, whereas the phases belong to the system, so the system would either create a reader for every evaluation or reuse one reader and restore its magnitudes after every nested evaluation. A later input that a trigger requires, such as the time of a hold, becomes a further parameter of `getPhase`, which changes no driver that ignores it.
- The previous magnitude kept for each trigger: a trigger that two mappings share would compare the value of one mapping with the previous value of the other.
- A trigger that receives the value itself: it decides by actuation alone, and every driver would handle every type of value.
- The name `InputSystemReader` for the reader of the phases of actions: the reader reads actions, as `InputControlReader` reads controls.
- An enum object of the results of triggers beside `InputActionPhase`, as Unreal Engine Enhanced Input separates `ETriggerState` from the events of an action: it would repeat the three values of the phases, and the combination of triggers would convert every result into a phase.
- Modifiers that accept every type of value, as in Unreal Engine Enhanced Input: the method that applies a modifier would select its behavior by the type of its argument, which the code style forbids, and a modifier of the wrong type would reach an action without an error of the compiler.
- An abstract base class `InputModifier`: the modifiers share no implementation, so the base class would only declare the members of the interface.
- A modifier that returns a new vector: each modifier would allocate a vector in every update.
- A check that a modifier returns the vector that it has received: the check would run in every update, which the code style forbids on a hot path, and it would not detect a modifier that keeps the vector beyond the call. A system that reads its own vector is not affected by the returned one.
- A check of the type of a modifier during `update`: the code style forbids a validation on a hot path, and the check of `addModifier` already covers every modifier.
- Modifiers of a mapping that take the type of the action: a mapping of a boolean action reads a source of a number or of a vector, so such a modifier would receive a value of another type.
- A modifier of a boolean, such as an inversion: while a boolean action has no triggers, its value and its phase coincide, so the modifier would decide when the action triggers, which is the role of a trigger. It can be added later without a breaking change, whereas its removal would break the code of consumers.
- The names `Axis1D`, `Axis2D`, and `Axis3D` for the types of values in the names of modifiers: a modifier transforms the value of every source of its type, such as an `InputControlSource` of a stick, whereas the names of composites describe how a source assembles an axis from roles.
- The method names `transform`, `process`, and `modify`: `transform` denotes the transformation of a vector by a matrix in the library ([api-conventions.md](../api-conventions.md#methods)), `process` follows the processors of the Unity Input System and names no operation, and `modify` repeats the name of the interface. bevy_enhanced_input renamed its method `apply` to `transform` to avoid a collision with `Reflect::apply` of Rust, which has no counterpart in TypeScript.
- A modifier that negates a value beside the modifiers that scale it: an inversion is a scale by a negative factor, and every type of value would require a second class.
- A modifier that normalizes a vector instead of one that limits its length: a normalized stick that is tilted halfway or that drifts slightly yields a full deflection, whereas a limit of the length corrects the diagonal of keys and leaves a stick unchanged.
- The suffix `ClampLength` for the modifiers that limit the length of a vector: the function `clamp` of the library bounds a value from both sides, whereas these modifiers bound the length only from above.
- A minimum length beside the maximum: it would lengthen a short vector, such as the slight drift of a stick, and amplify its noise.
- A mode of normalization on the composite, as in the Unity Input System: it corrects only the keys, whereas a limit of the length on the action covers every source.
- A sum of the values of several mappings of one action: a keyboard and a stick in use at once would double the speed.
- A two-dimensional value composed from separate mappings with swizzle and negate modifiers, as in Unreal Engine Enhanced Input: the role of each key is encoded indirectly, and the result of two opposite keys depends on the rule that accumulates the values of the mappings.

## Consequences

- The open question of [architecture.md](../architecture.md#open-questions) on input is resolved: the module and the layer are decided here, the devices in [0032](0032-input-devices.md), and the frame time is measured by the consumer.
- This ADR and 0032 refer to each other, so both are accepted together.
- The module `math` gains a two-dimensional vector.
- An event that arrives after an update reaches the readers of actions only at the next update, so input is observed up to one frame later than a listener of the DOM observes it.
- A consumer that omits the call of `update` receives no input, without any error.
- A context whose sources refer to a kind of device that the system does not hold produces no value, without any error.
- The state of an action that no context of the system maps keeps its initial value, without any error.
- The getter `type` of a device names the kind of the device, whereas the getter `type` of a trigger names the way in which its result combines with those of other triggers, so one name of the module carries two meanings.
- While an implicit trigger of a mapping is idle, the phase of the mapping does not report the progress of its explicit triggers, such as a hold of S that begins before Ctrl is pressed.
- The system orders the evaluation of actions by the chords that refer to them, so the order of evaluation differs from the order of the mappings in their contexts.
- In the update in which a control is pressed, a chord whose action is mapped in a context of a lower priority than the chord can trigger on that control even when a context of a higher priority than that mapping claims it in the same update, without any error. A consumer avoids this by mapping the action of a chord in the context of the chord or in a context of a higher priority.
- In a cycle of chords, in which an action has a mapping with a chord on a second action and the second action has a mapping with a chord on the first, the system can request the first action while its own mapping is evaluated. The action then takes the phase of that mapping from the previous update, so it triggers and stops one update late, and in that update its value can disagree with its phase, without any error. A consumer avoids this by not making the action of a chord depend on the action of the mapping that holds the chord.
- The addition of the time to `update` changes the call of every consumer, so it is a breaking change.
- The value of a hold trigger that has not reached its threshold is not readable, so a consumer cannot display the progress of the hold.
- Notifications of the phases of an action are deferred, and they can be added without a breaking change.
- The release of a control that is pressed and released between two updates is reported one update late, and each further change of that control between the same two updates is reported one update after the previous change, so no press is lost.
- A control counts as held when a context is added if it was held in the last update, so a press that the queue still holds at that moment reaches the added context in the next update, without any error.
- No option admits a held control to an added context. An option of `addMappingContext` that admits held controls can be added later without a breaking change.
- A mapping that is added to a context after the context has been added to a system receives a control that is already held, without any error, because the system determines the excluded controls only from the mappings that the context holds at the moment of its addition.
- An exclusion ends only when the system reads its control released through the reader of the mapping. A mapping that is removed from a context while an excluded control is held keeps the exclusion during its absence, even after the control is released, so when the control is held again in the first update after the mapping is added back, the mapping receives the control only after its next release, without any error.
- Pointer motion that is in progress when a context is added counts as a held control, so the context receives the motion only after an update without motion.
- A claim withholds a control only under the name through which the mapping reads it, whereas one motion of the pointer is named by `DELTA`, by its axes, and by its half-axes. A context that reads `DELTA_X` therefore receives the motion that a context of a higher priority claims through `DELTA`, without any error.
- Every mapping consumes its controls, and no option disables this. An option of a mapping that passes its controls to lower contexts can be added later without a breaking change.
- Two contexts of equal priority that map one control both receive it, without any error.
- When triggered mappings of one action in contexts of equal priority yield values of equal magnitude, the value of the context added later prevails, so the addition of a context again can change the value of the action, without any error.
- A change of the priority of a context consists of a removal and an addition, so it ends the actions of the context and excludes the controls that are held at that moment.
- A combo of actions, a smoothing of values, a response curve, and a normalization of vectors are deferred, and each can be added later as a new class of trigger or modifier without a breaking change.
- One operation of modification exists as up to three classes, one for each type of value.
- A role of a composite that lists a single control still requires an array.
- A single key cannot feed an action of two or three dimensions without a composite.
- A consumer cannot define a class of source of its own, because such a class has no driver, as a consumer cannot define a device of its own.
- A consumer cannot define a class of trigger of its own for the same reason, so a condition that the library does not provide requires a new class of the library.
- A class of modifier that a consumer defines declares `valueType` for the check of `addModifier`.
- A modifier that keeps the vector that `apply` receives beyond the call observes a vector that the system reuses, without any error.
- Sources of different scales that feed one action, such as pointer motion in pixels and a stick axis, require modifiers that bring their values to one scale.
- The terms of the library differ from both sources: a mapping together with its source corresponds to a binding of the Unity Input System and to a key mapping of Unreal Engine Enhanced Input.
