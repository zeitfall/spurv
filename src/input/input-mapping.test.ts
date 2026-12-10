import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputMouseDeviceControl } from './input-mouse-device-control.ts';
import { InputAxis3DSource } from './input-axis3d-source.ts';
import { InputControlSource } from './input-control-source.ts';
import { InputDownTrigger } from './input-down-trigger.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { InputMapping } from './input-mapping.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import type { InputModifier } from './types.ts';

import { assertArrayIdentical } from '../testing/index.ts';

function createKeySource() {
    return new InputControlSource({ deviceType: InputDeviceType.KEYBOARD, control: InputKeyboardDeviceKey.SPACE });
}

function createMouseMotionSource() {
    return new InputControlSource({ deviceType: InputDeviceType.MOUSE, control: InputMouseDeviceControl.DELTA });
}

function createAxis3DSource() {
    return new InputAxis3DSource({ left: [], right: [], up: [], down: [], backward: [], forward: [] });
}

function createNumberMapping() {
    return new InputMapping(new InputAction(InputActionValueType.NUMBER), createKeySource());
}

function createNumberModifier(): InputModifier<typeof InputActionValueType.NUMBER> {
    return { valueType: InputActionValueType.NUMBER, apply: (value) => value };
}

function createVector2Modifier(): InputModifier<typeof InputActionValueType.VECTOR2> {
    return { valueType: InputActionValueType.VECTOR2, apply: (vector) => vector };
}

describe('InputMapping', () => {
    describe('constructor()', () => {
        it('stores the given action and source', () => {
            const action = new InputAction(InputActionValueType.NUMBER);
            const source = createKeySource();

            const mapping = new InputMapping(action, source);

            assert.equal(mapping.action, action);
            assert.equal(mapping.source, source);
        });

        it('accepts a source of every value type for a boolean action', () => {
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const sources = [createKeySource(), createMouseMotionSource(), createAxis3DSource()];

            for (const source of sources) {
                const mapping = new InputMapping(action, source);

                assert.equal(mapping.source, source);
            }
        });

        it('rejects a source of a value type other than that of a number or vector action', () => {
            const numberAction = new InputAction(InputActionValueType.NUMBER);
            const vector2Action = new InputAction(InputActionValueType.VECTOR2);

            assert.throws(() => {
                // @ts-expect-error TS2345: a number action does not accept a source of a Vector2.
                new InputMapping(numberAction, createMouseMotionSource());
            }, {
                name: 'TypeError',
                message: /^InputMapping\.constructor: /,
            });
            assert.throws(() => {
                // @ts-expect-error TS2345: a Vector2 action does not accept a source of a number.
                new InputMapping(vector2Action, createKeySource());
            }, {
                name: 'TypeError',
                message: /^InputMapping\.constructor: /,
            });
        });

        it('rejects an object that has the shape of a source but no driver', () => {
            const action = new InputAction(InputActionValueType.NUMBER);

            assert.throws(() => new InputMapping(action, { valueType: InputActionValueType.NUMBER }), {
                name: 'TypeError',
                message: /^InputMapping\.constructor: expected a source of the library, /,
            });
        });
    });

    describe('addModifier()', () => {
        it('returns the mapping', () => {
            const mapping = createNumberMapping();

            assert.equal(mapping.addModifier(createNumberModifier()), mapping);
        });

        it('keeps the modifiers in the order of their addition', () => {
            const mapping = createNumberMapping();
            const modifierA = createNumberModifier();
            const modifierB = createNumberModifier();

            mapping.addModifier(modifierA).addModifier(modifierB);

            assert.deepEqual([...mapping.modifiers()], [modifierA, modifierB]);
        });

        it('accepts a modifier that the mapping already holds', () => {
            const mapping = createNumberMapping();
            const modifier = createNumberModifier();

            mapping.addModifier(modifier).addModifier(modifier);

            assert.deepEqual([...mapping.modifiers()], [modifier, modifier]);
        });

        it('accepts a modifier of the value type of the source for a boolean action', () => {
            const mapping = new InputMapping(new InputAction(InputActionValueType.BOOLEAN), createMouseMotionSource());
            const modifier = createVector2Modifier();

            mapping.addModifier(modifier);

            assert.deepEqual([...mapping.modifiers()], [modifier]);
        });

        it('rejects a modifier of a value type other than that of the source', () => {
            const mapping = new InputMapping(new InputAction(InputActionValueType.BOOLEAN), createMouseMotionSource());

            assert.throws(() => {
                // @ts-expect-error TS2345: a mapping of a Vector2 source does not accept a modifier of a number.
                mapping.addModifier(createNumberModifier());
            }, {
                name: 'TypeError',
                message: /^InputMapping\.addModifier: /,
            });
        });

        it('rejects a modifier of another value type when the type of the mapping is widened', () => {
            const mapping: InputMapping = createNumberMapping();

            assert.throws(() => mapping.addModifier(createVector2Modifier()), {
                name: 'TypeError',
                message: /^InputMapping\.addModifier: /,
            });
        });
    });

    describe('removeModifier()', () => {
        it('returns the mapping', () => {
            const mapping = createNumberMapping();
            const modifier = createNumberModifier();

            mapping.addModifier(modifier);

            assert.equal(mapping.removeModifier(modifier), mapping);
        });

        it('removes the given modifier and keeps the order of the others', () => {
            const mapping = createNumberMapping();
            const modifierA = createNumberModifier();
            const modifierB = createNumberModifier();
            const modifierC = createNumberModifier();

            mapping.addModifier(modifierA).addModifier(modifierB).addModifier(modifierC);
            mapping.removeModifier(modifierB);

            assert.deepEqual([...mapping.modifiers()], [modifierA, modifierC]);
        });

        it('removes every occurrence of a modifier that was added several times', () => {
            const mapping = createNumberMapping();
            const modifierA = createNumberModifier();
            const modifierB = createNumberModifier();

            mapping.addModifier(modifierA).addModifier(modifierB).addModifier(modifierA);
            mapping.removeModifier(modifierA);

            assert.deepEqual([...mapping.modifiers()], [modifierB]);
        });

        it('throws for a modifier that the mapping does not hold', () => {
            const mapping = createNumberMapping();

            mapping.addModifier(createNumberModifier());

            assert.throws(() => mapping.removeModifier(createNumberModifier()), {
                name: 'RangeError',
                message: /^InputMapping\.removeModifier: /,
            });
        });
    });

    describe('modifiers()', () => {
        it('yields nothing for a new mapping', () => {
            const mapping = createNumberMapping();

            assert.deepEqual([...mapping.modifiers()], []);
        });
    });

    describe('addTrigger()', () => {
        it('returns the mapping', () => {
            const mapping = createNumberMapping();

            assert.equal(mapping.addTrigger(new InputDownTrigger()), mapping);
        });

        it('keeps the triggers in the order of their addition', () => {
            const mapping = createNumberMapping();
            const triggerA = new InputDownTrigger();
            const triggerB = new InputDownTrigger();

            mapping.addTrigger(triggerA).addTrigger(triggerB);

            assertArrayIdentical([...mapping.triggers()], [triggerA, triggerB]);
        });

        it('throws a TypeError for an object that has the shape of a trigger but no driver', () => {
            const mapping = createNumberMapping();

            assert.throws(() => mapping.addTrigger({ type: InputTriggerType.EXPLICIT }), {
                name: 'TypeError',
                message: /^InputMapping\.addTrigger: expected a trigger of the library, /,
            });
        });

        it('throws a RangeError for a trigger that the mapping already holds', () => {
            const mapping = createNumberMapping();
            const trigger = new InputDownTrigger();

            mapping.addTrigger(trigger);

            assert.throws(() => mapping.addTrigger(trigger), {
                name: 'RangeError',
                message: /^InputMapping\.addTrigger: /,
            });
        });
    });

    describe('removeTrigger()', () => {
        it('returns the mapping', () => {
            const mapping = createNumberMapping();
            const trigger = new InputDownTrigger();

            mapping.addTrigger(trigger);

            assert.equal(mapping.removeTrigger(trigger), mapping);
        });

        it('removes the given trigger and keeps the order of the others', () => {
            const mapping = createNumberMapping();
            const triggerA = new InputDownTrigger();
            const triggerB = new InputDownTrigger();
            const triggerC = new InputDownTrigger();

            mapping.addTrigger(triggerA).addTrigger(triggerB).addTrigger(triggerC);
            mapping.removeTrigger(triggerB);

            assertArrayIdentical([...mapping.triggers()], [triggerA, triggerC]);
        });

        it('accepts the trigger again once it is removed', () => {
            const mapping = createNumberMapping();
            const trigger = new InputDownTrigger();

            mapping.addTrigger(trigger).removeTrigger(trigger).addTrigger(trigger);

            assertArrayIdentical([...mapping.triggers()], [trigger]);
        });

        it('throws for a trigger that the mapping does not hold', () => {
            const mapping = createNumberMapping();

            mapping.addTrigger(new InputDownTrigger());

            assert.throws(() => mapping.removeTrigger(new InputDownTrigger()), {
                name: 'RangeError',
                message: /^InputMapping\.removeTrigger: /,
            });
        });
    });

    describe('triggers()', () => {
        it('yields nothing for a new mapping', () => {
            const mapping = createNumberMapping();

            assert.deepEqual([...mapping.triggers()], []);
        });
    });
});
