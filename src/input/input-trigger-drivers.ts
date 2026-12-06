import type { InputTrigger, InputTriggerDriver } from './types.ts';

const inputTriggerDrivers = new WeakMap<InputTrigger, InputTriggerDriver>();

function hasInputTriggerDriver(trigger: InputTrigger) {
    return inputTriggerDrivers.has(trigger);
}

function getInputTriggerDriver(trigger: InputTrigger) {
    return inputTriggerDrivers.get(trigger) as InputTriggerDriver;
}

function setInputTriggerDriver(trigger: InputTrigger, driver: InputTriggerDriver) {
    inputTriggerDrivers.set(trigger, driver);
}

export {
    hasInputTriggerDriver,
    getInputTriggerDriver,
    setInputTriggerDriver,
};
