import type { Vector2, Vector3 } from '../math/index.ts';

import type { InputDeviceType } from './input-device-type.ts';
import type { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import type { InputMouseDeviceControl } from './input-mouse-device-control.ts';

import type { InputTriggerType } from './input-trigger-type.ts';

import type { InputAction } from './input-action.ts';
import type { InputActionPhase } from './input-action-phase.ts';
import type { InputActionValueType } from './input-action-value-type.ts';

import type { InputBooleanActionState } from './input-boolean-action-state.ts';
import type { InputNumberActionState } from './input-number-action-state.ts';
import type { InputVector2ActionState } from './input-vector2-action-state.ts';
import type { InputVector3ActionState } from './input-vector3-action-state.ts';

// Devices --------------------------------------------------------------------

/**
 * A device that supplies input to an input system.
 *
 * @typeParam T - The type of the device.
 *
 * @remarks An input system accepts only instances of the device classes of the library.
 */
interface InputDevice<T extends InputDeviceType = InputDeviceType> {
    /**
     * The type of this device.
     */
    readonly type: T;
}

interface InputDeviceDriver<T extends InputDeviceType = InputDeviceType> {
    attach(): void;
    detach(): void;
    purge(): void;
    acceptRecord(record: InputDeviceRecord<T>): boolean;
    getValue(control: InputDeviceControl<T>): number;
    getValueMagnitude(control: InputDeviceControl<T>): number;
    copyValueTo(control: InputDeviceControl<T>, vector: Vector2): Vector2;
}

type InputDeviceControl<T extends InputDeviceType = InputDeviceType> = InputDeviceControlMap[T];

interface InputDeviceControlMap {
    [InputDeviceType.KEYBOARD]: InputKeyboardDeviceKey;
    [InputDeviceType.MOUSE]: InputMouseDeviceControl;
}

/**
 * A change of one control of a device, which `InputSystem.enqueueDeviceRecord` accepts as input.
 *
 * @typeParam T - The type of the device.
 */
type InputDeviceRecord<T extends InputDeviceType = InputDeviceType> = T extends InputDeviceType
    ? {
        /**
         * The device whose control changes.
         */
        device: InputDevice<T>;

        /**
         * The control that changes: a key, a button, or one of `DELTA_X`, `DELTA_Y`, `WHEEL_X`, and `WHEEL_Y`.
         */
        control: InputDeviceControl<T>;

        /**
         * The new value of a key or a button, which is 1 for a press and 0 for a release, or the change of an axis.
         *
         * @remarks The change of an axis is in pixels, and the changes of one axis between two updates add up.
         */
        value: number;

        /**
         * The time of the change.
         *
         * @remarks The time is in seconds, on the clock of `performance.now()`.
         */
        time: number;
    }
    : never;

// Controls -------------------------------------------------------------------

interface InputControlReader<T extends InputDeviceType = InputDeviceType> {
    getValue(controlReference: InputControlReference<T>): number;
    copyValueTo(controlReference: InputControlReference<T>, vector: Vector2): Vector2;
}

/**
 * A reference to a control by the type of its device, such as the space key of every keyboard.
 *
 * @typeParam T - The type of the device.
 *
 * @remarks A reference reads the control on every device of its type in a system, so a mapping context can be built
 * before any device is added.
 */
type InputControlReference<T extends InputDeviceType = InputDeviceType> = T extends InputDeviceType
    ? {
        /**
         * The type of the device that has the control.
         */
        deviceType: T;

        /**
         * The control, such as `InputKeyboardDeviceKey.SPACE` or its string `'Space'`.
         */
        control: InputDeviceControl<T>;
    }
    : never;

// Sources --------------------------------------------------------------------

/**
 * A set of controls for each role of a one-dimensional axis source.
 */
interface InputAxis1DSourceScheme {
    /**
     * The controls that decrease the value.
     */
    negative: InputControlReference[];

    /**
     * The controls that increase the value.
     */
    positive: InputControlReference[];
}

/**
 * A set of controls for each role of a two-dimensional axis source.
 */
interface InputAxis2DSourceScheme {
    /**
     * The controls that move the value toward a negative X.
     */
    left: InputControlReference[];

    /**
     * The controls that move the value toward a positive X.
     */
    right: InputControlReference[];

    /**
     * The controls that move the value toward a positive Y.
     */
    up: InputControlReference[];

    /**
     * The controls that move the value toward a negative Y.
     */
    down: InputControlReference[];
}

/**
 * A set of controls for each role of a three-dimensional axis source.
 */
interface InputAxis3DSourceScheme {
    /**
     * The controls that move the value toward a negative X.
     */
    left: InputControlReference[];

    /**
     * The controls that move the value toward a positive X.
     */
    right: InputControlReference[];

    /**
     * The controls that move the value toward a positive Y.
     */
    up: InputControlReference[];

    /**
     * The controls that move the value toward a negative Y.
     */
    down: InputControlReference[];

    /**
     * The controls that move the value toward a positive Z.
     */
    backward: InputControlReference[];

    /**
     * The controls that move the value toward a negative Z.
     */
    forward: InputControlReference[];
}

/**
 * A source of the value of a mapping, such as one control or a combination of several controls.
 *
 * @typeParam T - The value type of the source.
 *
 * @remarks A mapping accepts only instances of the source classes of the library.
 */
interface InputSource<T extends InputSourceValueType = InputSourceValueType> {
    /**
     * The type of the value that this source yields.
     */
    readonly valueType: T;
}

type InputSourceValue<T extends InputSourceValueType = InputSourceValueType> = InputActionValue<T>;

type InputSourceValueType = Exclude<InputActionValueType, typeof InputActionValueType.BOOLEAN>;

type InputSourceDriver<T extends InputSourceValueType = InputSourceValueType> = InputSourceDriverMap[T];

interface InputSourceDriverMap {
    [InputActionValueType.NUMBER]: InputNumberSourceDriver;
    [InputActionValueType.VECTOR2]: InputVector2SourceDriver;
    [InputActionValueType.VECTOR3]: InputVector3SourceDriver;
}

interface InputNumberSourceDriver {
    getValue(controlReader: InputControlReader): number;
}

interface InputVector2SourceDriver {
    copyValueTo(controlReader: InputControlReader, vector: Vector2): Vector2;
}

interface InputVector3SourceDriver {
    copyValueTo(controlReader: InputControlReader, vector: Vector3): Vector3;
}

// Modifiers ------------------------------------------------------------------

/**
 * A transformation of the value of a mapping or of an action.
 *
 * @typeParam T - The type of the value that the modifier transforms.
 *
 * @remarks A class outside the library can implement this interface.
 */
interface InputModifier<T extends InputModifierValueType = InputModifierValueType> {
    /**
     * The type of the value that this modifier transforms.
     */
    readonly valueType: T;

    /**
     * Applies this modifier to the given value.
     *
     * @param value - The value to transform.
     *
     * @returns The transformed value.
     *
     * @remarks A number is returned as a new value, whereas a vector is changed in place and returned, and a new
     * vector that is returned instead has no effect.
     * @remarks The given vector changes after the call, so the modifier does not keep a reference to it.
     */
    apply(value: InputModifierValue<T>): InputModifierValue<T>;
}

type InputModifierValue<T extends InputModifierValueType = InputModifierValueType> = InputActionValue<T>;

type InputModifierValueType = Exclude<InputActionValueType, typeof InputActionValueType.BOOLEAN>;

// Triggers -------------------------------------------------------------------

/**
 * A condition that decides when a mapping or an action is triggered.
 *
 * @typeParam T - The trigger type.
 *
 * @remarks A mapping and an action accept only instances of the trigger classes of the library.
 */
interface InputTrigger<T extends InputTriggerType = InputTriggerType> {
    /**
     * The way in which the phase of this trigger combines with the phases of the other triggers of its mapping or
     * action.
     */
    readonly type: T;
}

interface InputTriggerDriver {
    getPhase(
        previousValueMagnitude: number,
        currentValueMagnitude: number,
        actionReader: InputActionReader,
    ): InputActionPhase;
}

// Mappings -------------------------------------------------------------------

/**
 * A source that a mapping accepts for an action of the given value type.
 *
 * @typeParam T - The value type of the action.
 *
 * @remarks An action of the value type `BOOLEAN` accepts a source of every value type, and every other action accepts
 * only a source of its own value type.
 */
type InputMappingSource<T extends InputActionValueType = InputActionValueType> = InputMappingSourceMap[T];

interface InputMappingSourceMap {
    [InputActionValueType.BOOLEAN]:
        | InputSource<typeof InputActionValueType.NUMBER>
        | InputSource<typeof InputActionValueType.VECTOR2>
        | InputSource<typeof InputActionValueType.VECTOR3>;
    [InputActionValueType.NUMBER]: InputSource<typeof InputActionValueType.NUMBER>;
    [InputActionValueType.VECTOR2]: InputSource<typeof InputActionValueType.VECTOR2>;
    [InputActionValueType.VECTOR3]: InputSource<typeof InputActionValueType.VECTOR3>;
}

// Actions --------------------------------------------------------------------

interface InputActionReader {
    getPhase(action: InputAction): InputActionPhase;
}

type InputActionValue<T extends InputActionValueType = InputActionValueType> = InputActionValueMap[T];

interface InputActionValueMap {
    [InputActionValueType.BOOLEAN]: boolean;
    [InputActionValueType.NUMBER]: number;
    [InputActionValueType.VECTOR2]: Vector2;
    [InputActionValueType.VECTOR3]: Vector3;
}

// Action states --------------------------------------------------------------

/**
 * A state of an action in an input system, whose class matches the value type of the action.
 *
 * @typeParam T - The value type of the action.
 */
type InputActionState<T extends InputActionValueType = InputActionValueType> = InputActionStateMap[T];

interface InputActionStateMap {
    [InputActionValueType.BOOLEAN]: InputBooleanActionState;
    [InputActionValueType.NUMBER]: InputNumberActionState;
    [InputActionValueType.VECTOR2]: InputVector2ActionState;
    [InputActionValueType.VECTOR3]: InputVector3ActionState;
}

interface InputActionStateDriver<T extends InputActionValueType = InputActionValueType> {
    setValue(value: InputActionValue<T>): void;
    resetValue(): void;
    setPhase(phase: InputActionPhase): void;
}

export type {
    InputDevice,
    InputDeviceDriver,
    InputDeviceControl,
    InputDeviceRecord,
    InputControlReader,
    InputControlReference,
    InputAxis1DSourceScheme,
    InputAxis2DSourceScheme,
    InputAxis3DSourceScheme,
    InputSource,
    InputSourceValue,
    InputSourceValueType,
    InputSourceDriver,
    InputModifier,
    InputModifierValue,
    InputModifierValueType,
    InputTrigger,
    InputTriggerDriver,
    InputMappingSource,
    InputActionReader,
    InputActionValue,
    InputActionState,
    InputActionStateDriver,
};
