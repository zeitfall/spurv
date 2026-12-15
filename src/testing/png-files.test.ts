import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';

import {
    encodePNG,
    decodePNG,
    readPNGFile,
    writePNGFile,
} from './png-files.ts';

const PNG_SIGNATURE = Object.freeze([137, 80, 78, 71, 13, 10, 26, 10]);

const FILTERED_IMAGE_PIXELS = Object.freeze([
    10, 10, 50, 50, 12, 100, 40, 60,
    100, 12, 60, 60, 200, 150, 90, 70,
]);

function createChunk(chunkType: string, chunkData: ArrayLike<number>) {
    const chunk = new Uint8Array(12 + chunkData.length);
    const chunkView = new DataView(chunk.buffer);

    chunkView.setUint32(0, chunkData.length);
    chunk.set(Buffer.from(chunkType, 'latin1'), 4);
    chunk.set(chunkData, 8);
    chunkView.setUint32(8 + chunkData.length, crc32(chunk.subarray(4, 8 + chunkData.length)));

    return chunk;
}

function createHeaderChunk(width: number, height: number, colorType = 6, interlaceMethod = 0) {
    const header = new Uint8Array(13);
    const headerView = new DataView(header.buffer);

    headerView.setUint32(0, width);
    headerView.setUint32(4, height);
    header[8] = 8;
    header[9] = colorType;
    header[12] = interlaceMethod;

    return createChunk('IHDR', header);
}

function createDataChunk(scanlines: ArrayLike<number>) {
    return createChunk('IDAT', deflateSync(Uint8Array.from(scanlines)));
}

function createPNG(...chunks: Uint8Array[]) {
    return Buffer.concat([
        Uint8Array.from(PNG_SIGNATURE),
        ...chunks,
        createChunk('IEND', []),
    ]);
}

function createFilteredPNG(filterType: number, filteredSecondRow: number[]) {
    return createPNG(
        createHeaderChunk(2, 2),
        createDataChunk([
            0, 10, 10, 50, 50, 12, 100, 40, 60,
            filterType, ...filteredSecondRow,
        ]),
    );
}

describe('encodePNG()', () => {
    it('writes the signature and a header with the size, a bit depth of 8, and the RGBA color type', () => {
        const image = { width: 3, height: 2, pixels: new Uint8Array(24) };

        const bytes = encodePNG(image);

        assert.deepEqual([...bytes.subarray(0, 8)], PNG_SIGNATURE);
        assert.deepEqual([...bytes.subarray(8, 29)], [
            0, 0, 0, 13,
            73, 72, 68, 82,
            0, 0, 0, 3,
            0, 0, 0, 2,
            8, 6, 0, 0, 0,
        ]);
    });

    it('throws when the number of pixel bytes does not match the size', () => {
        const image = { width: 3, height: 2, pixels: new Uint8Array(20) };

        assert.throws(() => encodePNG(image), RangeError);
    });
});

describe('decodePNG()', () => {
    it('restores the pixels that encodePNG() wrote', () => {
        const pixels = Uint8Array.from([
            0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
            255, 254, 253, 252, 128, 64, 32, 16, 1, 0, 255, 0,
        ]);

        const image = decodePNG(encodePNG({ width: 3, height: 2, pixels }));

        assert.equal(image.width, 3);
        assert.equal(image.height, 2);
        assert.deepEqual([...image.pixels], [...pixels]);
    });

    it('reconstructs a row of the filter type None', () => {
        const bytes = createFilteredPNG(0, [100, 12, 60, 60, 200, 150, 90, 70]);

        assert.deepEqual([...decodePNG(bytes).pixels], FILTERED_IMAGE_PIXELS);
    });

    it('reconstructs a row of the filter type Sub from the pixel to the left', () => {
        const bytes = createFilteredPNG(1, [100, 12, 60, 60, 100, 138, 30, 10]);

        assert.deepEqual([...decodePNG(bytes).pixels], FILTERED_IMAGE_PIXELS);
    });

    it('reconstructs a row of the filter type Up from the pixel above', () => {
        const bytes = createFilteredPNG(2, [90, 2, 10, 10, 188, 50, 50, 10]);

        assert.deepEqual([...decodePNG(bytes).pixels], FILTERED_IMAGE_PIXELS);
    });

    it('reconstructs a row of the filter type Average from the floor of the mean of the left and upper pixels', () => {
        const bytes = createFilteredPNG(3, [95, 7, 35, 35, 144, 94, 40, 10]);

        assert.deepEqual([...decodePNG(bytes).pixels], FILTERED_IMAGE_PIXELS);
    });

    it('reconstructs a row of the filter type Paeth with each of its three predictions and a tie', () => {
        const bytes = createFilteredPNG(4, [90, 2, 10, 10, 100, 50, 40, 10]);

        assert.deepEqual([...decodePNG(bytes).pixels], FILTERED_IMAGE_PIXELS);
    });

    it('treats the bytes above the first row and left of the first pixel as zeros', () => {
        const bytes = createPNG(
            createHeaderChunk(2, 1),
            createDataChunk([4, 10, 10, 50, 50, 2, 90, 246, 10]),
        );

        assert.deepEqual([...decodePNG(bytes).pixels], [10, 10, 50, 50, 12, 100, 40, 60]);
    });

    it('wraps a reconstructed byte around 256', () => {
        const bytes = createPNG(
            createHeaderChunk(1, 2),
            createDataChunk([0, 200, 0, 0, 0, 2, 100, 0, 0, 0]),
        );

        assert.deepEqual([...decodePNG(bytes).pixels], [200, 0, 0, 0, 44, 0, 0, 0]);
    });

    it('joins the data of several IDAT chunks', () => {
        const compressedData = deflateSync(Uint8Array.from([0, 1, 2, 3, 4, 0, 5, 6, 7, 8]));

        const bytes = createPNG(
            createHeaderChunk(1, 2),
            createChunk('IDAT', compressedData.subarray(0, 4)),
            createChunk('IDAT', compressedData.subarray(4)),
        );

        assert.deepEqual([...decodePNG(bytes).pixels], [1, 2, 3, 4, 5, 6, 7, 8]);
    });

    it('ignores chunks of other types', () => {
        const bytes = createPNG(
            createHeaderChunk(1, 1),
            createChunk('tEXt', Buffer.from('Comment\0text', 'latin1')),
            createDataChunk([0, 1, 2, 3, 4]),
        );

        assert.deepEqual([...decodePNG(bytes).pixels], [1, 2, 3, 4]);
    });

    it('throws for bytes without the PNG signature', () => {
        const bytes = createPNG(createHeaderChunk(1, 1), createDataChunk([0, 1, 2, 3, 4]));

        bytes[1] = 0;

        assert.throws(() => decodePNG(bytes), Error);
    });

    it('throws for a chunk whose checksum does not match', () => {
        const bytes = createPNG(createHeaderChunk(1, 1), createDataChunk([0, 1, 2, 3, 4]));

        bytes[20] = 2;

        assert.throws(() => decodePNG(bytes), Error);
    });

    it('throws for pixels other than 8-bit RGBA', () => {
        const bytes = createPNG(createHeaderChunk(1, 1, 2), createDataChunk([0, 1, 2, 3]));

        assert.throws(() => decodePNG(bytes), Error);
    });

    it('throws for an interlaced image', () => {
        const bytes = createPNG(createHeaderChunk(1, 1, 6, 1), createDataChunk([0, 1, 2, 3, 4]));

        assert.throws(() => decodePNG(bytes), Error);
    });

    it('throws for an unknown filter type', () => {
        const bytes = createPNG(createHeaderChunk(1, 1), createDataChunk([5, 1, 2, 3, 4]));

        assert.throws(() => decodePNG(bytes), Error);
    });

    it('throws for bytes without an IHDR chunk', () => {
        const bytes = createPNG(createDataChunk([0, 1, 2, 3, 4]));

        assert.throws(() => decodePNG(bytes), /expected an IHDR chunk/);
    });

    it('throws for image data that ends within a row', () => {
        const bytes = createPNG(createHeaderChunk(1, 2), createDataChunk([0, 1, 2, 3, 4, 0, 5, 6]));

        assert.throws(() => decodePNG(bytes), /expected 10 bytes of image data, received 8/);
    });

    it('throws for image data that ends before a row', () => {
        const bytes = createPNG(createHeaderChunk(1, 2), createDataChunk([0, 1, 2, 3, 4]));

        assert.throws(() => decodePNG(bytes), /expected 10 bytes of image data, received 5/);
    });

    it('throws for image data that exceeds the size', () => {
        const bytes = createPNG(createHeaderChunk(1, 1), createDataChunk([0, 1, 2, 3, 4, 0, 5, 6, 7, 8]));

        assert.throws(() => decodePNG(bytes), /expected 5 bytes of image data, received 10/);
    });
});

describe('readPNGFile()', () => {
    it('restores the image that writePNGFile() wrote', async () => {
        const directory = await mkdtemp(join(tmpdir(), 'spurv-png-files-'));
        const path = join(directory, 'image.png');
        const pixels = Uint8Array.from([255, 0, 0, 255, 0, 255, 0, 128]);

        try {
            await writePNGFile(path, { width: 2, height: 1, pixels });

            const image = await readPNGFile(path);

            assert.equal(image.width, 2);
            assert.equal(image.height, 1);
            assert.deepEqual([...image.pixels], [...pixels]);
        }
        finally {
            await rm(directory, { recursive: true });
        }
    });
});
