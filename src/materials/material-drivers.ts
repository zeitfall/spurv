import type { Texture, TextureSampler } from '../textures/index.ts';

import type { Material } from './material.ts';

interface MaterialDriver {
    updateVersion(): number;
    writeParametersToArray(array: Float32Array): Float32Array;
    collectTexturesInto(array: Array<Texture | null>): Array<Texture | null>;
    collectTextureSamplersInto(array: Array<TextureSampler | null>): Array<TextureSampler | null>;
}

const materialDrivers = new WeakMap<Material, MaterialDriver>();

function getMaterialDriver(material: Material) {
    return materialDrivers.get(material) ?? null;
}

function setMaterialDriver(material: Material, driver: MaterialDriver) {
    materialDrivers.set(material, driver);
}

export { getMaterialDriver, setMaterialDriver };
