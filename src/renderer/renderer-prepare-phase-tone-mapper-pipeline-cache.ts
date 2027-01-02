import type { RenderDevice } from '../gpu/index.ts';

import { getToneMapperShader } from './tone-mapper-shaders.ts';

import type { RendererPreparePhaseRenderTargetResources } from './renderer-prepare-phase-render-target-resources.ts';
import type { ToneMapper } from './tone-mapper.ts';

class RendererPreparePhaseToneMapperPipelineCache {
    #renderDevice: RenderDevice;

    #renderPipelineLayout: GPUPipelineLayout;
    #renderPipelines: Map<ToneMapper, GPURenderPipeline>;

    constructor(renderDevice: RenderDevice, renderTargetResources: RendererPreparePhaseRenderTargetResources) {
        this.#renderDevice = renderDevice;

        this.#renderPipelineLayout = renderDevice.createPipelineLayout({
            bindGroupLayouts: [renderTargetResources.hdrTextureBindGroupLayout],
        });

        this.#renderPipelines = new Map();
    }

    getOrCreateRenderPipeline(toneMapper: ToneMapper) {
        let renderPipeline = this.#renderPipelines.get(toneMapper) ?? null;

        if (renderPipeline !== null) {
            return renderPipeline;
        }

        const shader = getToneMapperShader(toneMapper);
        const shaderModule = this.#renderDevice.createShaderModule(shader.code);

        renderPipeline = this.#renderDevice.createRenderPipeline({
            layout: this.#renderPipelineLayout,
            vertex: {
                module: shaderModule,
                entryPoint: shader.vertexStageEntryPoint,
            },
            fragment: {
                module: shaderModule,
                entryPoint: shader.fragmentStageEntryPoint,
                targets: [{ format: this.#renderDevice.preferredCanvasViewFormat }],
            },
        });

        this.#renderPipelines.set(toneMapper, renderPipeline);

        return renderPipeline;
    }
}

export { RendererPreparePhaseToneMapperPipelineCache };
