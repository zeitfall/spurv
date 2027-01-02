import type { RenderDevice, RenderDeviceBuffer } from '../gpu/index.ts';

import { TextureSampler } from '../textures/index.ts';

import {
    getMaterialDriver,
    type Material,
    type MaterialShaderDescriptor,
} from '../materials/index.ts';

import type { RendererPreparePhaseTextureCache } from './renderer-prepare-phase-texture-cache.ts';
import type { RendererPreparePhaseTextureSamplerCache } from './renderer-prepare-phase-texture-sampler-cache.ts';

interface RendererPreparePhaseMaterialRecord {
    parametersArray: Float32Array;
    parametersBuffer: RenderDeviceBuffer;
    parametersSourceVersion: number;
    shader: MaterialShaderDescriptor | null;
    textureViews: GPUTextureView[];
    samplers: GPUSampler[];
    bindGroup: GPUBindGroup | null;
}

class RendererPreparePhaseMaterialBindGroupCache {
    #renderDevice: RenderDevice;

    #textureCache: RendererPreparePhaseTextureCache;
    #textureSamplerCache: RendererPreparePhaseTextureSamplerCache;

    #fallbackTextureView: GPUTextureView;
    #fallbackSampler: GPUSampler;

    #bindGroupLayouts: Map<number, GPUBindGroupLayout>;

    #materialRecords: WeakMap<Material, RendererPreparePhaseMaterialRecord>;

    constructor(
        renderDevice: RenderDevice,
        textureCache: RendererPreparePhaseTextureCache,
        textureSamplerCache: RendererPreparePhaseTextureSamplerCache,
    ) {
        this.#renderDevice = renderDevice;

        this.#textureCache = textureCache;
        this.#textureSamplerCache = textureSamplerCache;

        const fallbackTexture = renderDevice.createMipmappedTexture(1, 1, 'rgba8unorm');
        fallbackTexture.writeBytes(new Uint8Array([255, 255, 255, 255]));

        this.#fallbackTextureView = fallbackTexture.view;

        const fallbackTextureSampler = new TextureSampler();

        this.#fallbackSampler = textureSamplerCache.getOrCreateSampler(fallbackTextureSampler);

        this.#bindGroupLayouts = new Map();

        this.#materialRecords = new WeakMap();
    }

    getOrCreateBindGroupLayout(material: Material) {
        if (material.shader.parametersByteSize === 0) {
            return null;
        }

        let bindGroupLayout = this.#bindGroupLayouts.get(material.shader.sampledTextureCount) ?? null;

        if (bindGroupLayout !== null) {
            return bindGroupLayout;
        }

        const bindGroupLayoutEntries: GPUBindGroupLayoutEntry[] = [
            {
                binding: 0,
                visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                buffer: { type: 'uniform' },
            },
        ];

        for (let textureIndex = 0; textureIndex < material.shader.sampledTextureCount; textureIndex++) {
            const textureBindingIndexBase = 2 * textureIndex;

            bindGroupLayoutEntries.push(
                {
                    binding: textureBindingIndexBase + 1,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { sampleType: 'float', viewDimension: '2d' },
                },
                {
                    binding: textureBindingIndexBase + 2,
                    visibility: GPUShaderStage.FRAGMENT,
                    sampler: { type: 'filtering' },
                },
            );
        }

        bindGroupLayout = this.#renderDevice.createBindGroupLayout({ entries: bindGroupLayoutEntries });

        this.#bindGroupLayouts.set(material.shader.sampledTextureCount, bindGroupLayout);

        return bindGroupLayout;
    }

    updateOrCreateBindGroup(material: Material) {
        const materialDriver = getMaterialDriver(material);

        const bindGroupLayout = this.getOrCreateBindGroupLayout(material);

        if (materialDriver === null || bindGroupLayout === null) {
            return null;
        }

        const materialRecord = this.#getOrCreateMaterialRecord(material);
        const materialVersion = materialDriver.updateVersion();

        if (materialRecord.parametersSourceVersion !== materialVersion) {
            materialDriver.writeParametersToArray(materialRecord.parametersArray);
            materialRecord.parametersBuffer.write(materialRecord.parametersArray, 0);

            materialRecord.parametersSourceVersion = materialVersion;
        }

        const materialTextures = materialDriver.collectTexturesInto([]);
        const materialTextureSamplers = materialDriver.collectTextureSamplersInto([]);

        if (materialRecord.shader !== material.shader) {
            materialRecord.shader = material.shader;
            materialRecord.textureViews.length = 0;
            materialRecord.samplers.length = 0;
            materialRecord.bindGroup = null;
        }

        const bindGroupEntries: GPUBindGroupEntry[] = [
            {
                binding: 0,
                resource: materialRecord.parametersBuffer.raw,
            },
        ];

        for (let textureIndex = 0; textureIndex < material.shader.sampledTextureCount; textureIndex++) {
            const materialTexture = materialTextures[textureIndex];
            const materialTextureSampler = materialTextureSamplers[textureIndex];

            let textureView = this.#fallbackTextureView;
            let sampler = this.#fallbackSampler;

            if (materialTexture !== null) {
                textureView = this.#textureCache.updateOrCreateTextureView(materialTexture) ?? textureView;
            }

            if (materialTextureSampler !== null) {
                sampler = this.#textureSamplerCache.getOrCreateSampler(materialTextureSampler);
            }

            if (textureView !== materialRecord.textureViews[textureIndex]) {
                materialRecord.textureViews[textureIndex] = textureView;
                materialRecord.bindGroup = null;
            }

            if (sampler !== materialRecord.samplers[textureIndex]) {
                materialRecord.samplers[textureIndex] = sampler;
                materialRecord.bindGroup = null;
            }

            const textureBindingIndexBase = 2 * textureIndex;

            bindGroupEntries.push(
                {
                    binding: textureBindingIndexBase + 1,
                    resource: textureView,
                },
                {
                    binding: textureBindingIndexBase + 2,
                    resource: sampler,
                },
            );
        }

        if (materialRecord.bindGroup === null) {
            materialRecord.bindGroup = this.#renderDevice.createBindGroup({
                layout: bindGroupLayout,
                entries: bindGroupEntries,
            });
        }

        return materialRecord.bindGroup;
    }

    #getOrCreateMaterialRecord(material: Material) {
        let materialRecord = this.#materialRecords.get(material) ?? null;

        if (materialRecord !== null) {
            return materialRecord;
        }

        const materialParametersByteSize = material.shader.parametersByteSize;
        const materialParametersArrayLength = materialParametersByteSize / Float32Array.BYTES_PER_ELEMENT;
        const materialParametersArray = new Float32Array(materialParametersArrayLength);
        const materialParametersBuffer = this.#renderDevice.createUniformBuffer(materialParametersByteSize);

        materialRecord = {
            parametersArray: materialParametersArray,
            parametersBuffer: materialParametersBuffer,
            parametersSourceVersion: -1,
            shader: null,
            textureViews: [],
            samplers: [],
            bindGroup: null,
        };

        this.#materialRecords.set(material, materialRecord);

        return materialRecord;
    }
}

export { RendererPreparePhaseMaterialBindGroupCache };
