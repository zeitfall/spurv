import type { RenderDevice } from '../gpu/index.ts';

import type { RenderFrameResources, RenderFrameDrawList } from './types.ts';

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
            clearValue: [1, 1, 1, 1],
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

    execute(frameResources: RenderFrameResources, frameDrawList: RenderFrameDrawList) {
        const commandEncoder = this.#renderDevice.createCommandEncoder();

        this.#encodeMainRenderPass(commandEncoder, frameResources, frameDrawList);
        this.#encodeToneMappingRenderPass(commandEncoder, frameResources);

        this.#renderDevice.submitCommandBuffers(commandEncoder.finish());
    }

    #encodeMainRenderPass(
        commandEncoder: GPUCommandEncoder,
        frameResources: RenderFrameResources,
        frameDrawList: RenderFrameDrawList,
    ) {
        this.#hdrColorAttachment.view = frameResources.hdrTextureView;
        this.#depthStencilAttachment.view = frameResources.depthTextureView;

        const renderPass = commandEncoder.beginRenderPass(this.#mainRenderPassDescriptor);

        renderPass.setBindGroup(0, frameResources.cameraBindGroup);
        renderPass.setBindGroup(1, frameResources.meshBindGroup);

        this.#boundVertexBuffers.length = 0;

        let boundRenderPipeline: GPURenderPipeline | null = null;
        let boundIndexBuffer: GPUBuffer | null = null;

        for (let drawIndex = 0; drawIndex < frameDrawList.drawCount; drawIndex++) {
            const meshIndex = frameDrawList.drawIndexToMeshIndex[drawIndex];
            const batchIndex = frameDrawList.drawIndexToBatchIndex[drawIndex];
            const batchRecord = frameResources.batchRecords[batchIndex];

            if (boundRenderPipeline !== batchRecord.renderPipeline) {
                renderPass.setPipeline(batchRecord.renderPipeline);

                boundRenderPipeline = batchRecord.renderPipeline;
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
                renderPass.draw(batchRecord.drawCount, 1, 0, meshIndex);
            }
            else {
                if (boundIndexBuffer !== batchRecord.indexBuffer) {
                    renderPass.setIndexBuffer(batchRecord.indexBuffer, batchRecord.indexFormat);

                    boundIndexBuffer = batchRecord.indexBuffer;
                }

                renderPass.drawIndexed(batchRecord.drawCount, 1, 0, 0, meshIndex);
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
