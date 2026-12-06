import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector3 } from '../math/index.ts';

import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputAxis3DSource } from './input-axis3d-source.ts';
import { getInputSourceDriver } from './input-source-drivers.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type {
    InputControlReader,
    InputControlReference,
    InputSourceValueType,
    InputSource,
    InputSourceDriver,
} from './types.ts';

import { assertArrayClose } from '../testing/index.ts';

const KEY_A_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_A,
};

const KEY_D_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_D,
};

const SPACE_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.SPACE,
};

const SHIFT_LEFT_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.SHIFT_LEFT,
};

const KEY_S_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_S,
};

const KEY_W_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_W,
};

function getControlReferenceKey(controlReference: InputControlReference) {
    return `${controlReference.deviceType}/${controlReference.control}`;
}

function createControlReader(entries: [InputControlReference, number][]): InputControlReader {
    const values = new Map(
        entries.map(([controlReference, value]) => [getControlReferenceKey(controlReference), value]),
    );

    return {
        getValue: (controlReference) => values.get(getControlReferenceKey(controlReference)) ?? 0,
        copyValueTo: (_controlReference, vector) => vector,
    };
}

function createSource() {
    return new InputAxis3DSource({
        left: [KEY_A_REFERENCE],
        right: [KEY_D_REFERENCE],
        up: [SPACE_REFERENCE],
        down: [SHIFT_LEFT_REFERENCE],
        backward: [KEY_S_REFERENCE],
        forward: [KEY_W_REFERENCE],
    });
}

function getDriver<T extends InputSourceValueType>(source: InputSource<T>) {
    const driver = getInputSourceDriver(source);

    assert.ok(driver !== null);

    return driver as InputSourceDriver<T>;
}

describe('InputAxis3DSource', () => {
    describe('constructor()', () => {
        it('ignores a control that is added to a role of the given scheme after the construction', () => {
            const scheme = {
                left: [KEY_A_REFERENCE],
                right: [KEY_D_REFERENCE],
                up: [SPACE_REFERENCE],
                down: [SHIFT_LEFT_REFERENCE],
                backward: [KEY_S_REFERENCE],
                forward: [KEY_W_REFERENCE],
            };

            const driver = getDriver(new InputAxis3DSource(scheme));
            const controlReader = createControlReader([[KEY_D_REFERENCE, 1]]);
            const vector = new Vector3();

            scheme.up.push(KEY_D_REFERENCE);
            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [1, 0, 0]);
        });

        it('ignores a change of a reference of the given scheme after the construction', () => {
            const controlReference: InputControlReference = {
                deviceType: InputDeviceType.KEYBOARD,
                control: InputKeyboardDeviceKey.KEY_D,
            };

            const driver = getDriver(new InputAxis3DSource({
                left: [KEY_A_REFERENCE],
                right: [controlReference],
                up: [SPACE_REFERENCE],
                down: [SHIFT_LEFT_REFERENCE],
                backward: [KEY_S_REFERENCE],
                forward: [KEY_W_REFERENCE],
            }));

            const controlReader = createControlReader([[KEY_D_REFERENCE, 1]]);
            const vector = new Vector3();

            controlReference.control = InputKeyboardDeviceKey.SPACE;
            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [1, 0, 0]);
        });
    });

    describe('valueType', () => {
        it('is VECTOR3', () => {
            const source = createSource();

            assert.equal(source.valueType, InputActionValueType.VECTOR3);
        });
    });

    describe('copyValueTo()', () => {
        it('yields a positive X for right, a positive Y for up, and a negative Z for forward', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([
                [KEY_D_REFERENCE, 1],
                [SPACE_REFERENCE, 1],
                [KEY_W_REFERENCE, 1],
            ]);
            const vector = new Vector3();

            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [1, 1, -1]);
        });

        it('yields a negative X for left, a negative Y for down, and a positive Z for backward', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([
                [KEY_A_REFERENCE, 1],
                [SHIFT_LEFT_REFERENCE, 1],
                [KEY_S_REFERENCE, 1],
            ]);
            const vector = new Vector3();

            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [-1, -1, 1]);
        });

        it('cancels opposite roles', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([
                [KEY_A_REFERENCE, 1],
                [KEY_D_REFERENCE, 1],
                [SPACE_REFERENCE, 1],
                [SHIFT_LEFT_REFERENCE, 1],
                [KEY_S_REFERENCE, 1],
                [KEY_W_REFERENCE, 1],
            ]);
            const vector = new Vector3(3, 4, 5);

            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [0, 0, 0]);
        });

        it('returns the given vector', () => {
            const driver = getDriver(createSource());
            const vector = new Vector3();

            assert.equal(driver.copyValueTo(createControlReader([]), vector), vector);
        });
    });
});
