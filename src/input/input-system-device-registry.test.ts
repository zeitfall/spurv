import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from '../math/index.ts';

import { InputSystemDeviceRegistry } from './input-system-device-registry.ts';
import { setInputDeviceDriver } from './input-device-drivers.ts';
import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputMouseDeviceControl } from './input-mouse-device-control.ts';

import type { InputDevice, InputDeviceRecord } from './types.ts';

type KeyboardDevice = InputDevice<typeof InputDeviceType.KEYBOARD>;
type MouseDevice = InputDevice<typeof InputDeviceType.MOUSE>;
type KeyboardDeviceRecord = InputDeviceRecord<typeof InputDeviceType.KEYBOARD>;

interface DeviceStub {
    declinedRecords: Set<InputDeviceRecord>;
    value: number;
    valueMagnitude: number;
    vector: Vector2;
}

function createDeviceStub(device: InputDevice, calls: string[], name: string) {
    const stub: DeviceStub = {
        declinedRecords: new Set(),
        value: 0,
        valueMagnitude: 0,
        vector: new Vector2(),
    };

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

            return stub.declinedRecords.delete(record) === false;
        },
        getValue: () => stub.value,
        getValueMagnitude: () => stub.valueMagnitude,
        copyValueTo: (_control, vector) => vector.copy(stub.vector),
    });

    return stub;
}

function createKeyboard(): KeyboardDevice {
    return { type: InputDeviceType.KEYBOARD };
}

function createMouse(): MouseDevice {
    return { type: InputDeviceType.MOUSE };
}

function createKeyRecord(device: KeyboardDevice, key: InputKeyboardDeviceKey, value: number): KeyboardDeviceRecord {
    return { device, control: key, value, time: 0 };
}

function createKeyReference(key: InputKeyboardDeviceKey) {
    return { deviceType: InputDeviceType.KEYBOARD, control: key };
}

function createMouseReference(control: InputMouseDeviceControl) {
    return { deviceType: InputDeviceType.MOUSE, control };
}

describe('InputSystemDeviceRegistry', () => {
    describe('addDevice()', () => {
        it('attaches the device', () => {
            const calls: string[] = [];
            const keyboard = createKeyboard();
            const registry = new InputSystemDeviceRegistry();

            createDeviceStub(keyboard, calls, 'keyboard');
            registry.addDevice(keyboard);

            assert.deepEqual(calls, ['keyboard.attach']);
        });

        it('throws a TypeError for an object without a driver', () => {
            const registry = new InputSystemDeviceRegistry();

            assert.throws(() => registry.addDevice(createKeyboard()), {
                name: 'TypeError',
                message: /^InputSystemDeviceRegistry\.addDevice: /,
            });
        });
    });

    describe('removeDevice()', () => {
        it('detaches the device', () => {
            const calls: string[] = [];
            const keyboard = createKeyboard();
            const registry = new InputSystemDeviceRegistry();

            createDeviceStub(keyboard, calls, 'keyboard');
            registry.addDevice(keyboard);
            registry.removeDevice(keyboard);

            assert.deepEqual(calls, ['keyboard.attach', 'keyboard.detach']);
        });

        it('discards the pending records of the device and keeps those of the other devices', () => {
            const calls: string[] = [];
            const keyboardA = createKeyboard();
            const keyboardB = createKeyboard();
            const registry = new InputSystemDeviceRegistry();

            createDeviceStub(keyboardA, calls, 'keyboardA');
            createDeviceStub(keyboardB, calls, 'keyboardB');
            registry.addDevice(keyboardA);
            registry.addDevice(keyboardB);
            registry.enqueueDeviceRecord(createKeyRecord(keyboardA, InputKeyboardDeviceKey.KEY_A, 1));
            registry.enqueueDeviceRecord(createKeyRecord(keyboardB, InputKeyboardDeviceKey.KEY_B, 1));
            registry.removeDevice(keyboardA);
            calls.length = 0;
            registry.update();

            assert.deepEqual(calls, ['keyboardB.purge', 'keyboardB.acceptRecord KeyB 1']);
        });

        it('throws a RangeError for a device that the registry does not hold', () => {
            const keyboard = createKeyboard();
            const registry = new InputSystemDeviceRegistry();

            createDeviceStub(keyboard, [], 'keyboard');

            assert.throws(() => registry.removeDevice(keyboard), {
                name: 'RangeError',
                message: /^InputSystemDeviceRegistry\.removeDevice: /,
            });
        });
    });

    describe('devices()', () => {
        it('iterates the held devices in the order of their addition', () => {
            const keyboardA = createKeyboard();
            const mouse = createMouse();
            const keyboardB = createKeyboard();
            const registry = new InputSystemDeviceRegistry();

            createDeviceStub(keyboardA, [], 'keyboardA');
            createDeviceStub(mouse, [], 'mouse');
            createDeviceStub(keyboardB, [], 'keyboardB');
            registry.addDevice(keyboardA);
            registry.addDevice(mouse);
            registry.addDevice(keyboardB);
            registry.removeDevice(mouse);

            assert.deepEqual([...registry.devices()], [keyboardA, keyboardB]);
        });

        it('lets every device be removed during the iteration', () => {
            const calls: string[] = [];
            const keyboard = createKeyboard();
            const mouse = createMouse();
            const registry = new InputSystemDeviceRegistry();

            createDeviceStub(keyboard, calls, 'keyboard');
            createDeviceStub(mouse, calls, 'mouse');
            registry.addDevice(keyboard);
            registry.addDevice(mouse);
            calls.length = 0;

            for (const device of registry.devices()) {
                registry.removeDevice(device);
            }

            assert.deepEqual(calls, ['keyboard.detach', 'mouse.detach']);
            assert.deepEqual([...registry.devices()], []);
        });
    });

    describe('enqueueDeviceRecord()', () => {
        it('throws a RangeError for a record of a device that the registry does not hold', () => {
            const keyboard = createKeyboard();
            const registry = new InputSystemDeviceRegistry();

            const record = createKeyRecord(keyboard, InputKeyboardDeviceKey.KEY_A, 1);

            createDeviceStub(keyboard, [], 'keyboard');

            assert.throws(() => registry.enqueueDeviceRecord(record), {
                name: 'RangeError',
                message: /^InputSystemDeviceRegistry\.enqueueDeviceRecord: /,
            });
        });
    });

    describe('getControlValue()', () => {
        it('returns zero without a device of the kind of the reference', () => {
            const mouse = createMouse();
            const registry = new InputSystemDeviceRegistry();
            const mouseStub = createDeviceStub(mouse, [], 'mouse');

            mouseStub.value = 1;
            registry.addDevice(mouse);

            assert.equal(registry.getControlValue(createKeyReference(InputKeyboardDeviceKey.KEY_A)), 0);
        });

        it('returns the value of the greatest magnitude among the devices of the kind, whatever its sign', () => {
            const keyboardA = createKeyboard();
            const keyboardB = createKeyboard();
            const registry = new InputSystemDeviceRegistry();
            const keyboardAStub = createDeviceStub(keyboardA, [], 'keyboardA');
            const keyboardBStub = createDeviceStub(keyboardB, [], 'keyboardB');

            keyboardAStub.value = 0.5;
            keyboardBStub.value = -0.75;
            registry.addDevice(keyboardA);
            registry.addDevice(keyboardB);

            assert.equal(registry.getControlValue(createKeyReference(InputKeyboardDeviceKey.KEY_A)), -0.75);
        });

        it('returns the value of the device added first among values of equal magnitude', () => {
            const keyboardA = createKeyboard();
            const keyboardB = createKeyboard();
            const registry = new InputSystemDeviceRegistry();
            const keyboardAStub = createDeviceStub(keyboardA, [], 'keyboardA');
            const keyboardBStub = createDeviceStub(keyboardB, [], 'keyboardB');

            keyboardAStub.value = 0.5;
            keyboardBStub.value = -0.5;
            registry.addDevice(keyboardA);
            registry.addDevice(keyboardB);

            assert.equal(registry.getControlValue(createKeyReference(InputKeyboardDeviceKey.KEY_A)), 0.5);
        });
    });

    describe('getControlValueMagnitude()', () => {
        it('returns the magnitude that the driver of the device reports', () => {
            const mouse = createMouse();
            const registry = new InputSystemDeviceRegistry();
            const mouseStub = createDeviceStub(mouse, [], 'mouse');

            mouseStub.valueMagnitude = 5;
            registry.addDevice(mouse);

            assert.equal(registry.getControlValueMagnitude(createMouseReference(InputMouseDeviceControl.DELTA)), 5);
        });

        it('returns the largest magnitude among the devices of the type of the control', () => {
            const mouseA = createMouse();
            const mouseB = createMouse();
            const registry = new InputSystemDeviceRegistry();
            const mouseAStub = createDeviceStub(mouseA, [], 'mouseA');
            const mouseBStub = createDeviceStub(mouseB, [], 'mouseB');

            mouseAStub.valueMagnitude = 1;
            mouseBStub.valueMagnitude = 2;
            registry.addDevice(mouseA);
            registry.addDevice(mouseB);

            assert.equal(registry.getControlValueMagnitude(createMouseReference(InputMouseDeviceControl.DELTA)), 2);
        });

        it('ignores the devices of another type', () => {
            const keyboard = createKeyboard();
            const registry = new InputSystemDeviceRegistry();
            const keyboardStub = createDeviceStub(keyboard, [], 'keyboard');

            keyboardStub.valueMagnitude = 1;
            registry.addDevice(keyboard);

            assert.equal(registry.getControlValueMagnitude(createMouseReference(InputMouseDeviceControl.LEFT_BUTTON)), 0);
        });

        it('returns 0 when the registry holds no device', () => {
            const registry = new InputSystemDeviceRegistry();

            assert.equal(registry.getControlValueMagnitude(createKeyReference(InputKeyboardDeviceKey.KEY_A)), 0);
        });
    });

    describe('copyControlValueTo()', () => {
        it('copies the vector of the greatest length among the devices of the kind and returns the given vector', () => {
            const mouseA = createMouse();
            const mouseB = createMouse();
            const registry = new InputSystemDeviceRegistry();
            const mouseAStub = createDeviceStub(mouseA, [], 'mouseA');
            const mouseBStub = createDeviceStub(mouseB, [], 'mouseB');
            const vector = new Vector2();

            mouseAStub.vector.set(1, 0);
            mouseBStub.vector.set(0, -2);
            registry.addDevice(mouseA);
            registry.addDevice(mouseB);
            const result = registry.copyControlValueTo(createMouseReference(InputMouseDeviceControl.DELTA), vector);

            assert.equal(result, vector);
            assert.deepEqual([vector.x, vector.y], [0, -2]);
        });

        it('copies a zero vector without a device of the kind of the reference', () => {
            const keyboard = createKeyboard();
            const registry = new InputSystemDeviceRegistry();
            const vector = new Vector2(3, 4);

            createDeviceStub(keyboard, [], 'keyboard');
            registry.addDevice(keyboard);
            registry.copyControlValueTo(createMouseReference(InputMouseDeviceControl.DELTA), vector);

            assert.deepEqual([vector.x, vector.y], [0, 0]);
        });

        it('copies the vector of the device added first among vectors of equal length', () => {
            const mouseA = createMouse();
            const mouseB = createMouse();
            const registry = new InputSystemDeviceRegistry();
            const mouseAStub = createDeviceStub(mouseA, [], 'mouseA');
            const mouseBStub = createDeviceStub(mouseB, [], 'mouseB');
            const vector = new Vector2();

            mouseAStub.vector.set(1, 0);
            mouseBStub.vector.set(0, 1);
            registry.addDevice(mouseA);
            registry.addDevice(mouseB);
            registry.copyControlValueTo(createMouseReference(InputMouseDeviceControl.DELTA), vector);

            assert.deepEqual([vector.x, vector.y], [1, 0]);
        });
    });

    describe('update()', () => {
        it('purges every device before it applies the records', () => {
            const calls: string[] = [];
            const keyboard = createKeyboard();
            const mouse = createMouse();
            const registry = new InputSystemDeviceRegistry();

            createDeviceStub(keyboard, calls, 'keyboard');
            createDeviceStub(mouse, calls, 'mouse');
            registry.addDevice(keyboard);
            registry.addDevice(mouse);
            registry.enqueueDeviceRecord(createKeyRecord(keyboard, InputKeyboardDeviceKey.KEY_A, 1));
            calls.length = 0;
            registry.update();

            assert.deepEqual(calls, ['keyboard.purge', 'mouse.purge', 'keyboard.acceptRecord KeyA 1']);
        });

        it('applies the records in the order of their enqueueing across devices', () => {
            const calls: string[] = [];
            const keyboardA = createKeyboard();
            const keyboardB = createKeyboard();
            const registry = new InputSystemDeviceRegistry();

            createDeviceStub(keyboardA, calls, 'keyboardA');
            createDeviceStub(keyboardB, calls, 'keyboardB');
            registry.addDevice(keyboardA);
            registry.addDevice(keyboardB);
            registry.enqueueDeviceRecord(createKeyRecord(keyboardB, InputKeyboardDeviceKey.KEY_B, 1));
            registry.enqueueDeviceRecord(createKeyRecord(keyboardA, InputKeyboardDeviceKey.KEY_A, 1));
            registry.enqueueDeviceRecord(createKeyRecord(keyboardB, InputKeyboardDeviceKey.KEY_B, 0));
            calls.length = 0;
            registry.update();

            assert.deepEqual(calls, [
                'keyboardA.purge',
                'keyboardB.purge',
                'keyboardB.acceptRecord KeyB 1',
                'keyboardA.acceptRecord KeyA 1',
                'keyboardB.acceptRecord KeyB 0',
            ]);
        });

        it('keeps a declined record for the next update and applies it once', () => {
            const calls: string[] = [];
            const keyboard = createKeyboard();
            const registry = new InputSystemDeviceRegistry();
            const keyboardStub = createDeviceStub(keyboard, calls, 'keyboard');
            const pressRecord = createKeyRecord(keyboard, InputKeyboardDeviceKey.KEY_A, 1);
            const releaseRecord = createKeyRecord(keyboard, InputKeyboardDeviceKey.KEY_A, 0);

            registry.addDevice(keyboard);
            registry.enqueueDeviceRecord(pressRecord);
            registry.enqueueDeviceRecord(releaseRecord);
            keyboardStub.declinedRecords.add(releaseRecord);
            registry.update();
            calls.length = 0;
            registry.update();
            registry.update();

            assert.deepEqual(calls, ['keyboard.purge', 'keyboard.acceptRecord KeyA 0', 'keyboard.purge']);
        });

        it('keeps the declined records in their order and ahead of the records enqueued after the update', () => {
            const calls: string[] = [];
            const keyboard = createKeyboard();
            const registry = new InputSystemDeviceRegistry();
            const keyboardStub = createDeviceStub(keyboard, calls, 'keyboard');
            const keyAPressRecord = createKeyRecord(keyboard, InputKeyboardDeviceKey.KEY_A, 1);
            const keyBPressRecord = createKeyRecord(keyboard, InputKeyboardDeviceKey.KEY_B, 1);
            const keyCPressRecord = createKeyRecord(keyboard, InputKeyboardDeviceKey.KEY_C, 1);
            const keyDPressRecord = createKeyRecord(keyboard, InputKeyboardDeviceKey.KEY_D, 1);

            registry.addDevice(keyboard);
            registry.enqueueDeviceRecord(keyAPressRecord);
            registry.enqueueDeviceRecord(keyBPressRecord);
            registry.enqueueDeviceRecord(keyCPressRecord);
            keyboardStub.declinedRecords.add(keyBPressRecord);
            keyboardStub.declinedRecords.add(keyCPressRecord);
            registry.update();
            registry.enqueueDeviceRecord(keyDPressRecord);
            calls.length = 0;
            registry.update();

            assert.deepEqual(calls, [
                'keyboard.purge',
                'keyboard.acceptRecord KeyB 1',
                'keyboard.acceptRecord KeyC 1',
                'keyboard.acceptRecord KeyD 1',
            ]);
        });
    });
});
