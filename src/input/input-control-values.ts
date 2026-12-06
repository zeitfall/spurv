import type { InputControlReader, InputControlReference } from './types.ts';

function getLargestInputControlValue(
    controlReader: InputControlReader,
    controlReferences: InputControlReference[]
) {
    let largestValue = 0;

    for (const controlReference of controlReferences) {
        largestValue = Math.max(largestValue, controlReader.getValue(controlReference));
    }

    return largestValue;
}

export { getLargestInputControlValue };
