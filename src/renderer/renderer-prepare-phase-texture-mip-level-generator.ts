import type { RenderDevice, RenderDeviceTexture } from '../gpu/index.ts';

import type { ShaderDescriptor } from '../shaders/index.ts';

class RendererPreparePhaseTextureMipLevelGenerator {
    #renderDevice: RenderDevice;

    #sampler: GPUSampler;

    #bindGroupLayout: GPUBindGroupLayout;

    #shaderModule: GPUShaderModule;

    #renderPipelineLayout: GPUPipelineLayout;
    #renderPipelines: Map<GPUTextureFormat, GPURenderPipeline>;

    constructor(renderDevice: RenderDevice) {
        this.#renderDevice = renderDevice;

        this.#sampler = renderDevice.createSampler({ minFilter: 'linear' });

        this.#bindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { sampleType: 'float', viewDimension: '2d' },
                },
                {
                    binding: 1,
                    visibility: GPUShaderStage.FRAGMENT,
                    sampler: { type: 'filtering' },
                },
            ],
        });

        this.#shaderModule = renderDevice.createShaderModule(TEXTURE_MIP_LEVEL_GENERATOR_SHADER.code);

        this.#renderPipelineLayout = renderDevice.createPipelineLayout({
            bindGroupLayouts: [this.#bindGroupLayout],
        });

        this.#renderPipelines = new Map();
    }

    generate(texture: RenderDeviceTexture) {
        const commandEncoder = this.#renderDevice.createCommandEncoder();

        const renderPipeline = this.#getOrCreateRenderPipeline(texture.raw.format);

        for (let mipLevel = 1; mipLevel < texture.raw.mipLevelCount; mipLevel++) {
            const bindGroup = this.#renderDevice.createBindGroup({
                layout: this.#bindGroupLayout,
                entries: [
                    {
                        binding: 0,
                        resource: texture.createMipLevelView(mipLevel - 1),
                    },
                    {
                        binding: 1,
                        resource: this.#sampler,
                    },
                ],
            });

            const renderPass = commandEncoder.beginRenderPass({
                colorAttachments: [
                    {
                        view: texture.createMipLevelView(mipLevel),
                        loadOp: 'clear',
                        storeOp: 'store',
                    },
                ],
            });

            renderPass.setPipeline(renderPipeline);
            renderPass.setBindGroup(0, bindGroup);
            renderPass.draw(3);
            renderPass.end();
        }

        this.#renderDevice.submitCommandBuffers(commandEncoder.finish());
    }

    #getOrCreateRenderPipeline(textureFormat: GPUTextureFormat) {
        let renderPipeline = this.#renderPipelines.get(textureFormat) ?? null;

        if (renderPipeline !== null) {
            return renderPipeline;
        }

        renderPipeline = this.#renderDevice.createRenderPipeline({
            layout: this.#renderPipelineLayout,
            vertex: {
                module: this.#shaderModule,
                entryPoint: TEXTURE_MIP_LEVEL_GENERATOR_SHADER.vertexStageEntryPoint,
            },
            fragment: {
                module: this.#shaderModule,
                entryPoint: TEXTURE_MIP_LEVEL_GENERATOR_SHADER.fragmentStageEntryPoint,
                targets: [{ format: textureFormat }],
            },
        });

        this.#renderPipelines.set(textureFormat, renderPipeline);

        return renderPipeline;
    }
}

const TEXTURE_MIP_LEVEL_GENERATOR_SHADER_CODE = `
    struct VertexStageInput {
        @builtin(vertex_index) vertexIndex : u32,
    }

    struct VertexStageOutput {
        @builtin(position) position : vec4f,
        @location(0)       uv       : vec2f,
    }

    @vertex
    fn vertexStage(input : VertexStageInput) -> VertexStageOutput {
        var output : VertexStageOutput;

        let x = f32((input.vertexIndex & 2u) << 1u) - 1.0;
        let y = f32((input.vertexIndex & 1u) << 2u) - 1.0;

        output.position = vec4f(x, y, 0.0, 1.0);
        output.uv       = 0.5 * vec2f(1.0 + x, 1.0 - y);

        return output;
    }

    @group(0) @binding(0) var texture        : texture_2d<f32>;
    @group(0) @binding(1) var textureSampler : sampler;

    @fragment
    fn fragmentStage(input : VertexStageOutput) -> @location(0) vec4f {
        return textureSample(texture, textureSampler, input.uv);
    }
`;

const TEXTURE_MIP_LEVEL_GENERATOR_SHADER: Readonly<ShaderDescriptor> = Object.freeze({
    code: TEXTURE_MIP_LEVEL_GENERATOR_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
});

export { RendererPreparePhaseTextureMipLevelGenerator };
