import {
    getInputMappingContext,
    setInputMappingContext,
    deleteInputMappingContext,
} from './input-mapping-contexts.ts';

import type { InputMapping } from './input-mapping.ts';

/**
 * A group of mappings, such as those of a menu or of gameplay, that an input system activates with one priority.
 */
class InputMappingContext {
    #mappings: Set<InputMapping>;

    /**
     * Creates an empty mapping context.
     */
    constructor() {
        this.#mappings = new Set();
    }

    /**
     * Appends the given mapping to this context.
     *
     * @param mapping - The mapping to append.
     *
     * @throws RangeError if this context or another context already holds the given mapping.
     */
    addMapping(mapping: InputMapping) {
        const mappingContext = getInputMappingContext(mapping);

        if (mappingContext !== null && mappingContext !== this) {
            throw new RangeError('InputMappingContext.addMapping: expected a mapping that no other context holds, received a mapping that another context holds.');
        }

        const mappingAlreadyExists = this.#mappings.has(mapping);

        if (mappingAlreadyExists) {
            throw new RangeError('InputMappingContext.addMapping: expected a mapping that this context does not hold, received a mapping that it holds.');
        }

        setInputMappingContext(mapping, this);
        this.#mappings.add(mapping);

        return this;
    }

    /**
     * Removes the given mapping from this context.
     *
     * @param mapping - The mapping to remove.
     *
     * @throws RangeError if this context does not hold the given mapping.
     */
    removeMapping(mapping: InputMapping) {
        const mappingContext = getInputMappingContext(mapping);

        if (mappingContext !== this) {
            throw new RangeError('InputMappingContext.removeMapping: expected a mapping of this context, received a mapping that this context does not hold.');
        }

        deleteInputMappingContext(mapping);
        this.#mappings.delete(mapping);

        return this;
    }

    /**
     * Creates an iterator over the mappings of this context, in the order of their appending.
     */
    mappings() {
        return this.#mappings.values();
    }
}

export { InputMappingContext };
