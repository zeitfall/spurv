import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from '../math/index.ts';

import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputMouseDeviceControl } from './input-mouse-device-control.ts';
import { InputControlSource } from './input-control-source.ts';
import { getInputSourceDriver } from './input-source-drivers.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type {
    InputControlReader,
    InputControlReference,
    InputSourceValueType,
    InputSource,
    InputSourceDriver,
} from './types.ts';

function getControlReferenceKey(controlReference: InputControlReference) {
    return `${controlReference.deviceType}/${controlReference.control}`;
}

function createControlReader(
    valueEntries: [InputControlReference, number][],
    vectorEntries: [InputControlReference, Vector2][] = [],
): InputControlReader {
    const values = new Map(
        valueEntries.map(([controlReference, value]) => [getControlReferenceKey(controlReference), value]),
    );

    const vectors = new Map(
        vectorEntries.map(([controlReference, vector]) => [getControlReferenceKey(controlReference), vector]),
    );

    return {
        getValue: (controlReference) => values.get(getControlReferenceKey(controlReference)) ?? 0,
        copyValueTo: (controlReference, vector) => {
            return vector.copy(vectors.get(getControlReferenceKey(controlReference)) ?? new Vector2());
        },
    };
}

function getDriver<T extends InputSourceValueType>(source: InputSource<T>) {
    const driver = getInputSourceDriver(source);

    assert.ok(driver !== null);

    return driver as InputSourceDriver<T>;
}

describe('InputControlSource', () => {
    describe('valueType', () => {
        it('is NUMBER for every key', () => {
            for (const key of Object.values(InputKeyboardDeviceKey)) {
                const source = new InputControlSource({ deviceType: InputDeviceType.KEYBOARD, control: key });

                assert.equal(source.valueType, InputActionValueType.NUMBER);
            }
        });

        it('is NUMBER for a button of the mouse', () => {
            const source = new InputControlSource({
                deviceType: InputDeviceType.MOUSE,
                control: InputMouseDeviceControl.LEFT_BUTTON,
            });

            assert.equal(source.valueType, InputActionValueType.NUMBER);
        });

        it('is VECTOR2 for the motion of the mouse', () => {
            const source = new InputControlSource({
                deviceType: InputDeviceType.MOUSE,
                control: InputMouseDeviceControl.DELTA,
            });

            assert.equal(source.valueType, InputActionValueType.VECTOR2);
        });

        it('is NUMBER for an axis of the motion of the mouse', () => {
            const source = new InputControlSource({
                deviceType: InputDeviceType.MOUSE,
                control: InputMouseDeviceControl.DELTA_X,
            });

            assert.equal(source.valueType, InputActionValueType.NUMBER);
        });
    });

    describe('getValue()', () => {
        it('returns the value that the reader yields for the control of the source', () => {
            const source = new InputControlSource({
                deviceType: InputDeviceType.KEYBOARD,
                control: InputKeyboardDeviceKey.KEY_W,
            });

            const controlReader = createControlReader([
                [{ deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.KEY_W }, 1],
                [{ deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.KEY_S }, 0.5],
            ]);

            assert.equal(getDriver(source).getValue(controlReader), 1);
        });
    });

    describe('copyValueTo()', () => {
        it('copies the value that the reader yields for the two-dimensional control of the source', () => {
            const source = new InputControlSource({
                deviceType: InputDeviceType.MOUSE,
                control: InputMouseDeviceControl.DELTA,
            });

            const controlReader = createControlReader([], [
                [{ deviceType: InputDeviceType.MOUSE, control: InputMouseDeviceControl.DELTA }, new Vector2(3, 4)],
                [{ deviceType: InputDeviceType.MOUSE, control: InputMouseDeviceControl.WHEEL }, new Vector2(5, 6)],
            ]);
            const vector = new Vector2();

            getDriver(source).copyValueTo(controlReader, vector);

            assert.deepEqual(vector.writeToArray([]), [3, 4]);
        });

        it('returns the given vector', () => {
            const source = new InputControlSource({
                deviceType: InputDeviceType.MOUSE,
                control: InputMouseDeviceControl.DELTA,
            });

            const vector = new Vector2();

            assert.equal(getDriver(source).copyValueTo(createControlReader([]), vector), vector);
        });
    });
});
