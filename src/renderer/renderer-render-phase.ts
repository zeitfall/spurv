import type { RenderDevice } from '../gpu/index.ts';

import { ShaderBindGroupIndex } from '../shaders/index.ts';

import type {
    RenderFramePacket,
    RenderFrameResources,
    RenderFrameDrawList,
} from './types.ts';

class RendererRenderPhase {
    #renderDevice: RenderDevice;
    #canvasContext: GPUCanvasContext;

    #hdrColorAttachment: GPURenderPassColorAttachment;
    #depthStencilAttachment: GPURenderPassDepthStencilAttachment;
    #mainRenderPassDescriptor: GPURenderPassDescriptor;

    #boundVertexBuffers: GPUBuffer[];

    #canvasTextureViewDescriptor: GPUTextureViewDescriptor;
    #canvasColorAttachment: GPURenderPassColorAttachment;
    #toneMappingRenderPassDescriptor: GPURenderPassDescriptor;

    constructor(renderDevice: RenderDevice, canvasContext: GPUCanvasContext) {
        this.#renderDevice = renderDevice;
        this.#canvasContext = canvasContext;

        this.#hdrColorAttachment = {
            // @ts-expect-error TS2322: Each frame assigns the view of the HDR texture from its frame resources.
            view: null,
            clearValue: [0, 0, 0, 1],
            loadOp: 'clear',
            storeOp: 'store',
        };

        this.#depthStencilAttachment = {
            // @ts-expect-error TS2322: Each frame assigns the view of the depth texture from its frame resources.
            view: null,
            depthClearValue: 0,
            depthLoadOp: 'clear',
            depthStoreOp: 'store',
        };

        this.#mainRenderPassDescriptor = {
            colorAttachments: [this.#hdrColorAttachment],
            depthStencilAttachment: this.#depthStencilAttachment,
        };

        this.#boundVertexBuffers = [];

        this.#canvasTextureViewDescriptor = { format: renderDevice.preferredCanvasViewFormat };

        this.#canvasColorAttachment = {
            // @ts-expect-error TS2322: The texture of the canvas exists only within a frame, which assigns its view.
            view: null,
            loadOp: 'clear',
            storeOp: 'store',
        };

        this.#toneMappingRenderPassDescriptor = {
            colorAttachments: [this.#canvasColorAttachment],
        };
    }

    execute(
        framePacket: RenderFramePacket,
        frameResources: RenderFrameResources,
        frameDrawList: RenderFrameDrawList,
    ) {
        const commandEncoder = this.#renderDevice.createCommandEncoder();

        this.#encodeMainRenderPass(commandEncoder, framePacket, frameResources, frameDrawList);
        this.#encodeToneMappingRenderPass(commandEncoder, frameResources);

        this.#renderDevice.submitCommandBuffers(commandEncoder.finish());
    }

    #encodeMainRenderPass(
        commandEncoder: GPUCommandEncoder,
        framePacket: RenderFramePacket,
        frameResources: RenderFrameResources,
        frameDrawList: RenderFrameDrawList,
    ) {
        this.#hdrColorAttachment.view = frameResources.hdrTextureView;
        // @ts-expect-error TS2345: Argument of type 'GPUColor | undefined' is not assignable to parameter of type 'ArrayLike<number>'.
        framePacket.clearColor.writeToArray(this.#hdrColorAttachment.clearValue);

        this.#depthStencilAttachment.view = frameResources.depthTextureView;

        const renderPass = commandEncoder.beginRenderPass(this.#mainRenderPassDescriptor);

        renderPass.setBindGroup(ShaderBindGroupIndex.CAMERA, frameResources.cameraBindGroup);
        renderPass.setBindGroup(ShaderBindGroupIndex.INSTANCES, frameResources.instanceBindGroup);
        renderPass.setBindGroup(ShaderBindGroupIndex.LIGHTS, frameResources.lightsBindGroup);

        this.#boundVertexBuffers.length = 0;

        let boundRenderPipeline: GPURenderPipeline | null = null;
        let boundMaterialBindGroup: GPUBindGroup | null = null;
        let boundIndexBuffer: GPUBuffer | null = null;

        for (let drawIndex = 0; drawIndex < frameDrawList.drawCount; drawIndex++) {
            const instanceIndex = frameDrawList.drawIndexToInstanceIndex[drawIndex];
            const batchIndex = frameDrawList.drawIndexToBatchIndex[drawIndex];
            const batchRecord = frameResources.batchRecords[batchIndex];

            if (boundRenderPipeline !== batchRecord.renderPipeline) {
                renderPass.setPipeline(batchRecord.renderPipeline);

                boundRenderPipeline = batchRecord.renderPipeline;
            }

            if (batchRecord.materialBindGroup !== null && boundMaterialBindGroup !== batchRecord.materialBindGroup) {
                renderPass.setBindGroup(ShaderBindGroupIndex.MATERIAL, batchRecord.materialBindGroup);

                boundMaterialBindGroup = batchRecord.materialBindGroup;
            }

            const vertexBufferCount = batchRecord.vertexBuffers.length;

            for (let vertexBufferIndex = 0; vertexBufferIndex < vertexBufferCount; vertexBufferIndex++) {
                const vertexBuffer = batchRecord.vertexBuffers[vertexBufferIndex];

                if (this.#boundVertexBuffers[vertexBufferIndex] !== vertexBuffer) {
                    renderPass.setVertexBuffer(vertexBufferIndex, vertexBuffer);

                    this.#boundVertexBuffers[vertexBufferIndex] = vertexBuffer;
                }
            }

            if (batchRecord.indexBuffer === null || batchRecord.indexFormat === null) {
                renderPass.draw(batchRecord.drawCount, 1, 0, instanceIndex);
            }
            else {
                if (boundIndexBuffer !== batchRecord.indexBuffer) {
                    renderPass.setIndexBuffer(batchRecord.indexBuffer, batchRecord.indexFormat);

                    boundIndexBuffer = batchRecord.indexBuffer;
                }

                renderPass.drawIndexed(batchRecord.drawCount, 1, 0, 0, instanceIndex);
            }
        }

        renderPass.end();
    }

    #encodeToneMappingRenderPass(commandEncoder: GPUCommandEncoder, frameResources: RenderFrameResources) {
        const canvasTexture = this.#canvasContext.getCurrentTexture();

        this.#canvasColorAttachment.view = canvasTexture.createView(this.#canvasTextureViewDescriptor);

        const renderPass = commandEncoder.beginRenderPass(this.#toneMappingRenderPassDescriptor);

        renderPass.setBindGroup(0, frameResources.hdrTextureBindGroup);
        renderPass.setPipeline(frameResources.toneMappingRenderPipeline);
        renderPass.draw(3);

        renderPass.end();
    }
}

export { RendererRenderPhase };
