import type { RenderDevice, RenderDeviceBuffer } from '../gpu/index.ts';

import { getMaterialDriver, type Material } from '../materials/index.ts';

interface RendererPreparePhaseMaterialRecord {
    parametersArray: Float32Array;
    parametersBuffer: RenderDeviceBuffer;
    bindGroup: GPUBindGroup;
    sourceVersion: number;
}

class RendererPreparePhaseMaterialCache {
    #renderDevice: RenderDevice;

    #bindGroupLayout: GPUBindGroupLayout;

    #materialRecords: WeakMap<Material, RendererPreparePhaseMaterialRecord>;

    constructor(renderDevice: RenderDevice) {
        this.#renderDevice = renderDevice;

        this.#bindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT,
                    buffer: { type: 'uniform' },
                },
            ],
        });

        this.#materialRecords = new WeakMap();
    }

    get bindGroupLayout() {
        return this.#bindGroupLayout;
    }

    updateOrCreateBindGroup(material: Material) {
        const materialDriver = getMaterialDriver(material);

        if (materialDriver === null) {
            return null;
        }

        const materialRecord = this.#getOrCreateMaterialRecord(material);
        const materialVersion = materialDriver.updateVersion();

        if (materialRecord.sourceVersion !== materialVersion) {
            materialDriver.writeParametersToArray(materialRecord.parametersArray);

            materialRecord.parametersBuffer.write(materialRecord.parametersArray, 0);
            materialRecord.sourceVersion = materialVersion;
        }

        return materialRecord.bindGroup;
    }

    #getOrCreateMaterialRecord(material: Material) {
        let materialRecord = this.#materialRecords.get(material) ?? null;

        if (materialRecord === null) {
            const materialParametersByteSize = material.shader.parametersByteSize;
            const materialParametersArrayLength = materialParametersByteSize / Float32Array.BYTES_PER_ELEMENT;
            const materialParametersArray = new Float32Array(materialParametersArrayLength);
            const materialParametersBuffer = this.#renderDevice.createUniformBuffer(materialParametersByteSize);

            const materialBindGroup = this.#renderDevice.createBindGroup({
                layout: this.#bindGroupLayout,
                entries: [
                    {
                        binding: 0,
                        resource: materialParametersBuffer.raw,
                    },
                ],
            });

            materialRecord = {
                parametersArray: materialParametersArray,
                parametersBuffer: materialParametersBuffer,
                bindGroup: materialBindGroup,
                sourceVersion: -1,
            };

            this.#materialRecords.set(material, materialRecord);
        }

        return materialRecord;
    }
}

export { RendererPreparePhaseMaterialCache };
