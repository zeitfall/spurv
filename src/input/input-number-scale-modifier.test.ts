import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputNumberScaleModifier } from './input-number-scale-modifier.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import { assertArrayIdentical } from '../testing/index.ts';

const NON_FINITE_FACTORS = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

describe('InputNumberScaleModifier', () => {
    describe('constructor()', () => {
        it('rejects a factor that is not finite', () => {
            for (const factor of NON_FINITE_FACTORS) {
                assert.throws(() => new InputNumberScaleModifier(factor), {
                    name: 'RangeError',
                    message: /^InputNumberScaleModifier\.constructor: expected a finite factor, /,
                });
            }
        });
    });

    describe('valueType', () => {
        it('is NUMBER', () => {
            const modifier = new InputNumberScaleModifier(1);

            assert.equal(modifier.valueType, InputActionValueType.NUMBER);
        });
    });

    describe('factor', () => {
        it('is the factor given to the constructor', () => {
            const modifier = new InputNumberScaleModifier(-2);

            assert.equal(modifier.factor, -2);
        });
    });

    describe('setFactor()', () => {
        it('sets the factor', () => {
            const modifier = new InputNumberScaleModifier(2);

            modifier.setFactor(0.5);

            assert.equal(modifier.factor, 0.5);
        });

        it('returns the modifier', () => {
            const modifier = new InputNumberScaleModifier(2);

            assert.equal(modifier.setFactor(0.5), modifier);
        });

        it('rejects a factor that is not finite', () => {
            const modifier = new InputNumberScaleModifier(2);

            for (const factor of NON_FINITE_FACTORS) {
                assert.throws(() => modifier.setFactor(factor), {
                    name: 'RangeError',
                    message: /^InputNumberScaleModifier\.setFactor: expected a finite factor, /,
                });
            }

            assert.equal(modifier.factor, 2);
        });
    });

    describe('apply()', () => {
        it('returns the given value multiplied by the factor', () => {
            const modifier = new InputNumberScaleModifier(-3);

            assert.equal(modifier.apply(2), -6);
        });

        it('uses the factor as it is at the time of the call', () => {
            const modifier = new InputNumberScaleModifier(-3);

            modifier.setFactor(4);

            assert.equal(modifier.apply(2), 8);
        });
    });

    it('is accepted by a number action', () => {
        const action = new InputAction(InputActionValueType.NUMBER);
        const modifier = new InputNumberScaleModifier(1);

        action.addModifier(modifier);

        assertArrayIdentical([...action.modifiers()], [modifier]);
    });
});
