import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { getLargestInputControlValue } from './input-control-values.ts';

import type { InputControlReader, InputControlReference } from './types.ts';

const KEY_W_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.KEY_W,
};

const ARROW_UP_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.ARROW_UP,
};

const SPACE_REFERENCE: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.SPACE,
};

function createControlReader(
    values: Map<InputControlReference, number>,
    readControlReferences: InputControlReference[] = [],
): InputControlReader {
    return {
        getValue: (controlReference) => {
            readControlReferences.push(controlReference);

            return values.get(controlReference) ?? 0;
        },
        copyValueTo: (_controlReference, vector) => vector,
    };
}

describe('getLargestInputControlValue()', () => {
    it('returns the largest value among the controls', () => {
        const controlReader = createControlReader(new Map([
            [KEY_W_REFERENCE, 0.5],
            [ARROW_UP_REFERENCE, 1],
        ]));

        const largestValue = getLargestInputControlValue(
            controlReader,
            [KEY_W_REFERENCE, ARROW_UP_REFERENCE, SPACE_REFERENCE],
        );

        assert.equal(largestValue, 1);
    });

    it('returns zero for no control references', () => {
        const controlReader = createControlReader(new Map());

        const largestValue = getLargestInputControlValue(controlReader, []);

        assert.equal(largestValue, 0);
    });

    it('reads every control through the given reader, in order', () => {
        const readControlReferences: InputControlReference[] = [];
        const controlReader = createControlReader(new Map([[KEY_W_REFERENCE, 1]]), readControlReferences);

        getLargestInputControlValue(controlReader, [KEY_W_REFERENCE, ARROW_UP_REFERENCE, SPACE_REFERENCE]);

        assert.deepEqual(readControlReferences, [KEY_W_REFERENCE, ARROW_UP_REFERENCE, SPACE_REFERENCE]);
    });
});
