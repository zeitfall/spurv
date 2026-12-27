import type { RenderDevice, RenderDeviceBuffer } from '../gpu/index.ts';

import {
    getGeometryIndexArray,
    getVertexAttributeArray,
    type Geometry,
    type VertexAttribute,
} from '../geometry/index.ts';

interface RendererPreparePhaseBufferRecord {
    buffer: RenderDeviceBuffer;
    sourceVersion: number;
}

class RendererPreparePhaseGeometryCache {
    #renderDevice: RenderDevice;

    #vertexBufferRecords: WeakMap<VertexAttribute, RendererPreparePhaseBufferRecord>;
    #indexBufferRecords: WeakMap<Geometry, RendererPreparePhaseBufferRecord>;

    constructor(renderDevice: RenderDevice) {
        this.#renderDevice = renderDevice;

        this.#vertexBufferRecords = new WeakMap();
        this.#indexBufferRecords = new WeakMap();
    }

    updateOrCreateVertexBuffer(attribute: VertexAttribute) {
        const attributeArray = getVertexAttributeArray(attribute);
        let vertexBufferRecord = this.#vertexBufferRecords.get(attribute) ?? null;

        if (vertexBufferRecord === null) {
            const vertexBuffer = this.#renderDevice.createVertexBuffer(attributeArray.byteLength);

            vertexBufferRecord = { buffer: vertexBuffer, sourceVersion: -1 };
            this.#vertexBufferRecords.set(attribute, vertexBufferRecord);
        }

        if (vertexBufferRecord.sourceVersion !== attribute.version) {
            vertexBufferRecord.buffer.resize(attributeArray.byteLength);
            vertexBufferRecord.buffer.write(attributeArray, 0);
            vertexBufferRecord.sourceVersion = attribute.version;
        }

        return vertexBufferRecord.buffer.raw;
    }

    updateOrCreateIndexBuffer(geometry: Geometry) {
        const indexArray = getGeometryIndexArray(geometry);
        let indexBufferRecord = this.#indexBufferRecords.get(geometry) ?? null;

        if (indexArray === null) {
            if (indexBufferRecord !== null) {
                indexBufferRecord.buffer.destroy();
                this.#indexBufferRecords.delete(geometry);
            }

            return null;
        }

        if (indexBufferRecord === null) {
            const indexBuffer = this.#renderDevice.createIndexBufferWithData(indexArray);

            indexBufferRecord = { buffer: indexBuffer, sourceVersion: geometry.version };
            this.#indexBufferRecords.set(geometry, indexBufferRecord);
        }
        else if (indexBufferRecord.sourceVersion !== geometry.version) {
            indexBufferRecord.buffer.destroy();

            indexBufferRecord.buffer = this.#renderDevice.createIndexBufferWithData(indexArray);
            indexBufferRecord.sourceVersion = geometry.version;
        }

        return indexBufferRecord.buffer.raw;
    }
}

export { RendererPreparePhaseGeometryCache };
