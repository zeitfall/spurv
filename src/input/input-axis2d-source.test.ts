import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from '../math/index.ts';

import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputAxis2DSource } from './input-axis2d-source.ts';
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

const KEY_W_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_W,
};

const KEY_S_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_S,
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
    return new InputAxis2DSource({
        left: [KEY_A_REFERENCE],
        right: [KEY_D_REFERENCE],
        up: [KEY_W_REFERENCE],
        down: [KEY_S_REFERENCE],
    });
}

function getDriver<T extends InputSourceValueType>(source: InputSource<T>) {
    const driver = getInputSourceDriver(source);

    assert.ok(driver !== null);

    return driver as InputSourceDriver<T>;
}

describe('InputAxis2DSource', () => {
    describe('constructor()', () => {
        it('ignores a control that is added to a role of the given scheme after the construction', () => {
            const scheme = {
                left: [KEY_A_REFERENCE],
                right: [KEY_D_REFERENCE],
                up: [KEY_W_REFERENCE],
                down: [KEY_S_REFERENCE],
            };

            const driver = getDriver(new InputAxis2DSource(scheme));
            const controlReader = createControlReader([[KEY_D_REFERENCE, 1]]);
            const vector = new Vector2();

            scheme.up.push(KEY_D_REFERENCE);
            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [1, 0]);
        });

        it('ignores a change of a reference of the given scheme after the construction', () => {
            const controlReference: InputControlReference = {
                deviceType: InputDeviceType.KEYBOARD,
                control: InputKeyboardDeviceKey.KEY_D,
            };

            const driver = getDriver(new InputAxis2DSource({
                left: [KEY_A_REFERENCE],
                right: [controlReference],
                up: [KEY_W_REFERENCE],
                down: [KEY_S_REFERENCE],
            }));

            const controlReader = createControlReader([[KEY_D_REFERENCE, 1]]);
            const vector = new Vector2();

            controlReference.control = InputKeyboardDeviceKey.KEY_W;
            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [1, 0]);
        });
    });

    describe('valueType', () => {
        it('is VECTOR2', () => {
            const source = createSource();

            assert.equal(source.valueType, InputActionValueType.VECTOR2);
        });
    });

    describe('copyValueTo()', () => {
        it('yields a positive X for right and a positive Y for up', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([
                [KEY_D_REFERENCE, 1],
                [KEY_W_REFERENCE, 1],
            ]);
            const vector = new Vector2();

            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [1, 1]);
        });

        it('yields a negative X for left and a negative Y for down', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([
                [KEY_A_REFERENCE, 1],
                [KEY_S_REFERENCE, 1],
            ]);
            const vector = new Vector2();

            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [-1, -1]);
        });

        it('cancels opposite roles', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([
                [KEY_A_REFERENCE, 1],
                [KEY_D_REFERENCE, 1],
                [KEY_W_REFERENCE, 1],
                [KEY_S_REFERENCE, 1],
            ]);
            const vector = new Vector2(3, 4);

            driver.copyValueTo(controlReader, vector);

            assertArrayClose(vector.writeToArray([]), [0, 0]);
        });

        it('returns the given vector', () => {
            const driver = getDriver(createSource());
            const vector = new Vector2();

            assert.equal(driver.copyValueTo(createControlReader([]), vector), vector);
        });
    });
});
