import type { Vector2 } from '../math/index.ts';

import { InputDeviceType } from './input-device-type.ts';
import { InputKeyboardDeviceKey } from './input-keyboard-device-key.ts';
import { getInputMappingContext } from './input-mapping-contexts.ts';

import type { InputSystemDeviceRegistry } from './input-system-device-registry.ts';
import type { InputMapping } from './input-mapping.ts';
import type { InputSystemMappingContextRegistry } from './input-system-mapping-context-registry.ts';

import type {
    InputDeviceControl,
    InputControlReader,
    InputControlReference,
} from './types.ts';

interface InputMappingControlReaderEntry {
    reader: InputControlReader;
    actuatedControlReferences: InputControlReference[];
    excludedControlReferences: InputControlReference[];
    contextPriority: number;
}

class InputSystemControlArbiter {
    #deviceRegistry: InputSystemDeviceRegistry;
    #mappingContextRegistry: InputSystemMappingContextRegistry;

    #mappingControlReaderEntries: WeakMap<InputMapping, InputMappingControlReaderEntry>;

    #claimedControlContextPriorities: Map<InputDeviceType, Map<InputDeviceControl, number>>;

    constructor(
        deviceRegistry: InputSystemDeviceRegistry,
        mappingContextRegistry: InputSystemMappingContextRegistry,
    ) {
        this.#deviceRegistry = deviceRegistry;
        this.#mappingContextRegistry = mappingContextRegistry;

        this.#mappingControlReaderEntries = new WeakMap();

        this.#claimedControlContextPriorities = new Map();
    }

    prepareMappingControlReader(mapping: InputMapping) {
        const mappingContext = getInputMappingContext(mapping);

        if (mappingContext === null) {
            throw new Error('InputSystemControlArbiter.prepareMappingControlReader: expected a mapping that a context holds, received a mapping that no context holds.');
        }

        const mappingContextPriority = this.#mappingContextRegistry.getMappingContextPriority(mappingContext);

        if (mappingContextPriority === null) {
            throw new Error('InputSystemControlArbiter.prepareMappingControlReader: expected a mapping of a context of the registry, received a mapping of a context that the registry does not hold.');
        }

        const mappingControlReaderEntry = this.#getOrCreateMappingControlReaderEntry(mapping);

        mappingControlReaderEntry.actuatedControlReferences.length = 0;
        mappingControlReaderEntry.contextPriority = mappingContextPriority;

        return mappingControlReaderEntry.reader;
    }

    claimMappingControls(mapping: InputMapping) {
        const mappingControlReaderEntry = this.#getOrCreateMappingControlReaderEntry(mapping);

        for (const controlReference of mappingControlReaderEntry.actuatedControlReferences) {
            let deviceClaimedControlContextPriorities = this.#claimedControlContextPriorities.get(controlReference.deviceType) ?? null;

            if (deviceClaimedControlContextPriorities === null) {
                deviceClaimedControlContextPriorities = new Map();

                this.#claimedControlContextPriorities.set(controlReference.deviceType, deviceClaimedControlContextPriorities);
            }

            const claimedControlContextPriority = deviceClaimedControlContextPriorities.get(controlReference.control) ?? null;

            if (
                claimedControlContextPriority === null ||
                claimedControlContextPriority < mappingControlReaderEntry.contextPriority
            ) {
                deviceClaimedControlContextPriorities.set(controlReference.control, mappingControlReaderEntry.contextPriority);
            }
        }
    }

    excludeMappingControls(mapping: InputMapping) {
        const mappingControlReaderEntry = this.#getOrCreateMappingControlReaderEntry(mapping);

        for (const controlReference of mappingControlReaderEntry.actuatedControlReferences) {
            mappingControlReaderEntry.excludedControlReferences.push(controlReference);
        }
    }

    releaseClaimedControls() {
        for (const [deviceType, deviceClaimedControlContextPriorities] of this.#claimedControlContextPriorities) {
            for (const control of deviceClaimedControlContextPriorities.keys()) {
                _inputControlReferenceA.deviceType = deviceType;
                _inputControlReferenceA.control = control;

                const controlValueMagnitude = this.#deviceRegistry.getControlValueMagnitude(_inputControlReferenceA);

                if (controlValueMagnitude === 0) {
                    deviceClaimedControlContextPriorities.delete(control);
                }
            }
        }
    }

    #getOrCreateMappingControlReaderEntry(mapping: InputMapping) {
        let mappingControlReaderEntry = this.#mappingControlReaderEntries.get(mapping) ?? null;

        if (mappingControlReaderEntry === null) {
            mappingControlReaderEntry = this.#createMappingControlReaderEntry();

            this.#mappingControlReaderEntries.set(mapping, mappingControlReaderEntry);
        }

        return mappingControlReaderEntry;
    }

    #createMappingControlReaderEntry() {
        const mappingControlReaderEntry: InputMappingControlReaderEntry = {
            reader: {
                getValue: (controlReference) => {
                    return this.#getControlValue(mappingControlReaderEntry, controlReference);
                },
                copyValueTo: (controlReference, vector) => {
                    return this.#copyControlValueTo(mappingControlReaderEntry, controlReference, vector);
                },
            },
            actuatedControlReferences: [],
            excludedControlReferences: [],
            contextPriority: 0,
        };

        return mappingControlReaderEntry;
    }

    #getControlValue(
        mappingControlReaderEntry: InputMappingControlReaderEntry,
        controlReference: InputControlReference,
    ) {
        const excludedControlReferenceIndex = mappingControlReaderEntry.excludedControlReferences.indexOf(controlReference);

        if (excludedControlReferenceIndex !== -1) {
            const controlValueMagnitude = this.#deviceRegistry.getControlValueMagnitude(controlReference);

            if (controlValueMagnitude !== 0) {
                return 0;
            }

            mappingControlReaderEntry.excludedControlReferences.splice(excludedControlReferenceIndex, 1);
        }

        const claimedControlContextPriority = this.#getClaimedControlContextPriority(controlReference);

        if (claimedControlContextPriority !== null && claimedControlContextPriority > mappingControlReaderEntry.contextPriority) {
            return 0;
        }

        const controlValue = this.#deviceRegistry.getControlValue(controlReference);

        if (controlValue !== 0) {
            mappingControlReaderEntry.actuatedControlReferences.push(controlReference);
        }

        return controlValue;
    }

    #copyControlValueTo(
        mappingControlReaderEntry: InputMappingControlReaderEntry,
        controlReference: InputControlReference,
        vector: Vector2,
    ) {
        // Inlined from #getControlValue: a separate check would hide the release of an excluded control.
        const excludedControlReferenceIndex = mappingControlReaderEntry.excludedControlReferences.indexOf(controlReference);

        if (excludedControlReferenceIndex !== -1) {
            const controlValueMagnitude = this.#deviceRegistry.getControlValueMagnitude(controlReference);

            if (controlValueMagnitude !== 0) {
                return vector.set(0, 0);
            }

            mappingControlReaderEntry.excludedControlReferences.splice(excludedControlReferenceIndex, 1);
        }

        const claimedControlContextPriority = this.#getClaimedControlContextPriority(controlReference);

        if (claimedControlContextPriority !== null && claimedControlContextPriority > mappingControlReaderEntry.contextPriority) {
            return vector.set(0, 0);
        }

        this.#deviceRegistry.copyControlValueTo(controlReference, vector);

        if (vector.lengthSquared !== 0) {
            mappingControlReaderEntry.actuatedControlReferences.push(controlReference);
        }

        return vector;
    }

    #getClaimedControlContextPriority(controlReference: InputControlReference) {
        const deviceClaimedControlContextPriorities = this.#claimedControlContextPriorities.get(controlReference.deviceType) ?? null;

        if (deviceClaimedControlContextPriorities === null) {
            return null;
        }

        return deviceClaimedControlContextPriorities.get(controlReference.control) ?? null;
    }
}

const _inputControlReferenceA: InputControlReference = {
    deviceType: InputDeviceType.KEYBOARD,
    control: InputKeyboardDeviceKey.SPACE,
};

export { InputSystemControlArbiter };
