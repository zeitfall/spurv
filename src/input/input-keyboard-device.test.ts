import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';

import { Vector2 } from '../math/index.ts';

import { InputSystem } from './input-system.ts';
import { InputKeyboardDevice } from './input-keyboard-device.ts';
import { getInputDeviceDriver } from './input-device-drivers.ts';
import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';

import type { InputDeviceRecord } from './types.ts';

type KeyboardDeviceRecord = InputDeviceRecord<typeof InputDeviceType.KEYBOARD>;

function createEventTarget() {
    return new EventTarget() as unknown as GlobalEventHandlers & EventTarget;
}

function createEvent(type: string, properties: Record<string, unknown>) {
    const event = new Event(type);

    for (const [name, value] of Object.entries(properties)) {
        Object.defineProperty(event, name, { value });
    }

    return event;
}

function createKeyboardEvent(type: string, properties: Record<string, unknown>) {
    return createEvent(type, {
        code: InputKeyboardDeviceKey.KEY_A,
        repeat: false,
        timeStamp: 0,
        ...properties,
    });
}

function createSubject(context: TestContext) {
    const eventTarget = createEventTarget();
    const device = new InputKeyboardDevice(eventTarget);
    const system = new InputSystem();
    const enqueueDeviceRecord = context.mock.method(system, 'enqueueDeviceRecord');
    const getRecords = () => enqueueDeviceRecord.mock.calls.map((call) => call.arguments[0]);

    system.addDevice(device);

    return { eventTarget, device, system, getRecords };
}

function getDriver(device: InputKeyboardDevice) {
    const driver = getInputDeviceDriver(device);

    assert.ok(driver !== null);

    return driver;
}

function createRecord(
    device: InputKeyboardDevice,
    control: InputKeyboardDeviceKey,
    value: number,
): KeyboardDeviceRecord {
    return { device, control, value, time: 0 };
}

describe('InputKeyboardDevice', () => {
    describe('type', () => {
        it('is the keyboard type', () => {
            const device = new InputKeyboardDevice(createEventTarget());

            assert.equal(device.type, InputDeviceType.KEYBOARD);
        });
    });

    describe('keydown event', () => {
        it('enqueues a record of value 1 for the key, timed in seconds', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createKeyboardEvent('keydown', {
                code: InputKeyboardDeviceKey.KEY_W,
                timeStamp: 1500,
            }));

            assert.deepEqual(getRecords(), [
                { device, control: InputKeyboardDeviceKey.KEY_W, value: 1, time: 1.5 },
            ]);
        });

        it('ignores a repeated keydown', (context) => {
            const { eventTarget, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createKeyboardEvent('keydown', { repeat: true }));

            assert.deepEqual(getRecords(), []);
        });
    });

    describe('keyup event', () => {
        it('enqueues a record of value 0 for the key, timed in seconds', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createKeyboardEvent('keyup', {
                code: InputKeyboardDeviceKey.KEY_W,
                timeStamp: 250,
            }));

            assert.deepEqual(getRecords(), [
                { device, control: InputKeyboardDeviceKey.KEY_W, value: 0, time: 0.25 },
            ]);
        });
    });

    describe('blur event', () => {
        it('enqueues a record of value 0 for each pressed key, timed at the blur', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createKeyboardEvent('keydown', { code: InputKeyboardDeviceKey.KEY_A }));
            eventTarget.dispatchEvent(createKeyboardEvent('keydown', { code: InputKeyboardDeviceKey.KEY_D }));
            eventTarget.dispatchEvent(createEvent('blur', { timeStamp: 2000 }));

            assert.deepEqual(getRecords().slice(2), [
                { device, control: InputKeyboardDeviceKey.KEY_A, value: 0, time: 2 },
                { device, control: InputKeyboardDeviceKey.KEY_D, value: 0, time: 2 },
            ]);
        });

        it('skips the keys that are already released', (context) => {
            const { eventTarget, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createKeyboardEvent('keydown', { code: InputKeyboardDeviceKey.KEY_A }));
            eventTarget.dispatchEvent(createKeyboardEvent('keyup', { code: InputKeyboardDeviceKey.KEY_A }));
            eventTarget.dispatchEvent(createEvent('blur', { timeStamp: 0 }));

            assert.equal(getRecords().length, 2);
        });

        it('enqueues nothing on a second blur', (context) => {
            const { eventTarget, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createKeyboardEvent('keydown', { code: InputKeyboardDeviceKey.KEY_A }));
            eventTarget.dispatchEvent(createEvent('blur', { timeStamp: 0 }));
            eventTarget.dispatchEvent(createEvent('blur', { timeStamp: 0 }));

            assert.equal(getRecords().length, 2);
        });
    });

    describe('detach()', () => {
        it('stops listening to the events once the device is removed', (context) => {
            const { eventTarget, device, system, getRecords } = createSubject(context);

            system.removeDevice(device);
            eventTarget.dispatchEvent(createKeyboardEvent('keydown', {}));

            assert.deepEqual(getRecords(), []);
        });

        it('listens to each event once after the device is added again', (context) => {
            const { eventTarget, device, system, getRecords } = createSubject(context);

            system.removeDevice(device);
            system.addDevice(device);
            eventTarget.dispatchEvent(createKeyboardEvent('keydown', {}));

            assert.equal(getRecords().length, 1);
        });

        it('forgets the pressed keys once the device is removed', (context) => {
            const { eventTarget, device, system, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createKeyboardEvent('keydown', {}));
            system.removeDevice(device);
            system.addDevice(device);
            eventTarget.dispatchEvent(createEvent('blur', { timeStamp: 0 }));

            assert.equal(getRecords().length, 1);
        });
    });

    describe('acceptRecord()', () => {
        it('accepts the first record of a key', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            const recordIsAccepted = driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));

            assert.equal(recordIsAccepted, true);
        });

        it('declines a second record of the same key before the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));

            assert.equal(driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 0)), false);
        });

        it('accepts a record of another key before the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));

            assert.equal(driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_B, 1)), true);
        });

        it('accepts a second record of the same key after the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));
            driver.purge();

            assert.equal(driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 0)), true);
        });

        it('accepts a second record of the same key after the device is added again', (context) => {
            const { device, system } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));
            system.removeDevice(device);
            system.addDevice(device);

            assert.equal(driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 0)), true);
        });
    });

    describe('getValue()', () => {
        it('returns 1 for a pressed key', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));

            assert.equal(driver.getValue(InputKeyboardDeviceKey.KEY_A), 1);
        });

        it('returns 0 for a key that was never pressed', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            assert.equal(driver.getValue(InputKeyboardDeviceKey.KEY_A), 0);
        });

        it('returns 0 for a released key', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));
            driver.purge();
            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 0));

            assert.equal(driver.getValue(InputKeyboardDeviceKey.KEY_A), 0);
        });

        it('keeps a pressed key after the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));
            driver.purge();

            assert.equal(driver.getValue(InputKeyboardDeviceKey.KEY_A), 1);
        });

        it('returns 0 for a pressed key once the device is removed', (context) => {
            const { device, system } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));
            system.removeDevice(device);

            assert.equal(driver.getValue(InputKeyboardDeviceKey.KEY_A), 0);
        });
    });

    describe('getValueMagnitude()', () => {
        it('returns 1 for a pressed key and 0 for a released one', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));

            assert.deepEqual([
                driver.getValueMagnitude(InputKeyboardDeviceKey.KEY_A),
                driver.getValueMagnitude(InputKeyboardDeviceKey.KEY_B),
            ], [1, 0]);
        });
    });

    describe('copyValueTo()', () => {
        it('writes a zero vector, because the keyboard has no two-dimensional control', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);
            const vector = new Vector2(3, 4);

            driver.acceptRecord(createRecord(device, InputKeyboardDeviceKey.KEY_A, 1));
            driver.copyValueTo(InputKeyboardDeviceKey.KEY_A, vector);

            assert.deepEqual([vector.x, vector.y], [0, 0]);
        });

        it('returns the given vector', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);
            const vector = new Vector2();

            assert.equal(driver.copyValueTo(InputKeyboardDeviceKey.KEY_A, vector), vector);
        });
    });
});
