import type { InputMappingContext } from './input-mapping-context.ts';

interface InputMappingContextEntry {
    priority: number;
    context: InputMappingContext;
}

class InputSystemMappingContextRegistry {
    #mappingContextEntries: InputMappingContextEntry[];

    constructor() {
        this.#mappingContextEntries = [];
    }

    addMappingContext(priority: number, context: InputMappingContext) {
        if (Number.isInteger(priority) === false) {
            throw new RangeError(`InputSystemMappingContextRegistry.addMappingContext: expected an integer priority, received ${priority}.`);
        }

        const contextAlreadyExists = this.#mappingContextEntries.some((entry) => entry.context === context);

        if (contextAlreadyExists) {
            throw new RangeError('InputSystemMappingContextRegistry.addMappingContext: expected a context that this registry does not hold, received a context that it holds.');
        }

        let contextEntryInsertionIndex = this.#mappingContextEntries.findIndex((entry) => entry.priority <= priority);

        if (contextEntryInsertionIndex === -1) {
            contextEntryInsertionIndex = this.#mappingContextEntries.length;
        }

        this.#mappingContextEntries.splice(contextEntryInsertionIndex, 0, { priority, context });
    }

    removeMappingContext(context: InputMappingContext) {
        const contextEntryIndex = this.#mappingContextEntries.findIndex((entry) => entry.context === context);

        if (contextEntryIndex === -1) {
            throw new RangeError('InputSystemMappingContextRegistry.removeMappingContext: expected a context of this registry, received a context that this registry does not hold.');
        }

        this.#mappingContextEntries.splice(contextEntryIndex, 1);
    }

    getMappingContextPriority(context: InputMappingContext) {
        for (const contextEntry of this.#mappingContextEntries) {
            if (contextEntry.context === context) {
                return contextEntry.priority;
            }
        }

        return null;
    }

    *mappings() {
        for (const { context } of this.#mappingContextEntries) {
            yield* context.mappings();
        }
    }
}

export { InputSystemMappingContextRegistry };
