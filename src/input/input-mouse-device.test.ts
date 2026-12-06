import assert from 'node:assert/strict';
import {
    after,
    before,
    describe,
    it,
    type TestContext,
} from 'node:test';

import { Vector2 } from '../math/index.ts';

import { InputSystem } from './input-system.ts';
import { InputMouseDevice } from './input-mouse-device.ts';
import { getInputDeviceDriver } from './input-device-drivers.ts';
import { InputDeviceType } from './input-device-type.ts';
import { InputMouseDeviceControl } from './input-mouse-device-control.ts';

import type { InputDeviceRecord } from './types.ts';

import { assertClose } from '../testing/index.ts';

type MouseDeviceRecord = InputDeviceRecord<typeof InputDeviceType.MOUSE>;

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

function createMouseEvent(type: string, properties: Record<string, unknown>) {
    return createEvent(type, {
        button: 0,
        buttons: 0,
        movementX: 0,
        movementY: 0,
        timeStamp: 0,
        ...properties,
    });
}

function createWheelEvent(properties: Record<string, unknown>) {
    return createEvent('wheel', {
        button: 0,
        buttons: 0,
        deltaMode: 0,
        deltaX: 0,
        deltaY: 0,
        timeStamp: 0,
        ...properties,
    });
}

function createSubject(context: TestContext) {
    const eventTarget = createEventTarget();
    const device = new InputMouseDevice(eventTarget);
    const system = new InputSystem();
    const enqueueDeviceRecord = context.mock.method(system, 'enqueueDeviceRecord');
    const getRecords = () => enqueueDeviceRecord.mock.calls.map((call) => call.arguments[0]);

    system.addDevice(device);

    return { eventTarget, device, system, getRecords };
}

function getDriver(device: InputMouseDevice) {
    const driver = getInputDeviceDriver(device);

    assert.ok(driver !== null);

    return driver;
}

function createRecord(device: InputMouseDevice, control: InputMouseDeviceControl, value: number): MouseDeviceRecord {
    return { device, control, value, time: 0 };
}

describe('InputMouseDevice', () => {
    before(() => {
        Object.defineProperty(globalThis, 'WheelEvent', {
            configurable: true,
            value: Object.freeze({ DOM_DELTA_PIXEL: 0, DOM_DELTA_LINE: 1, DOM_DELTA_PAGE: 2 }),
        });
    });

    after(() => {
        Reflect.deleteProperty(globalThis, 'WheelEvent');
    });

    describe('type', () => {
        it('is the mouse type', () => {
            const device = new InputMouseDevice(createEventTarget());

            assert.equal(device.type, InputDeviceType.MOUSE);
        });
    });

    describe('mousedown event', () => {
        const cases = [
            [0, 1, InputMouseDeviceControl.LEFT_BUTTON],
            [1, 4, InputMouseDeviceControl.MIDDLE_BUTTON],
            [2, 2, InputMouseDeviceControl.RIGHT_BUTTON],
            [3, 8, InputMouseDeviceControl.BACK_BUTTON],
            [4, 16, InputMouseDeviceControl.FORWARD_BUTTON],
        ] as const;

        for (const [button, buttons, control] of cases) {
            it(`enqueues a record of value 1 for ${control}, timed in seconds`, (context) => {
                const { eventTarget, device, getRecords } = createSubject(context);

                eventTarget.dispatchEvent(createMouseEvent('mousedown', { button, buttons, timeStamp: 1500 }));

                assert.deepEqual(getRecords(), [{ device, control, value: 1, time: 1.5 }]);
            });
        }

        it('reads the buttons in the order left, right, middle, back, and forward', (context) => {
            const { eventTarget, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 4, buttons: 31 }));

            assert.deepEqual(getRecords().map((record) => record.control), [
                InputMouseDeviceControl.LEFT_BUTTON,
                InputMouseDeviceControl.RIGHT_BUTTON,
                InputMouseDeviceControl.MIDDLE_BUTTON,
                InputMouseDeviceControl.BACK_BUTTON,
                InputMouseDeviceControl.FORWARD_BUTTON,
            ]);
        });

        it('enqueues nothing for a button that is already pressed', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 0, buttons: 1 }));
            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 2, buttons: 3 }));

            assert.deepEqual(getRecords(), [
                { device, control: InputMouseDeviceControl.LEFT_BUTTON, value: 1, time: 0 },
                { device, control: InputMouseDeviceControl.RIGHT_BUTTON, value: 1, time: 0 },
            ]);
        });
    });

    describe('mouseup event', () => {
        it('enqueues a record of value 0 for the released button, timed in seconds', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 0, buttons: 1 }));
            eventTarget.dispatchEvent(createMouseEvent('mouseup', { button: 0, buttons: 0, timeStamp: 250 }));

            assert.deepEqual(getRecords().slice(1), [
                { device, control: InputMouseDeviceControl.LEFT_BUTTON, value: 0, time: 0.25 },
            ]);
        });

        it('enqueues nothing for the buttons that stay pressed', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 0, buttons: 1 }));
            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 2, buttons: 3 }));
            eventTarget.dispatchEvent(createMouseEvent('mouseup', { button: 0, buttons: 2 }));

            assert.deepEqual(getRecords().slice(2), [
                { device, control: InputMouseDeviceControl.LEFT_BUTTON, value: 0, time: 0 },
            ]);
        });
    });

    describe('mousemove event', () => {
        it('enqueues the motion along X as is', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousemove', { movementX: 5, timeStamp: 1000 }));

            assert.deepEqual(getRecords(), [
                { device, control: InputMouseDeviceControl.DELTA_X, value: 5, time: 1 },
            ]);
        });

        it('enqueues the motion along Y with its sign flipped to point up', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousemove', { movementY: 3 }));

            assert.deepEqual(getRecords(), [
                { device, control: InputMouseDeviceControl.DELTA_Y, value: -3, time: 0 },
            ]);
        });

        it('enqueues nothing for a zero motion', (context) => {
            const { eventTarget, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousemove', {}));

            assert.deepEqual(getRecords(), []);
        });

        it('releases a button that was released outside the event target', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 0, buttons: 1 }));
            eventTarget.dispatchEvent(createMouseEvent('mousemove', { buttons: 0 }));

            assert.deepEqual(getRecords().slice(1), [
                { device, control: InputMouseDeviceControl.LEFT_BUTTON, value: 0, time: 0 },
            ]);
        });

        it('presses a button that was pressed outside the event target', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousemove', { buttons: 1 }));

            assert.deepEqual(getRecords(), [
                { device, control: InputMouseDeviceControl.LEFT_BUTTON, value: 1, time: 0 },
            ]);
        });
    });

    describe('wheel event', () => {
        const cases = [
            ['pixels', 0, 1],
            ['lines', 1, 32],
            ['pages', 2, 768],
        ] as const;

        for (const [unit, deltaMode, size] of cases) {
            it(`converts a delta in ${unit} to pixels, with the sign of Y flipped to point up`, (context) => {
                const { eventTarget, device, getRecords } = createSubject(context);

                eventTarget.dispatchEvent(createWheelEvent({ deltaMode, deltaX: 2, deltaY: 3, timeStamp: 500 }));

                assert.deepEqual(getRecords(), [
                    { device, control: InputMouseDeviceControl.WHEEL_X, value: 2 * size, time: 0.5 },
                    { device, control: InputMouseDeviceControl.WHEEL_Y, value: -3 * size, time: 0.5 },
                ]);
            });
        }

        it('enqueues nothing for a zero delta', (context) => {
            const { eventTarget, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createWheelEvent({}));

            assert.deepEqual(getRecords(), []);
        });
    });

    describe('blur event', () => {
        it('enqueues a record of value 0 for each pressed button, timed at the blur', (context) => {
            const { eventTarget, device, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 0, buttons: 1 }));
            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 2, buttons: 3 }));
            eventTarget.dispatchEvent(createEvent('blur', { timeStamp: 2000 }));

            assert.deepEqual(getRecords().slice(2), [
                { device, control: InputMouseDeviceControl.LEFT_BUTTON, value: 0, time: 2 },
                { device, control: InputMouseDeviceControl.RIGHT_BUTTON, value: 0, time: 2 },
            ]);
        });

        it('enqueues nothing on a second blur', (context) => {
            const { eventTarget, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 0, buttons: 1 }));
            eventTarget.dispatchEvent(createEvent('blur', { timeStamp: 0 }));
            eventTarget.dispatchEvent(createEvent('blur', { timeStamp: 0 }));

            assert.equal(getRecords().length, 2);
        });
    });

    describe('detach()', () => {
        it('stops listening to the events once the device is removed', (context) => {
            const { eventTarget, device, system, getRecords } = createSubject(context);

            system.removeDevice(device);
            eventTarget.dispatchEvent(createMouseEvent('mousemove', { movementX: 1 }));

            assert.deepEqual(getRecords(), []);
        });

        it('listens to each event once after the device is added again', (context) => {
            const { eventTarget, device, system, getRecords } = createSubject(context);

            system.removeDevice(device);
            system.addDevice(device);
            eventTarget.dispatchEvent(createMouseEvent('mousemove', { movementX: 1 }));

            assert.equal(getRecords().length, 1);
        });

        it('forgets the pressed buttons once the device is removed', (context) => {
            const { eventTarget, device, system, getRecords } = createSubject(context);

            eventTarget.dispatchEvent(createMouseEvent('mousedown', { button: 0, buttons: 1 }));
            system.removeDevice(device);
            system.addDevice(device);
            eventTarget.dispatchEvent(createEvent('blur', { timeStamp: 0 }));

            assert.equal(getRecords().length, 1);
        });
    });

    describe('acceptRecord()', () => {
        it('accepts the first record of a button', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            const recordIsAccepted = driver.acceptRecord(createRecord(device, InputMouseDeviceControl.LEFT_BUTTON, 1));

            assert.equal(recordIsAccepted, true);
        });

        it('declines a second record of the same button before the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.LEFT_BUTTON, 1));

            assert.equal(driver.acceptRecord(createRecord(device, InputMouseDeviceControl.LEFT_BUTTON, 0)), false);
        });

        it('accepts a record of another button before the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.LEFT_BUTTON, 1));

            assert.equal(driver.acceptRecord(createRecord(device, InputMouseDeviceControl.RIGHT_BUTTON, 1)), true);
        });

        it('accepts a second record of the same button after the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.LEFT_BUTTON, 1));
            driver.purge();

            assert.equal(driver.acceptRecord(createRecord(device, InputMouseDeviceControl.LEFT_BUTTON, 0)), true);
        });

        it('accepts every record of a relative control', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);
            const relativeControls = [
                InputMouseDeviceControl.DELTA_X,
                InputMouseDeviceControl.DELTA_Y,
                InputMouseDeviceControl.WHEEL_X,
                InputMouseDeviceControl.WHEEL_Y,
            ];

            const recordsAreAccepted = relativeControls.flatMap((control) => [
                driver.acceptRecord(createRecord(device, control, 1)),
                driver.acceptRecord(createRecord(device, control, 1)),
            ]);

            assert.deepEqual(recordsAreAccepted, Array(8).fill(true));
        });
    });

    describe('getValue()', () => {
        it('returns 1 for a pressed button and 0 for a released one', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.LEFT_BUTTON, 1));

            assert.deepEqual([
                driver.getValue(InputMouseDeviceControl.LEFT_BUTTON),
                driver.getValue(InputMouseDeviceControl.RIGHT_BUTTON),
            ], [1, 0]);
        });

        it('returns the sum of the records of an axis', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_X, 3));
            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_X, -5));

            assertClose(driver.getValue(InputMouseDeviceControl.DELTA_X), -2);
        });

        it('returns 0 for an axis after the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.WHEEL_Y, 3));
            driver.purge();

            assert.equal(driver.getValue(InputMouseDeviceControl.WHEEL_Y), 0);
        });

        it('keeps a pressed button after the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.LEFT_BUTTON, 1));
            driver.purge();

            assert.equal(driver.getValue(InputMouseDeviceControl.LEFT_BUTTON), 1);
        });

        const halfAxisCases = [
            [InputMouseDeviceControl.DELTA_LEFT, InputMouseDeviceControl.DELTA_X, -5, 5],
            [InputMouseDeviceControl.DELTA_LEFT, InputMouseDeviceControl.DELTA_X, 5, 0],
            [InputMouseDeviceControl.DELTA_RIGHT, InputMouseDeviceControl.DELTA_X, 5, 5],
            [InputMouseDeviceControl.DELTA_RIGHT, InputMouseDeviceControl.DELTA_X, -5, 0],
            [InputMouseDeviceControl.DELTA_UP, InputMouseDeviceControl.DELTA_Y, 4, 4],
            [InputMouseDeviceControl.DELTA_UP, InputMouseDeviceControl.DELTA_Y, -4, 0],
            [InputMouseDeviceControl.DELTA_DOWN, InputMouseDeviceControl.DELTA_Y, -4, 4],
            [InputMouseDeviceControl.DELTA_DOWN, InputMouseDeviceControl.DELTA_Y, 4, 0],
            [InputMouseDeviceControl.WHEEL_LEFT, InputMouseDeviceControl.WHEEL_X, -64, 64],
            [InputMouseDeviceControl.WHEEL_LEFT, InputMouseDeviceControl.WHEEL_X, 64, 0],
            [InputMouseDeviceControl.WHEEL_RIGHT, InputMouseDeviceControl.WHEEL_X, 64, 64],
            [InputMouseDeviceControl.WHEEL_RIGHT, InputMouseDeviceControl.WHEEL_X, -64, 0],
            [InputMouseDeviceControl.WHEEL_UP, InputMouseDeviceControl.WHEEL_Y, 96, 96],
            [InputMouseDeviceControl.WHEEL_UP, InputMouseDeviceControl.WHEEL_Y, -96, 0],
            [InputMouseDeviceControl.WHEEL_DOWN, InputMouseDeviceControl.WHEEL_Y, -96, 96],
            [InputMouseDeviceControl.WHEEL_DOWN, InputMouseDeviceControl.WHEEL_Y, 96, 0],
        ] as const;

        for (const [halfAxis, axis, axisValue, expected] of halfAxisCases) {
            it(`returns ${expected} for ${halfAxis} when ${axis} is ${axisValue}`, (context) => {
                const { device } = createSubject(context);
                const driver = getDriver(device);

                driver.acceptRecord(createRecord(device, axis, axisValue));

                assertClose(driver.getValue(halfAxis), expected);
            });
        }

        it('returns 0 for every half-axis without motion', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            const values = [
                InputMouseDeviceControl.DELTA_LEFT,
                InputMouseDeviceControl.DELTA_RIGHT,
                InputMouseDeviceControl.DELTA_UP,
                InputMouseDeviceControl.DELTA_DOWN,
                InputMouseDeviceControl.WHEEL_LEFT,
                InputMouseDeviceControl.WHEEL_RIGHT,
                InputMouseDeviceControl.WHEEL_UP,
                InputMouseDeviceControl.WHEEL_DOWN,
            ].map((control) => driver.getValue(control));

            assert.deepEqual(values, Array(8).fill(0));
        });
    });

    describe('getValueMagnitude()', () => {
        it('returns the length of DELTA', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_X, 3));
            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_Y, -4));

            assertClose(driver.getValueMagnitude(InputMouseDeviceControl.DELTA), 5);
        });

        it('returns the length of WHEEL', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.WHEEL_X, -6));
            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.WHEEL_Y, 8));

            assertClose(driver.getValueMagnitude(InputMouseDeviceControl.WHEEL), 10);
        });

        it('returns the absolute value of an axis', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_X, -5));

            assertClose(driver.getValueMagnitude(InputMouseDeviceControl.DELTA_X), 5);
        });

        it('returns the value of a half-axis, which is never negative', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_Y, -4));

            assert.deepEqual([
                driver.getValueMagnitude(InputMouseDeviceControl.DELTA_DOWN),
                driver.getValueMagnitude(InputMouseDeviceControl.DELTA_UP),
            ], [4, 0]);
        });

        it('returns 1 for a pressed button and 0 for a released one', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.LEFT_BUTTON, 1));

            assert.deepEqual([
                driver.getValueMagnitude(InputMouseDeviceControl.LEFT_BUTTON),
                driver.getValueMagnitude(InputMouseDeviceControl.RIGHT_BUTTON),
            ], [1, 0]);
        });

        it('returns 0 for DELTA after the purge', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_X, 3));
            driver.purge();

            assert.equal(driver.getValueMagnitude(InputMouseDeviceControl.DELTA), 0);
        });
    });

    describe('copyValueTo()', () => {
        it('copies DELTA_X and DELTA_Y for DELTA', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);
            const vector = new Vector2();

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_X, 5));
            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_Y, -3));
            driver.copyValueTo(InputMouseDeviceControl.DELTA, vector);

            assert.deepEqual([vector.x, vector.y], [5, -3]);
        });

        it('copies WHEEL_X and WHEEL_Y for WHEEL', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);
            const vector = new Vector2();

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.WHEEL_X, 32));
            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.WHEEL_Y, -96));
            driver.copyValueTo(InputMouseDeviceControl.WHEEL, vector);

            assert.deepEqual([vector.x, vector.y], [32, -96]);
        });

        it('writes a zero vector for DELTA without motion', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);
            const vector = new Vector2(3, 4);

            driver.copyValueTo(InputMouseDeviceControl.DELTA, vector);

            assert.deepEqual([vector.x, vector.y], [0, 0]);
        });

        it('writes a zero vector for a control that is not two-dimensional', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);
            const vector = new Vector2(3, 4);

            driver.acceptRecord(createRecord(device, InputMouseDeviceControl.DELTA_X, 5));
            driver.copyValueTo(InputMouseDeviceControl.DELTA_X, vector);

            assert.deepEqual([vector.x, vector.y], [0, 0]);
        });

        it('returns the given vector', (context) => {
            const { device } = createSubject(context);
            const driver = getDriver(device);
            const vector = new Vector2();

            assert.equal(driver.copyValueTo(InputMouseDeviceControl.DELTA, vector), vector);
        });
    });
});
