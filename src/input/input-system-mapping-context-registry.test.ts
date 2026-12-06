import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { InputControlSource } from './input-control-source.ts';
import { InputMappingContext } from './input-mapping-context.ts';
import { InputMapping } from './input-mapping.ts';
import { InputSystemMappingContextRegistry } from './input-system-mapping-context-registry.ts';
import { InputAction } from './input-action.ts';
import { InputActionValueType } from './input-action-value-type.ts';

function createMapping() {
    const action = new InputAction(InputActionValueType.BOOLEAN);

    return new InputMapping(action, new InputControlSource({
        deviceType: InputDeviceType.KEYBOARD,
        control: InputKeyboardDeviceKey.SPACE,
    }));
}

function createContext(...mappings: InputMapping[]) {
    const context = new InputMappingContext();

    for (const mapping of mappings) {
        context.addMapping(mapping);
    }

    return context;
}

describe('InputSystemMappingContextRegistry', () => {
    describe('addMappingContext()', () => {
        it('throws a RangeError for a context that the registry holds', () => {
            const registry = new InputSystemMappingContextRegistry();
            const context = createContext();

            registry.addMappingContext(0, context);

            assert.throws(() => registry.addMappingContext(1, context), {
                name: 'RangeError',
                message: /^InputSystemMappingContextRegistry\.addMappingContext: /,
            });
        });
    });

    describe('removeMappingContext()', () => {
        it('removes the mappings of the context and keeps those of the other contexts', () => {
            const mappingA = createMapping();
            const mappingB = createMapping();
            const contextA = createContext(mappingA);
            const registry = new InputSystemMappingContextRegistry();

            registry.addMappingContext(0, contextA);
            registry.addMappingContext(0, createContext(mappingB));

            registry.removeMappingContext(contextA);

            assert.deepEqual([...registry.mappings()], [mappingB]);
        });

        it('throws a RangeError for a context that the registry does not hold', () => {
            const registry = new InputSystemMappingContextRegistry();

            assert.throws(() => registry.removeMappingContext(createContext()), {
                name: 'RangeError',
                message: /^InputSystemMappingContextRegistry\.removeMappingContext: /,
            });
        });
    });

    describe('getMappingContextPriority()', () => {
        it('returns the priority with which the context was added', () => {
            const context = createContext();
            const registry = new InputSystemMappingContextRegistry();

            registry.addMappingContext(-1, createContext());
            registry.addMappingContext(3, context);

            assert.equal(registry.getMappingContextPriority(context), 3);
        });

        it('returns the priority of the latest addition of a context that was removed and added again', () => {
            const context = createContext();
            const registry = new InputSystemMappingContextRegistry();

            registry.addMappingContext(1, context);
            registry.removeMappingContext(context);
            registry.addMappingContext(2, context);

            assert.equal(registry.getMappingContextPriority(context), 2);
        });

        it('returns null for a context that the registry does not hold', () => {
            const registry = new InputSystemMappingContextRegistry();

            assert.equal(registry.getMappingContextPriority(createContext()), null);
        });
    });

    describe('mappings()', () => {
        it('yields the mappings of the contexts from the highest priority to the lowest', () => {
            const mappingA = createMapping();
            const mappingB = createMapping();
            const mappingC = createMapping();
            const registry = new InputSystemMappingContextRegistry();

            registry.addMappingContext(1, createContext(mappingB));
            registry.addMappingContext(0, createContext(mappingC));
            registry.addMappingContext(2, createContext(mappingA));

            assert.deepEqual([...registry.mappings()], [mappingA, mappingB, mappingC]);
        });

        it('yields the mappings of a context in the order in which the context holds them', () => {
            const mappingA = createMapping();
            const mappingB = createMapping();
            const registry = new InputSystemMappingContextRegistry();

            registry.addMappingContext(0, createContext(mappingA, mappingB));

            assert.deepEqual([...registry.mappings()], [mappingA, mappingB]);
        });

        it('yields a mapping that is added to a context after the context has been added', () => {
            const mapping = createMapping();
            const context = createContext();
            const registry = new InputSystemMappingContextRegistry();

            registry.addMappingContext(0, context);
            context.addMapping(mapping);

            assert.deepEqual([...registry.mappings()], [mapping]);
        });

        it('yields nothing when the registry holds no context', () => {
            const registry = new InputSystemMappingContextRegistry();

            assert.deepEqual([...registry.mappings()], []);
        });
    });
});
