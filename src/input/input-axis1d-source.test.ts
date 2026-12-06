import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputAxis1DSource } from './input-axis1d-source.ts';
import { getInputSourceDriver } from './input-source-drivers.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type {
    InputControlReader,
    InputControlReference,
    InputSourceValueType,
    InputSource,
    InputSourceDriver,
} from './types.ts';

import { assertClose } from '../testing/index.ts';

const KEY_Q_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_Q,
};

const KEY_E_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_E,
};

const ARROW_RIGHT_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.ARROW_RIGHT,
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
    return new InputAxis1DSource({
        negative: [KEY_Q_REFERENCE],
        positive: [KEY_E_REFERENCE, ARROW_RIGHT_REFERENCE],
    });
}

function getDriver<T extends InputSourceValueType>(source: InputSource<T>) {
    const driver = getInputSourceDriver(source);

    assert.ok(driver !== null);

    return driver as InputSourceDriver<T>;
}

describe('InputAxis1DSource', () => {
    describe('constructor()', () => {
        it('ignores a control that is added to a role of the given scheme after the construction', () => {
            const scheme = { negative: [KEY_Q_REFERENCE], positive: [KEY_E_REFERENCE] };
            const driver = getDriver(new InputAxis1DSource(scheme));
            const controlReader = createControlReader([[ARROW_RIGHT_REFERENCE, 1]]);

            scheme.positive.push(ARROW_RIGHT_REFERENCE);

            assertClose(driver.getValue(controlReader), 0);
        });

        it('ignores a change of a reference of the given scheme after the construction', () => {
            const controlReference: InputControlReference = {
                deviceType: InputDeviceType.KEYBOARD,
                control: InputKeyboardDeviceKey.KEY_E,
            };

            const driver = getDriver(new InputAxis1DSource({
                negative: [KEY_Q_REFERENCE],
                positive: [controlReference],
            }));

            const controlReader = createControlReader([[KEY_E_REFERENCE, 1]]);

            controlReference.control = InputKeyboardDeviceKey.ARROW_RIGHT;

            assertClose(driver.getValue(controlReader), 1);
        });
    });

    describe('valueType', () => {
        it('is NUMBER', () => {
            const source = createSource();

            assert.equal(source.valueType, InputActionValueType.NUMBER);
        });
    });

    describe('getValue()', () => {
        it('yields the value of the positive role', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([[KEY_E_REFERENCE, 1]]);

            assertClose(driver.getValue(controlReader), 1);
        });

        it('yields the negated value of the negative role', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([[KEY_Q_REFERENCE, 1]]);

            assertClose(driver.getValue(controlReader), -1);
        });

        it('cancels opposite roles', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([
                [KEY_Q_REFERENCE, 1],
                [KEY_E_REFERENCE, 1],
            ]);

            assertClose(driver.getValue(controlReader), 0);
        });

        it('takes the largest value among the controls of a role', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([
                [KEY_E_REFERENCE, 0.5],
                [ARROW_RIGHT_REFERENCE, 1],
            ]);

            assertClose(driver.getValue(controlReader), 1);
        });

        it('yields zero while no control has a value', () => {
            const driver = getDriver(createSource());
            const controlReader = createControlReader([]);

            assertClose(driver.getValue(controlReader), 0);
        });
    });
});
