import type {
    RenderFramePacket,
    RenderFrameResources,
    RenderFrameDrawList,
} from './types.ts';

class RendererQueuePhase {
    #renderPipelineToBatchCount: Map<GPURenderPipeline, number>;
    #sortedBatchIndices: number[];

    #batchIndexToInstanceCount: number[];
    #batchIndexToDrawOffset: number[];

    #frameDrawList: RenderFrameDrawList;

    constructor() {
        this.#renderPipelineToBatchCount = new Map();
        this.#sortedBatchIndices = [];

        this.#batchIndexToInstanceCount = [];
        this.#batchIndexToDrawOffset = [];

        this.#frameDrawList = {
            drawCount: 0,
            drawIndexToInstanceIndex: [],
            drawIndexToBatchIndex: [],
        };
    }

    execute(framePacket: RenderFramePacket, frameResources: RenderFrameResources) {
        this.#sortBatches(frameResources);
        this.#sortInstances(framePacket);

        return this.#frameDrawList;
    }

    // Step 1: a counting sort of the batches, in which the render pipelines are the buckets.
    #sortBatches(frameResources: RenderFrameResources) {
        this.#renderPipelineToBatchCount.clear();
        this.#sortedBatchIndices.length = 0;

        // Counts the batches of each render pipeline.
        for (const batchRecord of frameResources.batchRecords) {
            const renderPipelineBatchCount = this.#renderPipelineToBatchCount.get(batchRecord.renderPipeline) ?? 0;

            this.#renderPipelineToBatchCount.set(batchRecord.renderPipeline, renderPipelineBatchCount + 1);
        }

        let precedingBatchCount = 0;

        // Replaces each count with the position at which the batches of its render pipeline begin.
        for (const [renderPipeline, renderPipelineBatchCount] of this.#renderPipelineToBatchCount) {
            this.#renderPipelineToBatchCount.set(renderPipeline, precedingBatchCount);

            precedingBatchCount += renderPipelineBatchCount;
        }

        const batchCount = frameResources.batchRecords.length;

        // Places each batch at the next free position of its render pipeline.
        for (let batchIndex = 0; batchIndex < batchCount; batchIndex++) {
            const batchRecord = frameResources.batchRecords[batchIndex];
            const batchOffset = this.#renderPipelineToBatchCount.get(batchRecord.renderPipeline) ?? 0;

            this.#sortedBatchIndices[batchOffset] = batchIndex;
            this.#renderPipelineToBatchCount.set(batchRecord.renderPipeline, batchOffset + 1);
        }
    }

    // Step 2: a counting sort of the instances, in which the batches are the buckets, taken in the order of step 1.
    #sortInstances(framePacket: RenderFramePacket) {
        this.#batchIndexToInstanceCount.length = this.#sortedBatchIndices.length;
        this.#batchIndexToInstanceCount.fill(0);

        const instanceCount = framePacket.instanceCount;

        // Counts the instances of each batch.
        for (let instanceIndex = 0; instanceIndex < instanceCount; instanceIndex++) {
            const batchIndex = framePacket.instanceIndexToBatchIndex[instanceIndex];

            this.#batchIndexToInstanceCount[batchIndex]++;
        }

        let precedingInstanceCount = 0;

        // Computes the position at which the instances of each batch begin, visiting the batches in sorted order.
        for (const batchIndex of this.#sortedBatchIndices) {
            this.#batchIndexToDrawOffset[batchIndex] = precedingInstanceCount;

            precedingInstanceCount += this.#batchIndexToInstanceCount[batchIndex];
        }

        // Places each instance at the next free position of its batch.
        for (let instanceIndex = 0; instanceIndex < instanceCount; instanceIndex++) {
            const batchIndex = framePacket.instanceIndexToBatchIndex[instanceIndex];
            const drawIndex = this.#batchIndexToDrawOffset[batchIndex];

            this.#frameDrawList.drawIndexToInstanceIndex[drawIndex] = instanceIndex;
            this.#frameDrawList.drawIndexToBatchIndex[drawIndex] = batchIndex;
            this.#batchIndexToDrawOffset[batchIndex] = drawIndex + 1;
        }

        this.#frameDrawList.drawCount = instanceCount;
    }
}

export { RendererQueuePhase };
