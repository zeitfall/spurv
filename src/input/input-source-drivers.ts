import type { InputSourceValueType, InputSource, InputSourceDriver } from './types.ts';

const inputSourceDrivers = new WeakMap<InputSource, InputSourceDriver>();

function hasInputSourceDriver(source: InputSource) {
    return inputSourceDrivers.has(source);
}

function getInputSourceDriver<T extends InputSourceValueType>(source: InputSource<T>) {
    return inputSourceDrivers.get(source) as InputSourceDriver<T>;
}

function setInputSourceDriver<T extends InputSourceValueType>(
    source: InputSource<T>,
    driver: InputSourceDriver<T>,
) {
    inputSourceDrivers.set(source, driver);
}

export {
    hasInputSourceDriver,
    getInputSourceDriver,
    setInputSourceDriver,
};
