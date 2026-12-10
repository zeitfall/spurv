import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputControlSource } from './input-control-source.ts';
import { InputMappingContext } from './input-mapping-context.ts';
import { InputMapping } from './input-mapping.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

import { assertArrayIdentical } from '../testing/index.ts';

function createMapping() {
    const action = new InputAction(InputActionValueType.BOOLEAN);

    return new InputMapping(action, new InputControlSource({
        deviceType: InputDeviceType.KEYBOARD,
        control: InputKeyboardDeviceKey.SPACE,
    }));
}

describe('InputMappingContext', () => {
    describe('addMapping()', () => {
        it('adds the mapping and returns the context', () => {
            const context = new InputMappingContext();
            const mapping = createMapping();

            const result = context.addMapping(mapping);

            assert.equal(result, context);
            assertArrayIdentical([...context.mappings()], [mapping]);
        });

        it('rejects a mapping that this context already holds and keeps one entry', () => {
            const context = new InputMappingContext();
            const mapping = createMapping();

            context.addMapping(mapping);

            assert.throws(() => context.addMapping(mapping), {
                name: 'RangeError',
                message: /^InputMappingContext\.addMapping: /,
            });
            assertArrayIdentical([...context.mappings()], [mapping]);
        });

        it('rejects a mapping that another context holds and leaves it there', () => {
            const contextA = new InputMappingContext();
            const contextB = new InputMappingContext();
            const mapping = createMapping();

            contextA.addMapping(mapping);

            assert.throws(() => contextB.addMapping(mapping), {
                name: 'RangeError',
                message: /^InputMappingContext\.addMapping: /,
            });
            assertArrayIdentical([...contextA.mappings()], [mapping]);
            assert.deepEqual([...contextB.mappings()], []);
        });

        it('accepts a mapping that was removed from another context', () => {
            const contextA = new InputMappingContext();
            const contextB = new InputMappingContext();
            const mapping = createMapping();

            contextA.addMapping(mapping);
            contextA.removeMapping(mapping);
            contextB.addMapping(mapping);

            assert.deepEqual([...contextA.mappings()], []);
            assertArrayIdentical([...contextB.mappings()], [mapping]);
        });

        it('accepts two mappings of one action', () => {
            const context = new InputMappingContext();
            const action = new InputAction(InputActionValueType.BOOLEAN);
            const mappingA = new InputMapping(action, new InputControlSource({
                deviceType: InputDeviceType.KEYBOARD,
                control: InputKeyboardDeviceKey.SPACE,
            }));


            const mappingB = new InputMapping(action, new InputControlSource({
                deviceType: InputDeviceType.KEYBOARD,
                control: InputKeyboardDeviceKey.KEY_W,
            }));

            context.addMapping(mappingA).addMapping(mappingB);

            assertArrayIdentical([...context.mappings()], [mappingA, mappingB]);
        });
    });

    describe('removeMapping()', () => {
        it('removes the mapping and returns the context', () => {
            const context = new InputMappingContext();
            const mapping = createMapping();

            context.addMapping(mapping);
            const result = context.removeMapping(mapping);

            assert.equal(result, context);
            assert.deepEqual([...context.mappings()], []);
        });

        it('rejects a mapping that no context holds', () => {
            const context = new InputMappingContext();
            const mapping = createMapping();

            assert.throws(() => context.removeMapping(mapping), {
                name: 'RangeError',
                message: /^InputMappingContext\.removeMapping: /,
            });
        });

        it('rejects a mapping that another context holds and leaves it there', () => {
            const contextA = new InputMappingContext();
            const contextB = new InputMappingContext();
            const mapping = createMapping();

            contextA.addMapping(mapping);

            assert.throws(() => contextB.removeMapping(mapping), {
                name: 'RangeError',
                message: /^InputMappingContext\.removeMapping: /,
            });
            assertArrayIdentical([...contextA.mappings()], [mapping]);
        });

        it('rejects a mapping that this context already removed', () => {
            const context = new InputMappingContext();
            const mapping = createMapping();

            context.addMapping(mapping);
            context.removeMapping(mapping);

            assert.throws(() => context.removeMapping(mapping), {
                name: 'RangeError',
                message: /^InputMappingContext\.removeMapping: /,
            });
        });
    });

    describe('mappings()', () => {
        it('yields nothing for a new context', () => {
            const context = new InputMappingContext();

            assert.deepEqual([...context.mappings()], []);
        });
    });
});
