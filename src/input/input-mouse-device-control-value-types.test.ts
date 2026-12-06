import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getInputMouseDeviceControlValueType } from './input-mouse-device-control-value-types.ts';
import { InputMouseDeviceControl } from './input-mouse-device-control.ts';
import { InputActionValueType } from './input-action-value-type.ts';

describe('getInputMouseDeviceControlValueType()', () => {
    it('returns VECTOR2 for the motion and the wheel', () => {
        assert.equal(getInputMouseDeviceControlValueType(InputMouseDeviceControl.DELTA), InputActionValueType.VECTOR2);
        assert.equal(getInputMouseDeviceControlValueType(InputMouseDeviceControl.WHEEL), InputActionValueType.VECTOR2);
    });

    it('returns NUMBER for the buttons, the axes, and the half-axes', () => {
        const scalarControls = Object.values(InputMouseDeviceControl).filter((control) => {
            return control !== InputMouseDeviceControl.DELTA && control !== InputMouseDeviceControl.WHEEL;
        });

        for (const control of scalarControls) {
            assert.equal(getInputMouseDeviceControlValueType(control), InputActionValueType.NUMBER);
        }
    });
});
