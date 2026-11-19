# input

Goal: keyboard and mouse input through actions and mapping contexts, as milestone 4 requires ([architecture.md](../architecture.md#milestones)), on the architecture of [0031](../decisions/0031-input-system.md) and [0032](../decisions/0032-input-devices.md).

This plan relies on the `Vector2` of [math.md](math.md).

## Module

- [ ] The row of `input` in layer 1 in [architecture.md](../architecture.md#modules-and-layers), which the import check reads ([0010](../decisions/0010-module-boundaries-and-layers.md))

## Actions

- [ ] `InputAction` with the four types of values
- [ ] The enum object `InputActionPhase`
- [ ] One class of state for each type of value, with `phase`, `started`, `completed`, `canceled`, and either `value` or `copyValueTo`

## Mapping contexts

- [ ] `InputMapping` with its action and its source, `addTrigger`, `removeTrigger`, `addModifier`, `removeModifier`, `triggers()`, and `modifiers()`
- [ ] `InputMappingContext` with `addMapping`, `removeMapping`, and `mappings()`, and the errors that 0031 defines
- [ ] The evaluation of contexts by priority, with claims of controls until their release and without consumption between equal priorities
- [ ] The end of the actions of a removed context, and the exclusion of the controls that are held when a context is added

## Sources

- [ ] `InputSource` and `InputControlSource` with references of the form `{ deviceType, control }`
- [ ] `InputAxis1DSource`, `InputAxis2DSource`, and `InputAxis3DSource` with arrays of references in their roles
- [ ] The match between the type of a source and the type of an action, checked by the compiler and by a `TypeError`

## Triggers and modifiers

- [ ] `InputTrigger` with the combination of explicit, implicit, and blocker triggers
- [ ] `InputDownTrigger`, `InputPressedTrigger`, and `InputChordTrigger`
- [ ] `InputModifier`, `InputNumberScaleModifier`, `InputVector2ScaleModifier`, and `InputVector3ScaleModifier`
- [ ] `InputVector2ClampLengthModifier` and `InputVector3ClampLengthModifier`
- [ ] The four steps of the evaluation of an action

## System

- [ ] `InputSystem` with `addDevice`, `removeDevice`, `addMappingContext`, `removeMappingContext`, `getActionState`, `update(time)`, and `destroy`
- [ ] One queue of records, applied in `update`, in which a press and a release between two frames are held for one frame

## Devices

- [ ] `InputDevice` with `type`, `attach`, `detach`, and the reading of controls by name
- [ ] The enum object `InputDeviceType`
- [ ] `InputKeyboardDevice` with `InputKeyboardKey`
- [ ] `InputMouseDevice` with its buttons, its motion, and its wheel, in the Y-up convention
- [ ] Records that tests in Node write through the path of the listeners

## Example

- [ ] Public exports in `src/index.ts`
- [ ] `examples/04-input` with a camera whose orbit around a pivot the example computes from three actions: the motion of the mouse while its left button is held, the keys W, A, S, and D together with the arrow keys, and the wheel for the distance; and its link in the index page

## Out of scope

`InputPenDevice`, `InputTouchscreenDevice` and its gestures, `InputGamepadDevice`, the pinch of a trackpad, the triggers released, hold, hold and release, tap, pulse, and chord blocker, the modifiers clamp, dead zone, and scale by the duration of a frame, notifications of phases, the serialization of contexts, the reassignment of keys by a user, and the device type `POINTER`.

## Open questions

- Through which method do records enter the system, and which method does the system call to poll a device?
- Which controls does the enum object of the mouse list, and what is its name?
- Does `InputMouseDevice` request pointer lock, or does the consumer request it?
- What are the names of the classes of state for each type of value?
- Are the objects of records reused, so that events do not allocate?
- Which settings, such as a threshold of actuation, do `InputDownTrigger` and `InputPressedTrigger` take?
- How does `InputGamepadDevice` discover gamepads once it is in scope?
