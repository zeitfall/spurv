# 0032. Input devices

- Status: Proposed
- Date: 2026-11-18

## Context

The input system of [0031](0031-input-system.md) receives its input from devices. Four questions require a decision: how a device is registered, which kinds of devices exist, how a device exposes its controls, and how its input reaches the system.

The answers build on these decisions:

- [0005](0005-math-conventions.md), math conventions: world space is right-handed and Y-up.
- [0010](0010-module-boundaries-and-layers.md), layers: every module except `gpu` and `renderer` is testable in Node.
- [0014](0014-scene-and-scene-nodes.md), scene nodes: a class of the library named after a global interface of the DOM shadows that interface, and JavaScript gains nothing from flat data-oriented storage.
- [0018](0018-encapsulation-and-inheritance.md), inheritance: an abstract contract inside one module is permitted.
- [0025](0025-frozen-enum-objects.md), enum objects: an enumeration is a frozen enum object, and both a value of the object and its string are accepted where its type is expected.
- [0031](0031-input-system.md), input system: the system applies one queue of records in its `update`, a source refers to a control through an object of the properties `deviceType` and `control`, and a control that is pressed and released between two frames is held for one frame.

The browser constrains the design. Keyboard events reach the element that has focus and propagate to the window, whereas mouse, pen, and touch input arrive through one stream of Pointer Events, which the property `pointerType` distinguishes. Gamepads emit events only on connection and disconnection, and their state is polled. A listener that prevents the default action of an event changes the behavior of the page, for example typing in a text field or scrolling. The browser normalizes the identity of keys through `KeyboardEvent.code` and the layout of standard gamepads, so the library receives no raw device descriptors.

The Unity Input System models a device as a tree of controls, provides the separate devices `Mouse`, `Pen`, and `Touchscreen` that share a `Pointer` layout, and receives the state of its devices from platform backends as events of one form. Unreal Engine 4 exposes touch gestures as keys, such as `Gesture_Pinch`.

## Decision

### Contract

- A device is an instance of a class that extends the abstract class `InputDevice`, a contract inside the module that 0018 permits. The getter `type` returns a value of `InputDeviceType`, which references to controls name. The getter is not named `deviceType`, because the expression `device.deviceType` would repeat the noun.
- A device is registered explicitly. The consumer creates a device with the event target that it listens to and adds the device to a system, and no listener is attached to a target that the consumer has not passed.
- The system calls the method `attach` of a device when the device is added and the method `detach` when it is removed. The device attaches its listeners in `attach` and removes them in `detach`. The names avoid connect and disconnect, which the Gamepad API uses for the physical connection of a gamepad.
- A device belongs to at most one system, and `addDevice` throws an error for a device that another system holds, because the listeners of a device write into the queue of one system.

### Kinds of devices

- `InputDeviceType` has the values `KEYBOARD`, `MOUSE`, `PEN`, `TOUCHSCREEN`, and `GAMEPAD`, and the classes `InputKeyboardDevice`, `InputMouseDevice`, `InputPenDevice`, `InputTouchscreenDevice`, and `InputGamepadDevice` extend `InputDevice`.
- The classes begin with `Input`, as every name of the module does (0031), and end with `Device`, as their base class does. The prefix also keeps them from shadowing the interfaces `Keyboard` and `Gamepad` of the DOM, as 0014 observes for `Node`.
- The mouse, the pen, and the touchscreen are separate devices, after the Unity Input System. Each of them listens to the Pointer Events of its target and accepts only the events of its own `pointerType`.
- The side effects of a pointer device follow its registration. Only a `InputTouchscreenDevice` prevents the default action of touch, so only a consumer that adds it loses the scrolling of the page by touch.
- Each pointer device holds the controls of its own kind of input: the buttons, the motion, and the wheel of the mouse, the pressure and the tilt of the pen, and the contacts and the gestures of the touchscreen.

### Gestures

- Continuous gestures of several fingers, such as a pan with two or three fingers, a pinch, and a rotation, are derived relative controls of `InputTouchscreenDevice`, after the gesture keys of Unreal Engine 4. An action such as a zoom therefore accepts both the wheel of the mouse and the pinch of the touchscreen.
- A pinch on a trackpad reaches the browser as a wheel event with `ctrlKey`, and `InputMouseDevice` translates it into a pinch control of its own.
- Discrete gestures, such as a tap, a double tap, and a long press, are not controls but triggers on the controls of the contacts.
- A gesture that only one application requires is produced by a virtual device that writes records.

### Controls

- A device is a tree of controls, after the Unity Input System, and a control is the unit to which a reference of a source refers.
- A control is not an object that the consumer creates. It is a named element of a device: its name is a value of the enum object of that kind of device, and the device holds its value.
- Each kind of device has an enum object that lists its controls. `InputKeyboardKey` mirrors the values of `KeyboardEvent.code`, which name the physical position of a key, so W, A, S, and D keep their position on every layout. The controls of the gamepad carry names of the library, because the platform identifies them only by indices, and its buttons are named by their position as `SOUTH`, `EAST`, `WEST`, and `NORTH`, after the Unity Input System.
- A base control is scalar, such as a key, a button, or the X or Y axis of a stick.
- A two-dimensional control, such as a stick, the motion of the pointer, or the wheel, is derived from its base axes X and Y, and its derived half-axes up, down, left, and right each yield a number from 0 to 1, after the Unity Input System. The enum object lists the tree under flat names such as `LEFT_STICK`, `LEFT_STICK_X`, and `LEFT_STICK_UP`.
- A base control is either absolute or relative. A record of an absolute control, such as a key or a stick, assigns its value. A record of a relative control, such as the motion of the pointer or the wheel, adds an increment, and the value of a relative control returns to zero at the start of each call of `update`.
- Every two-dimensional value follows the Y-up convention of 0005: the motion of the pointer upward and a stick tilted upward yield a positive Y. The DOM counts the downward motion of the pointer as positive, and the Gamepad API reports an upward stick as -1, so the devices convert both.
- A device reads each of its controls by the name of the control, so the logic of reading belongs to the devices and a source holds only data.

### Records

- The listeners of a device are the only code that reads DOM events. A listener translates each event into a record of one form for every kind of device: the device, the name of a base control, a value or an increment, and the time of the event. A DOM event never leaves its listener.
- The record and the method through which records enter the system form the adapter between the devices and the evaluation of actions, so no separate class of adapter exists.
- A device that emits no events of input, such as a gamepad, writes its records in a method that the system calls at the start of each call of `update`.
- Tests in Node and virtual devices, such as an on-screen joystick, write the same records through the same method as the listeners, so input reaches a device without the DOM.

### Rejected alternatives

- Devices that the system discovers and listens to on its own: the browser makes only gamepads discoverable, and an implicit listener on the window changes the behavior of the page.
- One pointer device for the mouse, the pen, and touch: its controls would mix three kinds of input, the contacts of several fingers would not fit a single position, a mouse and a touchscreen in use at once would move one position, and a consumer that adds the device for the mouse would also take over touch and lose the scrolling of the page.
- Discrete gestures as controls: a tap, a double tap, and a long press are conditions over time, which triggers already express.
- Names of controls as plain strings that the consumer knows, without an enumeration: a misspelled name never matches and raises no error, and the platform identifies the controls of the mouse and of the gamepad only by numbers.
- A union type of the key codes without an object at runtime: it departs from 0025 and removes the check of references that are loaded from data.
- A map from the name of a control to the last DOM event, read through methods such as `getEvent` and `hasEvent`: the evaluation of actions would interpret the events of every kind of device, a later event would overwrite an earlier one within a frame, a relative control requires the sum of its events, a gamepad emits no events of input, and Node provides neither `KeyboardEvent` nor `PointerEvent`.
- A separate class of adapter between a device and the system: the form of the record and the method through which records enter the system already separate them, and a second class becomes useful only when one kind of device has several producers of events.
- The layouts, the device matching, and the raw state memory of the Unity Input System: the browser normalizes its devices, and a flat block of memory brings JavaScript no gain, as 0014 observes for the scene.

## Consequences

- This ADR and 0031 refer to each other, so both are accepted together.
- The details that do not change the architecture, such as the method through which records enter the system, the name of the method that polls a device, the lists of controls, and the discovery of gamepads, are decided in the plan of the module `input`.
- A consumer that serves one keyboard to two systems creates two keyboard devices.
- The three pointer devices attach three sets of listeners to one element.
- A mapping that accepts any pointer requires one mapping for each pointer device. A value `POINTER` of `InputDeviceType` for the controls that the three devices share, after the `Pointer` layout of the Unity Input System, can be added later without a breaking change.
- The input of a pen reaches no action unless a `InputPenDevice` is registered, so an application for tablets registers one.
- The module holds an enum object of about 150 key codes, which reaches a bundle only when a consumer imports it.
- The Y values of the pointer and of the gamepad differ in sign from the values that the DOM and the Gamepad API report.
