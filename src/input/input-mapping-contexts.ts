import type { InputMappingContext } from './input-mapping-context.ts';
import type { InputMapping } from './input-mapping.ts';

const inputMappingContexts = new WeakMap<InputMapping, InputMappingContext>();

function getInputMappingContext(mapping: InputMapping) {
    return inputMappingContexts.get(mapping) ?? null;
}

function setInputMappingContext(mapping: InputMapping, context: InputMappingContext) {
    inputMappingContexts.set(mapping, context);
}

function deleteInputMappingContext(mapping: InputMapping) {
    inputMappingContexts.delete(mapping);
}

export {
    getInputMappingContext,
    setInputMappingContext,
    deleteInputMappingContext,
};
