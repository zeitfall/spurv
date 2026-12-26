import type { Material } from './material.ts';

interface MaterialDriver {
    updateVersion(): number;
    writeParametersToArray(array: Float32Array): Float32Array;
}

const materialDrivers = new WeakMap<Material, MaterialDriver>();

function getMaterialDriver(material: Material) {
    return materialDrivers.get(material) ?? null;
}

function setMaterialDriver(material: Material, driver: MaterialDriver) {
    materialDrivers.set(material, driver);
}

export { getMaterialDriver, setMaterialDriver };
