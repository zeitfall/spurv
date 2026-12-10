import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2, Vector3 } from '../math/index.ts';

import { InputSystem } from './input-system.ts';
import { InputKeyboardDevice } from './input-keyboard-device.ts';
import { InputMouseDevice } from './input-mouse-device.ts';
import { setInputDeviceDriver } from './input-device-drivers.ts';
import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputMouseDeviceControl } from './input-mouse-device-control.ts';
import { InputAxis1DSource } from './input-axis1d-source.ts';
import { InputAxis2DSource } from './input-axis2d-source.ts';
import { InputAxis3DSource } from './input-axis3d-source.ts';
import { InputControlSource } from './input-control-source.ts';
import { InputDownTrigger } from './input-down-trigger.ts';
import { InputPressedTrigger } from './input-pressed-trigger.ts';
import { InputChordTrigger } from './input-chord-trigger.ts';
import { setInputTriggerDriver } from './input-trigger-drivers.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { InputMappingContext } from './input-mapping-context.ts';
import { InputMapping } from './input-mapping.ts';
import { InputAction } from './input-action.ts';
import { InputActionPhase } from './input-action-phase.ts';
import { InputActionValueType } from './input-action-value-type.ts';
import { InputBooleanActionState } from './input-boolean-action-state.ts';
import { InputNumberActionState } from './input-number-action-state.ts';
import { InputVector2ActionState } from './input-vector2-action-state.ts';
import { InputVector3ActionState } from './input-vector3-action-state.ts';

import type {
    InputDevice,
    InputDeviceRecord,
    InputModifier,
    InputTrigger,
    InputTriggerDriver,
} from './types.ts';

import { assertArrayClose } from '../testing/index.ts';

type KeyboardDevice = InputDevice<typeof InputDeviceType.KEYBOARD>;
type KeyboardDeviceRecord = InputDeviceRecord<typeof InputDeviceType.KEYBOARD>;
type MouseDeviceRecord = InputDeviceRecord<typeof InputDeviceType.MOUSE>;

interface DeviceStub {
    device: KeyboardDevice;
    declinedRecords: Set<KeyboardDeviceRecord>;
}

function createDeviceStub(calls: string[], name: string): DeviceStub {
    const device: KeyboardDevice = { type: InputDeviceType.KEYBOARD };
    const declinedRecords = new Set<KeyboardDeviceRecord>();

    setInputDeviceDriver(device, {
        attach: () => {
            calls.push(`${name}.attach`);
        },
        detach: () => {
            calls.push(`${name}.detach`);
        },
        purge: () => {
            calls.push(`${name}.purge`);
        },
        acceptRecord: (record) => {
            calls.push(`${name}.acceptRecord ${record.control} ${record.value}`);

            return declinedRecords.delete(record) === false;
        },
        getValue: () => 0,
        getValueMagnitude: () => 0,
        copyValueTo: (_control, vector) => vector,
    });

    return { device, declinedRecords };
}

function createRecord(device: KeyboardDevice, control: InputKeyboardDeviceKey, value: number): KeyboardDeviceRecord {
    return { device, control, value, time: 0 };
}

function createEventTarget() {
    return new EventTarget() as unknown as GlobalEventHandlers & EventTarget;
}

function createKeyReference<T extends InputKeyboardDeviceKey>(key: T) {
    return { deviceType: InputDeviceType.KEYBOARD, control: key };
}

function createMouseReference<T extends InputMouseDeviceControl>(control: T) {
    return { deviceType: InputDeviceType.MOUSE, control };
}

function createKeySource(key: InputKeyboardDeviceKey) {
    return new InputControlSource(createKeyReference(key));
}

function createMouseSource<T extends InputMouseDeviceControl>(control: T) {
    return new InputControlSource(createMouseReference(control));
}

function createInputSubject() {
    const system = new InputSystem();
    const keyboard = new InputKeyboardDevice(createEventTarget());
    const mouse = new InputMouseDevice(createEventTarget());
    const context = new InputMappingContext();

    system.addDevice(keyboard).addDevice(mouse).addMappingContext(0, context);

    return { system, keyboard, mouse, context };
}

function enqueueKeyRecord(
    system: InputSystem,
    keyboard: InputKeyboardDevice,
    key: InputKeyboardDeviceKey,
    value: number,
) {
    const record: KeyboardDeviceRecord = { device: keyboard, control: key, value, time: 0 };

    system.enqueueDeviceRecord(record);
}

function enqueueMouseRecord(
    system: InputSystem,
    mouse: InputMouseDevice,
    control: InputMouseDeviceControl,
    value: number,
) {
    const record: MouseDeviceRecord = { device: mouse, control, value, time: 0 };

    system.enqueueDeviceRecord(record);
}

function createNumberOffsetModifier(offset: number): InputModifier<typeof InputActionValueType.NUMBER> {
    return { valueType: InputActionValueType.NUMBER, apply: (value) => value + offset };
}

function createNumberScaleModifier(factor: number): InputModifier<typeof InputActionValueType.NUMBER> {
    return { valueType: InputActionValueType.NUMBER, apply: (value) => value * factor };
}

function createVector2ScaleModifier(factor: number): InputModifier<typeof InputActionValueType.VECTOR2> {
    return { valueType: InputActionValueType.VECTOR2, apply: (vector) => vector.scale(factor) };
}

function createVector3ScaleModifier(factor: number): InputModifier<typeof InputActionValueType.VECTOR3> {
    return { valueType: InputActionValueType.VECTOR3, apply: (vector) => vector.scale(factor) };
}

function createTriggerStub(type: InputTriggerType, phase: InputActionPhase): InputTrigger {
    const trigger: InputTrigger = { type };

    setInputTriggerDriver(trigger, { getPhase: () => phase });

    return trigger;
}

function createTriggerSpy(getPhase: InputTriggerDriver['getPhase']): InputTrigger {
    const trigger: InputTrigger = { type: InputTriggerType.EXPLICIT };

    setInputTriggerDriver(trigger, { getPhase });

    return trigger;
}

function createKeyMapping(action: InputAction<typeof InputActionValueType.NUMBER>, key: InputKeyboardDeviceKey) {
    return new InputMapping(action, createKeySource(key));
}

function updateKeyMapping(keyValue: number, triggers: InputTrigger[]) {
    const { system, keyboard, context } = createInputSubject();
    const action = new InputAction(InputActionValueType.NUMBER);
    const actionState = system.getActionState(action);
    const mapping = createKeyMapping(action, InputKeyboardDeviceKey.KEY_S);

    for (const trigger of triggers) {
        mapping.addTrigger(trigger);
    }

    context.addMapping(mapping);
    enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, keyValue);
    system.update();

    return actionState;
}

function createShortcutSubject() {
    const { system, keyboard, context: cameraContext } = createInputSubject();
    const editorContext = new InputMappingContext();
    const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
    const saveAction = new InputAction(InputActionValueType.BOOLEAN);
    const moveAction = new InputAction(InputActionValueType.NUMBER);

    editorContext
        .addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)))
        .addMapping(
            new InputMapping(saveAction, createKeySource(InputKeyboardDeviceKey.KEY_S))
                .addTrigger(new InputPressedTrigger())
                .addTrigger(new InputChordTrigger(modifierAction)),
        );
    cameraContext.addMapping(createKeyMapping(moveAction, InputKeyboardDeviceKey.KEY_S));
    system.addMappingContext(1, editorContext);

    return {
        system,
        keyboard,
        saveActionState: system.getActionState(saveAction),
        moveActionState: system.getActionState(moveAction),
    };
}

describe('InputSystem', () => {
    describe('addDevice()', () => {
        it('attaches the device', () => {
            const calls: string[] = [];
            const { device } = createDeviceStub(calls, 'keyboard');
            const system = new InputSystem();

            system.addDevice(device);

            assert.deepEqual(calls, ['keyboard.attach']);
        });

        it('returns this system', () => {
            const { device } = createDeviceStub([], 'keyboard');
            const system = new InputSystem();

            assert.equal(system.addDevice(device), system);
        });

        it('throws a TypeError for an object without a driver', () => {
            const device: KeyboardDevice = { type: InputDeviceType.KEYBOARD };
            const system = new InputSystem();

            assert.throws(() => system.addDevice(device), {
                name: 'TypeError',
                message: /^InputSystemDeviceRegistry\.addDevice: /,
            });
        });

        it('leaves an object without a driver unheld, so another system also throws a TypeError for it', () => {
            const device: KeyboardDevice = { type: InputDeviceType.KEYBOARD };
            const systemA = new InputSystem();
            const systemB = new InputSystem();

            assert.throws(() => systemA.addDevice(device), TypeError);

            assert.throws(() => systemB.addDevice(device), {
                name: 'TypeError',
                message: /^InputSystemDeviceRegistry\.addDevice: /,
            });
        });

        it('throws a RangeError for a device that this system holds', () => {
            const { device } = createDeviceStub([], 'keyboard');
            const system = new InputSystem();

            system.addDevice(device);

            assert.throws(() => system.addDevice(device), {
                name: 'RangeError',
                message: /^InputSystem\.addDevice: /,
            });
        });

        it('throws a RangeError for a device that another system holds', () => {
            const calls: string[] = [];
            const { device } = createDeviceStub(calls, 'keyboard');
            const systemA = new InputSystem();
            const systemB = new InputSystem();

            systemA.addDevice(device);

            assert.throws(() => systemB.addDevice(device), {
                name: 'RangeError',
                message: /^InputSystem\.addDevice: /,
            });
            assert.deepEqual(calls, ['keyboard.attach']);
        });
    });

    describe('removeDevice()', () => {
        it('detaches the device', () => {
            const calls: string[] = [];
            const { device } = createDeviceStub(calls, 'keyboard');
            const system = new InputSystem();

            system.addDevice(device);
            system.removeDevice(device);

            assert.deepEqual(calls, ['keyboard.attach', 'keyboard.detach']);
        });

        it('returns this system', () => {
            const { device } = createDeviceStub([], 'keyboard');
            const system = new InputSystem();

            system.addDevice(device);

            assert.equal(system.removeDevice(device), system);
        });

        it('throws a RangeError for a device that this system does not hold', () => {
            const { device } = createDeviceStub([], 'keyboard');
            const systemA = new InputSystem();
            const systemB = new InputSystem();

            systemA.addDevice(device);

            assert.throws(() => systemB.removeDevice(device), {
                name: 'RangeError',
                message: /^InputSystem\.removeDevice: /,
            });
        });

        it('releases the device for another system', () => {
            const calls: string[] = [];
            const { device } = createDeviceStub(calls, 'keyboard');
            const systemA = new InputSystem();
            const systemB = new InputSystem();

            systemA.addDevice(device);
            systemA.removeDevice(device);
            systemB.addDevice(device);

            assert.deepEqual(calls, ['keyboard.attach', 'keyboard.detach', 'keyboard.attach']);
        });

        it('discards the pending records of the device', () => {
            const calls: string[] = [];
            const { device } = createDeviceStub(calls, 'keyboard');
            const system = new InputSystem();

            system.addDevice(device);
            system.enqueueDeviceRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));
            system.removeDevice(device);
            system.addDevice(device);
            calls.length = 0;
            system.update();

            assert.deepEqual(calls, ['keyboard.purge']);
        });

        it('keeps the pending records of the other devices', () => {
            const calls: string[] = [];
            const { device: deviceA } = createDeviceStub(calls, 'keyboardA');
            const { device: deviceB } = createDeviceStub(calls, 'keyboardB');
            const system = new InputSystem();

            system.addDevice(deviceA);
            system.addDevice(deviceB);
            system.enqueueDeviceRecord(createRecord(deviceA, InputKeyboardDeviceKey.KEY_A, 1));
            system.enqueueDeviceRecord(createRecord(deviceB, InputKeyboardDeviceKey.KEY_B, 1));
            system.removeDevice(deviceA);
            calls.length = 0;
            system.update();

            assert.deepEqual(calls, ['keyboardB.purge', 'keyboardB.acceptRecord KeyB 1']);
        });
    });

    describe('enqueueDeviceRecord()', () => {
        it('returns this system', () => {
            const { device } = createDeviceStub([], 'keyboard');
            const system = new InputSystem();

            system.addDevice(device);

            assert.equal(system.enqueueDeviceRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1)), system);
        });

        it('throws a RangeError for a record of a device that this system does not hold', () => {
            const { device } = createDeviceStub([], 'keyboard');
            const system = new InputSystem();

            assert.throws(() => system.enqueueDeviceRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1)), {
                name: 'RangeError',
                message: /^InputSystemDeviceRegistry\.enqueueDeviceRecord: /,
            });
        });
    });

    describe('addMappingContext()', () => {
        it('returns the system', () => {
            const system = new InputSystem();

            const result = system.addMappingContext(0, new InputMappingContext());

            assert.equal(result, system);
        });

        it('rejects a context that this system already holds', () => {
            const system = new InputSystem();
            const context = new InputMappingContext();

            system.addMappingContext(0, context);

            assert.throws(() => system.addMappingContext(1, context), {
                name: 'RangeError',
                message: /^InputSystemMappingContextRegistry\.addMappingContext: /,
            });
        });

        it('rejects a priority that is not an integer', () => {
            const system = new InputSystem();

            assert.throws(() => system.addMappingContext(0.5, new InputMappingContext()), {
                name: 'RangeError',
                message: /^InputSystemMappingContextRegistry\.addMappingContext: /,
            });
        });

        it('accepts a context that was removed from this system', () => {
            const system = new InputSystem();
            const context = new InputMappingContext();

            system.addMappingContext(0, context);
            system.removeMappingContext(context);

            assert.doesNotThrow(() => system.addMappingContext(1, context));
        });

        it('accepts one context in two systems', () => {
            const systemA = new InputSystem();
            const systemB = new InputSystem();
            const context = new InputMappingContext();

            systemA.addMappingContext(0, context);

            assert.doesNotThrow(() => systemB.addMappingContext(1, context));
        });

        it('ignores a key that is held when the context is added', () => {
            const { system, keyboard } = createInputSubject();
            const addedContext = new InputMappingContext();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            addedContext.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.addMappingContext(0, addedContext);
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.IDLE, 0]);
        });

        it('keeps ignoring a held key when its context is removed and added again while the key stays held', () => {
            const { system, keyboard } = createInputSubject();
            const addedContext = new InputMappingContext();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            addedContext.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.addMappingContext(0, addedContext);
            system.update();
            system.removeMappingContext(addedContext);
            system.addMappingContext(0, addedContext);
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.IDLE, 0]);
        });

        it('passes a key that was held when the context was added once the key is released and pressed again', () => {
            const { system, keyboard } = createInputSubject();
            const addedContext = new InputMappingContext();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            addedContext.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.addMappingContext(0, addedContext);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 0);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.equal(actionState.value, 1);
        });

        it('ignores a held key only in the added context', () => {
            const { system, keyboard, context } = createInputSubject();
            const addedContext = new InputMappingContext();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S));
            addedContext.addMapping(
                createKeyMapping(new InputAction(InputActionValueType.NUMBER), InputKeyboardDeviceKey.KEY_S),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.addMappingContext(1, addedContext);
            system.update();

            assert.equal(actionState.value, 1);
        });

        it('ignores a held key in a context that is removed and added again', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.removeMappingContext(context);
            system.addMappingContext(0, context);
            system.update();

            assert.equal(actionState.value, 0);
        });

        it('keeps excluding a key from a mapping that is added back to its context while the key is held again, until the next release', () => {
            const { system, keyboard } = createInputSubject();
            const addedContext = new InputMappingContext();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);
            const mapping = createKeyMapping(action, InputKeyboardDeviceKey.KEY_S);

            addedContext.addMapping(mapping);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.addMappingContext(0, addedContext);
            system.update();
            addedContext.removeMapping(mapping);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 0);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            addedContext.addMapping(mapping);
            system.update();

            const valueAfterAddition = actionState.value;

            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 0);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            const valueAfterRelease = actionState.value;

            assert.deepEqual([valueAfterAddition, valueAfterRelease], [0, 1]);
        });
    });

    describe('removeMappingContext()', () => {
        it('returns the system', () => {
            const system = new InputSystem();
            const context = new InputMappingContext();

            system.addMappingContext(0, context);
            const result = system.removeMappingContext(context);

            assert.equal(result, system);
        });

        it('rejects a context that this system does not hold', () => {
            const system = new InputSystem();

            assert.throws(() => system.removeMappingContext(new InputMappingContext()), {
                name: 'RangeError',
                message: /^InputSystemMappingContextRegistry\.removeMappingContext: /,
            });
        });

        it('rejects a context that this system already removed', () => {
            const system = new InputSystem();
            const context = new InputMappingContext();

            system.addMappingContext(0, context);
            system.removeMappingContext(context);

            assert.throws(() => system.removeMappingContext(context), {
                name: 'RangeError',
                message: /^InputSystemMappingContextRegistry\.removeMappingContext: /,
            });
        });

        it('rejects a context that only another system holds', () => {
            const systemA = new InputSystem();
            const systemB = new InputSystem();
            const context = new InputMappingContext();

            systemA.addMappingContext(0, context);

            assert.throws(() => systemB.removeMappingContext(context), {
                name: 'RangeError',
                message: /^InputSystemMappingContextRegistry\.removeMappingContext: /,
            });
            assert.doesNotThrow(() => systemA.removeMappingContext(context));
        });
    });

    describe('update()', () => {
        it('purges every device before it passes any record', () => {
            const calls: string[] = [];
            const { device: deviceA } = createDeviceStub(calls, 'keyboardA');
            const { device: deviceB } = createDeviceStub(calls, 'keyboardB');
            const system = new InputSystem();

            system.addDevice(deviceA);
            system.addDevice(deviceB);
            system.enqueueDeviceRecord(createRecord(deviceA, InputKeyboardDeviceKey.KEY_A, 1));
            calls.length = 0;
            system.update();

            assert.deepEqual(calls, [
                'keyboardA.purge',
                'keyboardB.purge',
                'keyboardA.acceptRecord KeyA 1',
            ]);
        });

        it('passes the records to their devices in the order of their enqueueing', () => {
            const calls: string[] = [];
            const { device: deviceA } = createDeviceStub(calls, 'keyboardA');
            const { device: deviceB } = createDeviceStub(calls, 'keyboardB');
            const system = new InputSystem();

            system.addDevice(deviceA);
            system.addDevice(deviceB);
            system.enqueueDeviceRecord(createRecord(deviceB, InputKeyboardDeviceKey.KEY_B, 1));
            system.enqueueDeviceRecord(createRecord(deviceA, InputKeyboardDeviceKey.KEY_A, 1));
            system.enqueueDeviceRecord(createRecord(deviceB, InputKeyboardDeviceKey.KEY_B, 0));
            calls.length = 0;
            system.update();

            assert.deepEqual(calls.filter((call) => call.includes('acceptRecord')), [
                'keyboardB.acceptRecord KeyB 1',
                'keyboardA.acceptRecord KeyA 1',
                'keyboardB.acceptRecord KeyB 0',
            ]);
        });

        it('passes an accepted record only once', () => {
            const calls: string[] = [];
            const { device } = createDeviceStub(calls, 'keyboard');
            const system = new InputSystem();

            system.addDevice(device);
            system.enqueueDeviceRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));
            system.update();
            calls.length = 0;
            system.update();

            assert.deepEqual(calls, ['keyboard.purge']);
        });

        it('passes a declined record again in the next update, before the newer records', () => {
            const calls: string[] = [];
            const { device, declinedRecords } = createDeviceStub(calls, 'keyboard');
            const system = new InputSystem();
            const declinedRecord = createRecord(device, InputKeyboardDeviceKey.KEY_A, 0);

            system.addDevice(device);
            system.enqueueDeviceRecord(declinedRecord);
            declinedRecords.add(declinedRecord);
            system.update();
            system.enqueueDeviceRecord(createRecord(device, InputKeyboardDeviceKey.KEY_B, 1));
            calls.length = 0;
            system.update();

            assert.deepEqual(calls, [
                'keyboard.purge',
                'keyboard.acceptRecord KeyA 0',
                'keyboard.acceptRecord KeyB 1',
            ]);
        });

        it('writes the value of a key into the state of a number action', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_W)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            system.update();

            assert.equal(actionState.value, 1);
        });

        it('writes the value of a composite of keys into the state of a Vector2 action', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.VECTOR2);
            const actionState = system.getActionState(action);
            const vector = new Vector2();
            const source = new InputAxis2DSource({
                left: [createKeyReference(InputKeyboardDeviceKey.KEY_A)],
                right: [createKeyReference(InputKeyboardDeviceKey.KEY_D)],
                up: [createKeyReference(InputKeyboardDeviceKey.KEY_W)],
                down: [createKeyReference(InputKeyboardDeviceKey.KEY_S)],
            });

            context.addMapping(new InputMapping(action, source));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_D, 1);
            system.update();
            actionState.copyValueTo(vector);

            assertArrayClose(vector.writeToArray([]), [1, 1]);
        });

        it('writes the value of a composite of keys into the state of a Vector3 action', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.VECTOR3);
            const actionState = system.getActionState(action);
            const vector = new Vector3();
            const source = new InputAxis3DSource({
                left: [createKeyReference(InputKeyboardDeviceKey.KEY_A)],
                right: [createKeyReference(InputKeyboardDeviceKey.KEY_D)],
                up: [createKeyReference(InputKeyboardDeviceKey.SPACE)],
                down: [createKeyReference(InputKeyboardDeviceKey.SHIFT_LEFT)],
                backward: [createKeyReference(InputKeyboardDeviceKey.KEY_S)],
                forward: [createKeyReference(InputKeyboardDeviceKey.KEY_W)],
            });

            context.addMapping(new InputMapping(action, source));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            system.update();
            actionState.copyValueTo(vector);

            assertArrayClose(vector.writeToArray([]), [0, 0, -1]);
        });

        it('writes the motion of the mouse into the state of a Vector2 action', () => {
            const { system, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.VECTOR2);
            const actionState = system.getActionState(action);
            const vector = new Vector2();

            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_Y, -4);
            system.update();
            actionState.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [3, -4]);
        });

        it('writes true into the state of a boolean action for a negative value of its source', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);
            const source = new InputAxis1DSource({
                negative: [createKeyReference(InputKeyboardDeviceKey.KEY_Q)],
                positive: [createKeyReference(InputKeyboardDeviceKey.KEY_E)],
            });

            context.addMapping(new InputMapping(action, source));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_Q, 1);
            system.update();

            assert.equal(actionState.value, true);
        });

        it('writes true into the state of a boolean action for a nonzero vector of its source', () => {
            const { system, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, -2);
            system.update();

            assert.equal(actionState.value, true);
        });

        it('replaces the value of an earlier mapping with a value of a greater magnitude', () => {
            const { system, keyboard, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E)));
            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA_X)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_E, 1);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, -3);
            system.update();

            assert.equal(actionState.value, -3);
        });

        it('keeps the value of an earlier mapping over a value of a smaller magnitude', () => {
            const { system, keyboard, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA_X)));
            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, -3);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_E, 1);
            system.update();

            assert.equal(actionState.value, -3);
        });

        it('compares the mappings of one action across contexts', () => {
            const { system, keyboard, mouse, context } = createInputSubject();
            const otherContext = new InputMappingContext();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E)));
            otherContext.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA_X)));
            system.addMappingContext(1, otherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_E, 1);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            system.update();

            assert.equal(actionState.value, 3);
        });

        it('takes a smaller value in a later update instead of keeping a greater value of an earlier one', () => {
            const { system, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA_X)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 5);
            system.update();
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 1);
            system.update();

            assert.equal(actionState.value, 1);
        });

        it('returns the state of a number action to zero once its source yields zero', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_W)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 0);
            system.update();

            assert.equal(actionState.value, 0);
        });

        it('returns the state of a Vector2 action to the zero vector once the motion of the mouse stops', () => {
            const { system, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.VECTOR2);
            const actionState = system.getActionState(action);
            const vector = new Vector2(7, 8);

            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            system.update();
            system.update();
            actionState.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0]);
        });

        it('returns the state of a boolean action to false once its source yields zero', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 0);
            system.update();

            assert.equal(actionState.value, false);
        });

        it('resets the state of an action whose mapping is removed while its key is held', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);
            const mapping = new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_W));

            context.addMapping(mapping);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            system.update();
            context.removeMapping(mapping);
            system.update();

            assert.equal(actionState.value, 0);
        });

        it('resets the state of an action whose context is removed while its key is held', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_W)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            system.update();
            system.removeMappingContext(context);
            system.update();

            assert.equal(actionState.value, 0);
        });

        it('leaves the state of an action that no mapping feeds at its initial value', () => {
            const { system, keyboard, context } = createInputSubject();
            const mappedAction = new InputAction(InputActionValueType.NUMBER);
            const unmappedAction = new InputAction(InputActionValueType.NUMBER);
            const unmappedActionState = system.getActionState(unmappedAction);

            context.addMapping(new InputMapping(mappedAction, createKeySource(InputKeyboardDeviceKey.KEY_W)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            system.update();

            assert.equal(unmappedActionState.value, 0);
        });
        it('reports started only in the update in which the key is pressed', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();

            const pressedUpdate = [actionState.phase, actionState.started];

            system.update();

            assert.deepEqual([pressedUpdate, [actionState.phase, actionState.started]], [
                [InputActionPhase.TRIGGERED, true],
                [InputActionPhase.TRIGGERED, false],
            ]);
        });

        it('keeps the phase TRIGGERED without started while the key stays held', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);
            const heldUpdates = [];

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();

            for (let i = 1; i < 4; i++) {
                system.update();
                heldUpdates.push([actionState.phase, actionState.started, actionState.completed]);
            }

            assert.deepEqual(heldUpdates, [
                [InputActionPhase.TRIGGERED, false, false],
                [InputActionPhase.TRIGGERED, false, false],
                [InputActionPhase.TRIGGERED, false, false],
            ]);
        });

        it('reports completed only in the update in which the key is released', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 0);
            system.update();

            const releasedUpdate = [actionState.phase, actionState.completed];

            system.update();

            assert.deepEqual([releasedUpdate, [actionState.phase, actionState.completed]], [
                [InputActionPhase.IDLE, true],
                [InputActionPhase.IDLE, false],
            ]);
        });

        it('reports completed once the mapping of a held key is removed', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);
            const mapping = new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE));

            context.addMapping(mapping);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();
            context.removeMapping(mapping);
            system.update();

            const removalUpdate = [actionState.phase, actionState.completed];

            system.update();

            assert.deepEqual([removalUpdate, [actionState.phase, actionState.completed]], [
                [InputActionPhase.IDLE, true],
                [InputActionPhase.IDLE, false],
            ]);
        });

        it('reports completed once the context of a held key is removed', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);

            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();
            system.removeMappingContext(context);
            system.update();

            const removalUpdate = [actionState.phase, actionState.completed];

            system.update();

            assert.deepEqual([removalUpdate, [actionState.phase, actionState.completed]], [
                [InputActionPhase.IDLE, true],
                [InputActionPhase.IDLE, false],
            ]);
        });

        it('gives the state of every type of action a phase and its transitions', () => {
            const { system, keyboard, context } = createInputSubject();
            const keyReference = createKeyReference(InputKeyboardDeviceKey.KEY_W);
            const booleanAction = new InputAction(InputActionValueType.BOOLEAN);
            const numberAction = new InputAction(InputActionValueType.NUMBER);
            const vector2Action = new InputAction(InputActionValueType.VECTOR2);
            const vector3Action = new InputAction(InputActionValueType.VECTOR3);
            const actionStates = [
                system.getActionState(booleanAction),
                system.getActionState(numberAction),
                system.getActionState(vector2Action),
                system.getActionState(vector3Action),
            ];

            context.addMapping(new InputMapping(booleanAction, new InputControlSource(keyReference)));
            context.addMapping(new InputMapping(numberAction, new InputControlSource(keyReference)));
            context.addMapping(new InputMapping(vector2Action, new InputAxis2DSource({
                left: [],
                right: [],
                up: [keyReference],
                down: [],
            })));
            context.addMapping(new InputMapping(vector3Action, new InputAxis3DSource({
                left: [],
                right: [],
                up: [],
                down: [],
                backward: [],
                forward: [keyReference],
            })));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            system.update();

            assert.deepEqual(actionStates.map((actionState) => [actionState.phase, actionState.started]), [
                [InputActionPhase.TRIGGERED, true],
                [InputActionPhase.TRIGGERED, true],
                [InputActionPhase.TRIGGERED, true],
                [InputActionPhase.TRIGGERED, true],
            ]);
        });

        it('applies the modifiers of a mapping to the value of its source', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);
            const mapping = new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E));

            context.addMapping(mapping.addModifier(createNumberScaleModifier(3)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_E, 1);
            system.update();

            assert.equal(actionState.value, 3);
        });

        it('applies the modifiers of a mapping in the order of their addition', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);
            const mapping = new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E));

            mapping.addModifier(createNumberOffsetModifier(1)).addModifier(createNumberScaleModifier(2));
            context.addMapping(mapping);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_E, 1);
            system.update();

            assert.equal(actionState.value, 4);
        });

        it('compares the mappings of one action by their values after the modifiers of the mappings', () => {
            const { system, keyboard, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);
            const mouseMapping = new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA_X));

            context.addMapping(mouseMapping.addModifier(createNumberScaleModifier(0.01)));
            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 30);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_E, 1);
            system.update();

            assert.equal(actionState.value, 1);
        });

        it('applies the modifiers of a mapping of a boolean action before the comparison with zero', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);
            const mapping = new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E));

            context.addMapping(mapping.addModifier(createNumberScaleModifier(0)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_E, 1);
            system.update();

            assert.deepEqual([actionState.value, actionState.phase], [false, InputActionPhase.IDLE]);
        });

        it('applies the modifiers of an action once to the prevailing value of its mappings', () => {
            const { system, keyboard, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            action.addModifier(createNumberOffsetModifier(10));
            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E)));
            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA_X)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_E, 1);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, -3);
            system.update();

            assert.equal(actionState.value, 7);
        });

        it('applies the modifiers of an action anew in every update', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            action.addModifier(createNumberOffsetModifier(1));
            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_E, 1);
            system.update();
            system.update();

            assert.equal(actionState.value, 2);
        });

        it('does not apply the modifiers of an action that is not triggered', () => {
            const { system, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            action.addModifier(createNumberOffsetModifier(5));
            context.addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_E)));
            system.update();

            assert.deepEqual([actionState.value, actionState.phase], [0, InputActionPhase.IDLE]);
        });

        it('applies the modifiers of a Vector2 action to its value', () => {
            const { system, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.VECTOR2);
            const actionState = system.getActionState(action);
            const vector = new Vector2();

            action.addModifier(createVector2ScaleModifier(2));
            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_Y, -4);
            system.update();
            actionState.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [6, -8]);
        });

        it('applies the modifiers of a Vector3 action to its value', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.VECTOR3);
            const actionState = system.getActionState(action);
            const vector = new Vector3();
            const source = new InputAxis3DSource({
                left: [],
                right: [],
                up: [],
                down: [],
                backward: [],
                forward: [createKeyReference(InputKeyboardDeviceKey.KEY_W)],
            });

            action.addModifier(createVector3ScaleModifier(2));
            context.addMapping(new InputMapping(action, source));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            system.update();
            actionState.copyValueTo(vector);

            assertArrayClose(vector.writeToArray([]), [0, 0, -2]);
        });

        it('reads the vector that it passes to a modifier of a mapping rather than the returned one', () => {
            const { system, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.VECTOR2);
            const actionState = system.getActionState(action);
            const vector = new Vector2();
            const mapping = new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA));
            const modifier: InputModifier<typeof InputActionValueType.VECTOR2> = {
                valueType: InputActionValueType.VECTOR2,
                apply: (receivedVector) => {
                    receivedVector.set(1, 2);

                    return new Vector2(5, 6);
                },
            };

            context.addMapping(mapping.addModifier(modifier));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            system.update();
            actionState.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [1, 2]);
        });

        it('reads the vector that it passes to a modifier of an action rather than the returned one', () => {
            const { system, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.VECTOR2);
            const actionState = system.getActionState(action);
            const vector = new Vector2();
            const modifier: InputModifier<typeof InputActionValueType.VECTOR2> = {
                valueType: InputActionValueType.VECTOR2,
                apply: (receivedVector) => {
                    receivedVector.set(1, 2);

                    return new Vector2(5, 6);
                },
            };

            action.addModifier(modifier);
            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            system.update();
            actionState.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [1, 2]);
        });

        it('passes a modifier of an action no vector that the state holds', () => {
            const { system, mouse, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.VECTOR2);
            const actionState = system.getActionState(action);
            const vector = new Vector2();
            let keptVector = new Vector2();
            const modifier: InputModifier<typeof InputActionValueType.VECTOR2> = {
                valueType: InputActionValueType.VECTOR2,
                apply: (receivedVector) => {
                    keptVector = receivedVector;

                    return receivedVector;
                },
            };

            action.addModifier(modifier);
            context.addMapping(new InputMapping(action, createMouseSource(InputMouseDeviceControl.DELTA)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_Y, -4);
            system.update();
            keptVector.set(100, 100);
            actionState.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [3, -4]);
        });

        it('triggers a mapping with a down trigger while its key is held', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(
                createKeyMapping(action, InputKeyboardDeviceKey.KEY_S)
                    .addTrigger(new InputDownTrigger()),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            const heldUpdate = [actionState.phase, actionState.value];

            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 0);
            system.update();

            assert.deepEqual([heldUpdate, [actionState.phase, actionState.value]], [
                [InputActionPhase.TRIGGERED, 1],
                [InputActionPhase.IDLE, 0],
            ]);
        });

        it('triggers a mapping with a pressed trigger only in the update in which its key is pressed', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);
            const phases = [];

            context.addMapping(
                new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE))
                    .addTrigger(new InputPressedTrigger()),
            );

            for (const keyValue of [1, 1, 0, 1]) {
                enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, keyValue);
                system.update();
                phases.push(actionState.phase);
            }

            assert.deepEqual(phases, [
                InputActionPhase.TRIGGERED,
                InputActionPhase.IDLE,
                InputActionPhase.IDLE,
                InputActionPhase.TRIGGERED,
            ]);
        });

        it('triggers a mapping with a pressed trigger for a key that is pressed and released between two updates', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);

            context.addMapping(
                new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE))
                    .addTrigger(new InputPressedTrigger()),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 0);
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.TRIGGERED, true]);
        });

        it('triggers a mapping with a pressed trigger for a key that is pressed again after its context is added again', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);

            context.addMapping(
                new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE))
                    .addTrigger(new InputPressedTrigger()),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();
            system.removeMappingContext(context);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 0);
            system.update();
            system.addMappingContext(0, context);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();

            assert.equal(actionState.phase, InputActionPhase.TRIGGERED);
        });

        it('triggers a mapping with a pressed trigger for a key that is pressed again after the mapping is added again', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);
            const mapping = new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE));

            mapping.addTrigger(new InputPressedTrigger());
            context.addMapping(mapping);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();
            context.removeMapping(mapping);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 0);
            system.update();
            context.addMapping(mapping);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();

            assert.equal(actionState.phase, InputActionPhase.TRIGGERED);
        });

        it('triggers a mapping with a chord once its key is pressed while the other action is triggered', () => {
            const { system, keyboard, context } = createInputSubject();
            const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveActionState = system.getActionState(saveAction);
            const phases = [];

            context
                .addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)))
                .addMapping(
                    new InputMapping(saveAction, createKeySource(InputKeyboardDeviceKey.KEY_S))
                        .addTrigger(new InputChordTrigger(modifierAction)),
                );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            system.update();
            system.update();
            phases.push(saveActionState.phase);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            phases.push(saveActionState.phase);

            assert.deepEqual(phases, [InputActionPhase.ONGOING, InputActionPhase.TRIGGERED]);
        });

        it('keeps a mapping with a chord idle while the other action is idle, even if its key is held', () => {
            const { system, keyboard, context } = createInputSubject();
            const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveActionState = system.getActionState(saveAction);

            context
                .addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)))
                .addMapping(
                    new InputMapping(saveAction, createKeySource(InputKeyboardDeviceKey.KEY_S))
                        .addTrigger(new InputChordTrigger(modifierAction)),
                );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.update();

            assert.deepEqual([saveActionState.phase, saveActionState.value], [InputActionPhase.IDLE, false]);
        });

        it('triggers a mapping with a chord when its key and the key of the other action are pressed in the same update', () => {
            const { system, keyboard, context } = createInputSubject();
            const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveActionState = system.getActionState(saveAction);
            const saveMapping = new InputMapping(saveAction, createKeySource(InputKeyboardDeviceKey.KEY_S));

            saveMapping.addTrigger(new InputPressedTrigger()).addTrigger(new InputChordTrigger(modifierAction));
            context
                .addMapping(saveMapping)
                .addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([saveActionState.phase, saveActionState.started], [InputActionPhase.TRIGGERED, true]);
        });

        it('keeps the value of a mapping whose chord evaluates another action with a vector value', () => {
            const { system, mouse, context } = createInputSubject();
            const scrollAction = new InputAction(InputActionValueType.VECTOR2);
            const orbitAction = new InputAction(InputActionValueType.VECTOR2);
            const orbitActionState = system.getActionState(orbitAction);
            const orbitValue = new Vector2();

            context
                .addMapping(
                    new InputMapping(orbitAction, createMouseSource(InputMouseDeviceControl.DELTA))
                        .addTrigger(new InputChordTrigger(scrollAction)),
                )
                .addMapping(new InputMapping(scrollAction, createMouseSource(InputMouseDeviceControl.WHEEL)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_Y, -4);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.WHEEL_Y, 1);
            system.update();
            orbitActionState.copyValueTo(orbitValue);

            assert.deepEqual(
                [orbitActionState.phase, orbitValue.writeToArray([])],
                [InputActionPhase.TRIGGERED, [3, -4]],
            );
        });

        it('keeps the value of an action whose chord evaluates another action with a vector value', () => {
            const { system, mouse, context } = createInputSubject();
            const scrollAction = new InputAction(InputActionValueType.VECTOR2);
            const orbitAction = new InputAction(InputActionValueType.VECTOR2);
            const orbitActionState = system.getActionState(orbitAction);
            const orbitValue = new Vector2();

            orbitAction.addTrigger(new InputChordTrigger(scrollAction));
            context
                .addMapping(new InputMapping(orbitAction, createMouseSource(InputMouseDeviceControl.DELTA)))
                .addMapping(new InputMapping(scrollAction, createMouseSource(InputMouseDeviceControl.WHEEL)));
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_Y, -4);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.WHEEL_Y, 1);
            system.update();
            orbitActionState.copyValueTo(orbitValue);

            assert.deepEqual(
                [orbitActionState.phase, orbitValue.writeToArray([])],
                [InputActionPhase.TRIGGERED, [3, -4]],
            );
        });

        it('gives a trigger that follows a chord the magnitudes of its own mapping', () => {
            const { system, keyboard, context } = createInputSubject();
            const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveMapping = new InputMapping(saveAction, createKeySource(InputKeyboardDeviceKey.KEY_S));
            const readings: number[][] = [];
            const trigger = createTriggerSpy((previousValueMagnitude, currentValueMagnitude) => {
                readings.push([previousValueMagnitude, currentValueMagnitude]);

                return InputActionPhase.IDLE;
            });

            saveMapping.addTrigger(new InputChordTrigger(modifierAction)).addTrigger(trigger);
            context
                .addMapping(saveMapping)
                .addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual(readings, [[0, 0], [0, 1]]);
        });

        it('evaluates actions whose chords refer to each other without an error', () => {
            const { system, keyboard, context } = createInputSubject();
            const actionA = new InputAction(InputActionValueType.BOOLEAN);
            const actionB = new InputAction(InputActionValueType.BOOLEAN);
            const actionAState = system.getActionState(actionA);
            const actionBState = system.getActionState(actionB);

            context
                .addMapping(
                    new InputMapping(actionA, createKeySource(InputKeyboardDeviceKey.KEY_A))
                        .addTrigger(new InputChordTrigger(actionB)),
                )
                .addMapping(
                    new InputMapping(actionB, createKeySource(InputKeyboardDeviceKey.KEY_B))
                        .addTrigger(new InputChordTrigger(actionA)),
                );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_A, 1);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_B, 1);
            system.update();
            system.update();

            assert.deepEqual([actionAState.phase, actionBState.phase], [InputActionPhase.IDLE, InputActionPhase.IDLE]);
        });

        it('triggers an action one update late when a cycle of chords requests it during the evaluation of its own mapping', () => {
            const { system, keyboard, context } = createInputSubject();
            const actionA = new InputAction(InputActionValueType.BOOLEAN);
            const actionB = new InputAction(InputActionValueType.BOOLEAN);
            const actionAState = system.getActionState(actionA);
            const phases = [];

            context
                .addMapping(
                    new InputMapping(actionA, createKeySource(InputKeyboardDeviceKey.KEY_A))
                        .addTrigger(new InputChordTrigger(actionB)),
                )
                .addMapping(new InputMapping(actionB, createKeySource(InputKeyboardDeviceKey.KEY_X)))
                .addMapping(
                    new InputMapping(actionB, createKeySource(InputKeyboardDeviceKey.KEY_B))
                        .addTrigger(new InputChordTrigger(actionA)),
                );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_A, 1);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_X, 1);
            system.update();
            phases.push(actionAState.phase);
            system.update();
            phases.push(actionAState.phase);

            assert.deepEqual(phases, [InputActionPhase.IDLE, InputActionPhase.TRIGGERED]);
        });

        it('triggers an action with a pressed trigger once while any of its mappings stays held', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);
            const phases = [];

            action.addTrigger(new InputPressedTrigger());
            context
                .addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.SPACE)))
                .addMapping(new InputMapping(action, createKeySource(InputKeyboardDeviceKey.ENTER)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SPACE, 1);
            system.update();
            phases.push(actionState.phase);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.ENTER, 1);
            system.update();
            phases.push(actionState.phase);

            assert.deepEqual(phases, [InputActionPhase.TRIGGERED, InputActionPhase.IDLE]);
        });

        it('evaluates the triggers of an action with the value after the modifiers of the action', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            action.addModifier(createNumberScaleModifier(0)).addTrigger(new InputDownTrigger());
            context.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.equal(actionState.phase, InputActionPhase.IDLE);
        });

        it('gives an action with triggers the phase of its triggers rather than that of its mappings', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            action.addTrigger(createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.ONGOING));
            context.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.ONGOING, 0]);
        });

        it('returns an action with a down trigger to IDLE once its key is released', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            action.addTrigger(new InputDownTrigger());
            context.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 0);
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.IDLE, 0]);
        });

        it('gives an action with triggers the phase of its triggers while its mappings are ongoing', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            action.addTrigger(new InputDownTrigger());
            context.addMapping(
                createKeyMapping(action, InputKeyboardDeviceKey.KEY_S)
                    .addTrigger(createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.ONGOING)),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.IDLE, 0]);
        });

        it('gives an action with a chord the phase ONGOING while its mappings are idle and the other action is triggered', () => {
            const { system, keyboard, context } = createInputSubject();
            const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            action.addTrigger(new InputChordTrigger(modifierAction));
            context
                .addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S))
                .addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.SHIFT_LEFT)));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.SHIFT_LEFT, 1);
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.ONGOING, 0]);
        });

        it('passes the triggers of an action the magnitudes of the previous and the current value of the action', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const readings: number[][] = [];

            action.addTrigger(createTriggerSpy((previousValueMagnitude, currentValueMagnitude) => {
                readings.push([previousValueMagnitude, currentValueMagnitude]);

                return InputActionPhase.IDLE;
            }));
            context.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.update();

            assert.deepEqual(readings, [[0, 1], [1, 1]]);
        });

        it('keeps a mapping idle while one of its blockers is triggered', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.TRIGGERED),
                createTriggerStub(InputTriggerType.BLOCKER, InputActionPhase.TRIGGERED),
            ]);

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.IDLE, 0]);
        });

        it('ignores a blocker that is ongoing', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.TRIGGERED),
                createTriggerStub(InputTriggerType.BLOCKER, InputActionPhase.ONGOING),
            ]);

            assert.equal(actionState.phase, InputActionPhase.TRIGGERED);
        });

        it('keeps a mapping idle while one of its implicit triggers is idle, even if its explicit trigger is triggered', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.TRIGGERED),
                createTriggerStub(InputTriggerType.IMPLICIT, InputActionPhase.IDLE),
            ]);

            assert.equal(actionState.phase, InputActionPhase.IDLE);
        });

        it('triggers a mapping whose only triggers are blockers while its value is not zero', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.BLOCKER, InputActionPhase.IDLE),
            ]);

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.TRIGGERED, 1]);
        });

        it('keeps a mapping whose only triggers are blockers idle while its value is zero', () => {
            const actionState = updateKeyMapping(0, [
                createTriggerStub(InputTriggerType.BLOCKER, InputActionPhase.IDLE),
            ]);

            assert.equal(actionState.phase, InputActionPhase.IDLE);
        });

        it('triggers a mapping without explicit triggers while its implicit triggers are all triggered and its value is not zero', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.IMPLICIT, InputActionPhase.TRIGGERED),
                createTriggerStub(InputTriggerType.IMPLICIT, InputActionPhase.TRIGGERED),
            ]);

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.TRIGGERED, 1]);
        });

        it('gives a mapping without explicit triggers the phase ONGOING while its implicit triggers are all triggered and its value is zero', () => {
            const actionState = updateKeyMapping(0, [
                createTriggerStub(InputTriggerType.IMPLICIT, InputActionPhase.TRIGGERED),
            ]);

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.ONGOING, 0]);
        });

        it('gives a mapping the phase ONGOING while its implicit trigger is triggered and its explicit trigger is idle', () => {
            const actionState = updateKeyMapping(0, [
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.IDLE),
                createTriggerStub(InputTriggerType.IMPLICIT, InputActionPhase.TRIGGERED),
            ]);

            assert.equal(actionState.phase, InputActionPhase.ONGOING);
        });

        it('triggers a mapping once one of its explicit triggers is triggered', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.IDLE),
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.TRIGGERED),
            ]);

            assert.equal(actionState.phase, InputActionPhase.TRIGGERED);
        });

        it('gives a mapping the phase ONGOING while one of its explicit triggers is ongoing', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.IDLE),
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.ONGOING),
            ]);

            assert.equal(actionState.phase, InputActionPhase.ONGOING);
        });

        it('gives a mapping the phase ONGOING while one of its implicit triggers is ongoing, even if its explicit trigger is triggered', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.TRIGGERED),
                createTriggerStub(InputTriggerType.IMPLICIT, InputActionPhase.ONGOING),
            ]);

            assert.equal(actionState.phase, InputActionPhase.ONGOING);
        });

        it('keeps a mapping idle while all of its explicit triggers are idle, even if its value is not zero', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.IDLE),
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.IDLE),
            ]);

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.IDLE, 0]);
        });

        it('triggers an action when one of its mappings is ongoing and another is triggered', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context
                .addMapping(
                    createKeyMapping(action, InputKeyboardDeviceKey.KEY_A)
                        .addTrigger(createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.ONGOING)),
                )
                .addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_B));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_B, 1);
            system.update();

            assert.equal(actionState.phase, InputActionPhase.TRIGGERED);
        });

        it('gives an action the phase ONGOING when one of its mappings is ongoing and the others are idle', () => {
            const { system, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context
                .addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_A))
                .addMapping(
                    createKeyMapping(action, InputKeyboardDeviceKey.KEY_B)
                        .addTrigger(createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.ONGOING)),
                );
            system.update();

            assert.equal(actionState.phase, InputActionPhase.ONGOING);
        });

        it('takes the value of an action only from its triggered mappings', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);
            const ongoingMapping = createKeyMapping(action, InputKeyboardDeviceKey.KEY_A);

            ongoingMapping
                .addModifier(createNumberScaleModifier(2))
                .addTrigger(createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.ONGOING));
            context.addMapping(ongoingMapping).addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_B));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_A, 1);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_B, 1);
            system.update();

            assert.equal(actionState.value, 1);
        });

        it('returns the value of an action to its initial value once the action passes from TRIGGERED to ONGOING', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);
            let triggerPhase: InputActionPhase = InputActionPhase.TRIGGERED;

            context.addMapping(
                createKeyMapping(action, InputKeyboardDeviceKey.KEY_S)
                    .addTrigger(createTriggerSpy(() => triggerPhase)),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            const triggeredUpdate = [actionState.phase, actionState.value];

            triggerPhase = InputActionPhase.ONGOING;
            system.update();

            assert.deepEqual([triggeredUpdate, [actionState.phase, actionState.value]], [
                [InputActionPhase.TRIGGERED, 1],
                [InputActionPhase.ONGOING, 0],
            ]);
        });

        it('keeps a boolean action false while its triggered mapping yields zero', () => {
            const { system, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const actionState = system.getActionState(action);

            context.addMapping(
                new InputMapping(action, createKeySource(InputKeyboardDeviceKey.KEY_S))
                    .addTrigger(createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.TRIGGERED)),
            );
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.TRIGGERED, false]);
        });

        it('returns the value of an action to its initial value once its triggered mapping yields zero', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            context.addMapping(
                createKeyMapping(action, InputKeyboardDeviceKey.KEY_S)
                    .addTrigger(createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.TRIGGERED)),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 0);
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.TRIGGERED, 0]);
        });

        it('does not apply the modifiers of an ongoing action', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);

            action.addModifier(createNumberOffsetModifier(5));
            context.addMapping(
                createKeyMapping(action, InputKeyboardDeviceKey.KEY_S)
                    .addTrigger(createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.ONGOING)),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([actionState.phase, actionState.value], [InputActionPhase.ONGOING, 0]);
        });

        it('reports started once an action leaves IDLE for ONGOING', () => {
            const actionState = updateKeyMapping(1, [
                createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.ONGOING),
            ]);

            assert.deepEqual([actionState.phase, actionState.started], [InputActionPhase.ONGOING, true]);
        });

        it('reports canceled once an ongoing action returns to IDLE', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const actionState = system.getActionState(action);
            let triggerPhase: InputActionPhase = InputActionPhase.ONGOING;

            context.addMapping(
                createKeyMapping(action, InputKeyboardDeviceKey.KEY_S)
                    .addTrigger(createTriggerSpy(() => triggerPhase)),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            triggerPhase = InputActionPhase.IDLE;
            system.update();

            assert.deepEqual(
                [actionState.phase, actionState.canceled, actionState.completed],
                [InputActionPhase.IDLE, true, false],
            );
        });

        it('passes the triggers the magnitudes of the previous and the current value of their mapping', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const readings: number[][] = [];
            const trigger = createTriggerSpy((previousValueMagnitude, currentValueMagnitude) => {
                readings.push([previousValueMagnitude, currentValueMagnitude]);

                return InputActionPhase.IDLE;
            });

            context.addMapping(createKeyMapping(action, InputKeyboardDeviceKey.KEY_S).addTrigger(trigger));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 0);
            system.update();

            assert.deepEqual(readings, [[0, 1], [1, 1], [1, 0]]);
        });

        it('passes the triggers the magnitude of the value after the modifiers of their mapping', () => {
            const { system, keyboard, context } = createInputSubject();
            const action = new InputAction(InputActionValueType.NUMBER);
            const readings: number[] = [];
            const trigger = createTriggerSpy((_previousValueMagnitude, currentValueMagnitude) => {
                readings.push(currentValueMagnitude);

                return InputActionPhase.IDLE;
            });

            context.addMapping(
                createKeyMapping(action, InputKeyboardDeviceKey.KEY_S)
                    .addModifier(createNumberScaleModifier(-2))
                    .addTrigger(trigger),
            );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual(readings, [2]);
        });

        it('keeps the previous magnitude of each mapping of a shared trigger apart', () => {
            const { system, keyboard, context } = createInputSubject();
            const readings: number[][] = [];
            const trigger = createTriggerSpy((previousValueMagnitude, currentValueMagnitude) => {
                readings.push([previousValueMagnitude, currentValueMagnitude]);

                return InputActionPhase.IDLE;
            });

            context
                .addMapping(
                    createKeyMapping(new InputAction(InputActionValueType.NUMBER), InputKeyboardDeviceKey.KEY_A)
                        .addTrigger(trigger),
                )
                .addMapping(
                    createKeyMapping(new InputAction(InputActionValueType.NUMBER), InputKeyboardDeviceKey.KEY_B)
                        .addTrigger(trigger),
                );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_A, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_B, 1);
            system.update();

            assert.deepEqual(readings, [[0, 1], [0, 0], [1, 1], [0, 1]]);
        });

        it('passes the triggers the phase of another action', () => {
            const { system, keyboard, context } = createInputSubject();
            const otherAction = new InputAction(InputActionValueType.NUMBER);
            const readings: InputActionPhase[] = [];
            const trigger = createTriggerSpy((_previousValueMagnitude, _currentValueMagnitude, actionReader) => {
                readings.push(actionReader.getPhase(otherAction));

                return InputActionPhase.IDLE;
            });

            context
                .addMapping(createKeyMapping(otherAction, InputKeyboardDeviceKey.KEY_A))
                .addMapping(
                    createKeyMapping(new InputAction(InputActionValueType.NUMBER), InputKeyboardDeviceKey.KEY_S)
                        .addTrigger(trigger),
                );
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_A, 1);
            system.update();
            system.update();

            assert.equal(readings[1], InputActionPhase.TRIGGERED);
        });

        it('withholds a key from a context of a lower priority while a mapping of a higher priority is triggered', () => {
            const { system, keyboard, context } = createInputSubject();
            const higherContext = new InputMappingContext();
            const higherAction = new InputAction(InputActionValueType.NUMBER);
            const lowerAction = new InputAction(InputActionValueType.NUMBER);
            const higherActionState = system.getActionState(higherAction);
            const lowerActionState = system.getActionState(lowerAction);

            higherContext.addMapping(createKeyMapping(higherAction, InputKeyboardDeviceKey.KEY_S));
            context.addMapping(createKeyMapping(lowerAction, InputKeyboardDeviceKey.KEY_S));
            system.addMappingContext(1, higherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([higherActionState.value, lowerActionState.value], [1, 0]);
        });

        it('withholds a key from a context of a lower priority while a mapping of a higher priority is ongoing', () => {
            const { system, keyboard, context } = createInputSubject();
            const higherContext = new InputMappingContext();
            const lowerAction = new InputAction(InputActionValueType.NUMBER);
            const lowerActionState = system.getActionState(lowerAction);

            higherContext.addMapping(
                createKeyMapping(new InputAction(InputActionValueType.NUMBER), InputKeyboardDeviceKey.KEY_S)
                    .addTrigger(createTriggerStub(InputTriggerType.EXPLICIT, InputActionPhase.ONGOING)),
            );
            context.addMapping(createKeyMapping(lowerAction, InputKeyboardDeviceKey.KEY_S));
            system.addMappingContext(1, higherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.equal(lowerActionState.value, 0);
        });

        it('withholds the motion of the mouse from a context of a lower priority', () => {
            const { system, mouse, context } = createInputSubject();
            const higherContext = new InputMappingContext();
            const lowerAction = new InputAction(InputActionValueType.VECTOR2);
            const lowerActionState = system.getActionState(lowerAction);
            const vector = new Vector2();

            higherContext.addMapping(
                new InputMapping(
                    new InputAction(InputActionValueType.VECTOR2),
                    createMouseSource(InputMouseDeviceControl.DELTA),
                ),
            );
            context.addMapping(new InputMapping(lowerAction, createMouseSource(InputMouseDeviceControl.DELTA)));
            system.addMappingContext(1, higherContext);
            enqueueMouseRecord(system, mouse, InputMouseDeviceControl.DELTA_X, 3);
            system.update();
            lowerActionState.copyValueTo(vector);

            assert.deepEqual(vector.writeToArray([]), [0, 0]);
        });

        it('passes a key to a context of a lower priority while the mapping of a higher priority stays idle', () => {
            const { system, keyboard, saveActionState, moveActionState } = createShortcutSubject();

            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([saveActionState.phase, moveActionState.value], [InputActionPhase.IDLE, 1]);
        });

        it('withholds the key of a chord from a context of a lower priority', () => {
            const { system, keyboard, saveActionState, moveActionState } = createShortcutSubject();

            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([saveActionState.phase, moveActionState.value], [InputActionPhase.TRIGGERED, 0]);
        });

        it('keeps withholding a claimed key while it stays held after the claiming mapping returns to IDLE', () => {
            const { system, keyboard, saveActionState, moveActionState } = createShortcutSubject();

            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 0);
            system.update();

            assert.deepEqual([saveActionState.phase, moveActionState.value], [InputActionPhase.IDLE, 0]);
        });

        it('passes a claimed key to a context of a lower priority once the key is released and pressed again', () => {
            const { system, keyboard, moveActionState } = createShortcutSubject();

            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 0);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 0);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.equal(moveActionState.value, 1);
        });

        it('claims a key of a composite that is pressed after the mapping has left IDLE', () => {
            const { system, keyboard, context } = createInputSubject();
            const higherContext = new InputMappingContext();
            const lowerAction = new InputAction(InputActionValueType.NUMBER);
            const lowerActionState = system.getActionState(lowerAction);

            higherContext.addMapping(
                new InputMapping(new InputAction(InputActionValueType.VECTOR2), new InputAxis2DSource({
                    left: [],
                    right: [createKeyReference(InputKeyboardDeviceKey.KEY_D)],
                    up: [createKeyReference(InputKeyboardDeviceKey.KEY_W)],
                    down: [],
                })),
            );
            context.addMapping(createKeyMapping(lowerAction, InputKeyboardDeviceKey.KEY_D));
            system.addMappingContext(1, higherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_W, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_D, 1);
            system.update();

            assert.equal(lowerActionState.value, 0);
        });

        it('passes a key that a context of a lower priority has claimed to a context of a higher priority', () => {
            const { system, keyboard, context } = createInputSubject();
            const higherContext = new InputMappingContext();
            const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
            const higherAction = new InputAction(InputActionValueType.NUMBER);
            const higherActionState = system.getActionState(higherAction);

            higherContext
                .addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)))
                .addMapping(
                    createKeyMapping(higherAction, InputKeyboardDeviceKey.KEY_S)
                        .addTrigger(new InputChordTrigger(modifierAction)),
                );
            context.addMapping(
                createKeyMapping(new InputAction(InputActionValueType.NUMBER), InputKeyboardDeviceKey.KEY_S),
            );
            system.addMappingContext(1, higherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            system.update();

            assert.deepEqual([higherActionState.phase, higherActionState.value], [InputActionPhase.TRIGGERED, 1]);
        });

        it('withholds a key from a context of a lower priority that has claimed it once a higher context claims it', () => {
            const { system, keyboard, context } = createInputSubject();
            const higherContext = new InputMappingContext();
            const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
            const lowerAction = new InputAction(InputActionValueType.NUMBER);
            const lowerActionState = system.getActionState(lowerAction);

            higherContext
                .addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)))
                .addMapping(
                    createKeyMapping(new InputAction(InputActionValueType.NUMBER), InputKeyboardDeviceKey.KEY_S)
                        .addTrigger(new InputChordTrigger(modifierAction)),
                );
            context.addMapping(createKeyMapping(lowerAction, InputKeyboardDeviceKey.KEY_S));
            system.addMappingContext(1, higherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            system.update();

            assert.equal(lowerActionState.value, 0);
        });

        it('keeps the claim of a removed context until the key is released', () => {
            const { system, keyboard, context } = createInputSubject();
            const higherContext = new InputMappingContext();
            const lowerAction = new InputAction(InputActionValueType.NUMBER);
            const lowerActionState = system.getActionState(lowerAction);

            higherContext.addMapping(
                createKeyMapping(new InputAction(InputActionValueType.NUMBER), InputKeyboardDeviceKey.KEY_S),
            );
            context.addMapping(createKeyMapping(lowerAction, InputKeyboardDeviceKey.KEY_S));
            system.addMappingContext(1, higherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();
            system.removeMappingContext(higherContext);
            system.update();

            assert.equal(lowerActionState.value, 0);
        });

        it('does not withhold a key between contexts of equal priority', () => {
            const { system, keyboard, context } = createInputSubject();
            const otherContext = new InputMappingContext();
            const actionA = new InputAction(InputActionValueType.NUMBER);
            const actionB = new InputAction(InputActionValueType.NUMBER);
            const actionAState = system.getActionState(actionA);
            const actionBState = system.getActionState(actionB);

            context.addMapping(createKeyMapping(actionA, InputKeyboardDeviceKey.KEY_S));
            otherContext.addMapping(createKeyMapping(actionB, InputKeyboardDeviceKey.KEY_S));
            system.addMappingContext(0, otherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([actionAState.value, actionBState.value], [1, 1]);
        });

        it('does not withhold a key between the mappings of one context', () => {
            const { system, keyboard, context } = createInputSubject();
            const actionA = new InputAction(InputActionValueType.NUMBER);
            const actionB = new InputAction(InputActionValueType.NUMBER);
            const actionAState = system.getActionState(actionA);
            const actionBState = system.getActionState(actionB);

            context
                .addMapping(createKeyMapping(actionA, InputKeyboardDeviceKey.KEY_S))
                .addMapping(createKeyMapping(actionB, InputKeyboardDeviceKey.KEY_S));
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([actionAState.value, actionBState.value], [1, 1]);
        });

        it('triggers a chord whose action is mapped in a context of a lower priority when both keys are pressed in one update', () => {
            const { system, keyboard, context } = createInputSubject();
            const higherContext = new InputMappingContext();
            const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveActionState = system.getActionState(saveAction);

            higherContext.addMapping(
                new InputMapping(saveAction, createKeySource(InputKeyboardDeviceKey.KEY_S))
                    .addTrigger(new InputPressedTrigger())
                    .addTrigger(new InputChordTrigger(modifierAction)),
            );
            context.addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)));
            system.addMappingContext(1, higherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.KEY_S, 1);
            system.update();

            assert.deepEqual([saveActionState.phase, saveActionState.started], [InputActionPhase.TRIGGERED, true]);
        });

        it('reports the start of an action that a chord evaluates before the loop of the actions reaches it', () => {
            const { system, keyboard, context } = createInputSubject();
            const higherContext = new InputMappingContext();
            const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
            const saveAction = new InputAction(InputActionValueType.BOOLEAN);
            const modifierActionState = system.getActionState(modifierAction);

            higherContext.addMapping(
                new InputMapping(saveAction, createKeySource(InputKeyboardDeviceKey.KEY_S))
                    .addTrigger(new InputChordTrigger(modifierAction)),
            );
            context.addMapping(new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)));
            system.addMappingContext(1, higherContext);
            enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
            system.update();

            assert.deepEqual(
                [modifierActionState.phase, modifierActionState.started],
                [InputActionPhase.TRIGGERED, true],
            );
        });

        const vetoCases = [
            ['a triggered blocker', InputTriggerType.BLOCKER, InputActionPhase.TRIGGERED],
            ['an idle implicit trigger', InputTriggerType.IMPLICIT, InputActionPhase.IDLE],
        ] as const;

        for (const [vetoName, vetoType, vetoPhase] of vetoCases) {
            it(`evaluates the action of a chord that follows ${vetoName} before a context of a lower priority claims its key`, () => {
                const { system, keyboard, context } = createInputSubject();
                const middleContext = new InputMappingContext();
                const higherContext = new InputMappingContext();
                const modifierAction = new InputAction(InputActionValueType.BOOLEAN);
                const middleAction = new InputAction(InputActionValueType.BOOLEAN);
                const vetoedAction = new InputAction(InputActionValueType.BOOLEAN);
                const modifierActionState = system.getActionState(modifierAction);

                higherContext.addMapping(
                    new InputMapping(vetoedAction, createKeySource(InputKeyboardDeviceKey.KEY_S))
                        .addTrigger(createTriggerStub(vetoType, vetoPhase))
                        .addTrigger(new InputChordTrigger(modifierAction)),
                );
                middleContext.addMapping(
                    new InputMapping(middleAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)),
                );
                context.addMapping(
                    new InputMapping(modifierAction, createKeySource(InputKeyboardDeviceKey.CONTROL_LEFT)),
                );
                system.addMappingContext(2, higherContext).addMappingContext(1, middleContext);
                enqueueKeyRecord(system, keyboard, InputKeyboardDeviceKey.CONTROL_LEFT, 1);
                system.update();

                assert.equal(modifierActionState.phase, InputActionPhase.TRIGGERED);
            });
        }
    });

    describe('getActionState()', () => {
        const cases = [
            [InputActionValueType.BOOLEAN, InputBooleanActionState],
            [InputActionValueType.NUMBER, InputNumberActionState],
            [InputActionValueType.VECTOR2, InputVector2ActionState],
            [InputActionValueType.VECTOR3, InputVector3ActionState],
        ] as const;

        for (const [valueType, actionStateConstructor] of cases) {
            it(`creates the state of the ${valueType} action`, () => {
                const system = new InputSystem();

                const actionState = system.getActionState(new InputAction(valueType));

                assert.ok(actionState instanceof actionStateConstructor);
            });
        }

        it('returns the same state for the same action', () => {
            const system = new InputSystem();
            const action = new InputAction(InputActionValueType.BOOLEAN);

            assert.equal(system.getActionState(action), system.getActionState(action));
        });

        it('returns distinct states for distinct actions', () => {
            const system = new InputSystem();
            const actionA = new InputAction(InputActionValueType.BOOLEAN);
            const actionB = new InputAction(InputActionValueType.BOOLEAN);

            assert.notEqual(system.getActionState(actionA), system.getActionState(actionB));
        });

        it('returns distinct states for the same action in distinct systems', () => {
            const systemA = new InputSystem();
            const systemB = new InputSystem();
            const action = new InputAction(InputActionValueType.BOOLEAN);

            assert.notEqual(systemA.getActionState(action), systemB.getActionState(action));
        });
    });

    describe('destroy()', () => {
        it('detaches every device', () => {
            const calls: string[] = [];
            const { device: deviceA } = createDeviceStub(calls, 'keyboardA');
            const { device: deviceB } = createDeviceStub(calls, 'keyboardB');
            const system = new InputSystem();

            system.addDevice(deviceA);
            system.addDevice(deviceB);
            calls.length = 0;
            system.destroy();

            assert.deepEqual(calls, ['keyboardA.detach', 'keyboardB.detach']);
        });

        it('releases every device for another system', () => {
            const calls: string[] = [];
            const { device: deviceA } = createDeviceStub(calls, 'keyboardA');
            const { device: deviceB } = createDeviceStub(calls, 'keyboardB');
            const systemA = new InputSystem();
            const systemB = new InputSystem();

            systemA.addDevice(deviceA);
            systemA.addDevice(deviceB);
            systemA.destroy();
            calls.length = 0;
            systemB.addDevice(deviceA);
            systemB.addDevice(deviceB);

            assert.deepEqual(calls, ['keyboardA.attach', 'keyboardB.attach']);
        });

        it('discards the pending records', () => {
            const calls: string[] = [];
            const { device } = createDeviceStub(calls, 'keyboard');
            const system = new InputSystem();

            system.addDevice(device);
            system.enqueueDeviceRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));
            system.destroy();
            system.addDevice(device);
            calls.length = 0;
            system.update();

            assert.deepEqual(calls, ['keyboard.purge']);
        });

        it('detaches nothing on a second call', () => {
            const calls: string[] = [];
            const { device } = createDeviceStub(calls, 'keyboard');
            const system = new InputSystem();

            system.addDevice(device);
            system.destroy();
            calls.length = 0;
            system.destroy();

            assert.deepEqual(calls, []);
        });
    });
});
