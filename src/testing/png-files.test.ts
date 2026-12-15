import assert from 'node:assert/strict';

import {
    mkdtemp,
    rm,
    writeFile,
} from 'node:fs/promises';

import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
    after,
    describe,
    it,
} from 'node:test';

import { crc32, deflateSync } from 'node:zlib';

import {
    encodePNG,
    decodePNG,
    readPNGFile,
    writePNGFile,
} from './png-files.ts';

const PNG_SIGNATURE = Object.freeze([137, 80, 78, 71, 13, 10, 26, 10]);

interface HeaderChunkOptions {
    colorType?: number;
    interlaceMethod?: number;
}

function createChunk(chunkType: string, chunkData: ArrayLike<number>) {
    const chunk = new Uint8Array(12 + chunkData.length);
    const chunkView = new DataView(chunk.buffer);

    chunkView.setUint32(0, chunkData.length);
    chunk.set(Buffer.from(chunkType, 'latin1'), 4);
    chunk.set(chunkData, 8);
    chunkView.setUint32(8 + chunkData.length, crc32(chunk.subarray(4, 8 + chunkData.length)));

    return chunk;
}

function createHeaderChunk(width: number, height: number, options: HeaderChunkOptions = {}) {
    const header = new Uint8Array(13);
    const headerView = new DataView(header.buffer);

    headerView.setUint32(0, width);
    headerView.setUint32(4, height);
    header[8] = 8;
    header[9] = options.colorType ?? 6;
    header[12] = options.interlaceMethod ?? 0;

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

async function createTemporaryDirectory() {
    const directory = await mkdtemp(join(tmpdir(), 'spurv-png-files-'));

    after(async () => {
        await rm(directory, { recursive: true });
    });

    return directory;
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

    it('reads rows of the filter type None unchanged', () => {
        const bytes = createPNG(
            createHeaderChunk(2, 2),
            createDataChunk([
                0, 10, 10, 50, 50, 12, 100, 40, 60,
                0, 100, 12, 60, 60, 200, 150, 90, 70,
            ]),
        );

        assert.deepEqual([...decodePNG(bytes).pixels], [
            10, 10, 50, 50, 12, 100, 40, 60,
            100, 12, 60, 60, 200, 150, 90, 70,
        ]);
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

        assert.throws(() => decodePNG(bytes), /expected the PNG signature/);
    });

    it('throws for a chunk whose checksum does not match', () => {
        const bytes = createPNG(createHeaderChunk(1, 1), createDataChunk([0, 1, 2, 3, 4]));

        bytes[20] = 2;

        assert.throws(() => decodePNG(bytes), /expected a valid checksum of the chunk IHDR/);
    });

    it('throws for pixels other than 8-bit RGBA', () => {
        const bytes = createPNG(createHeaderChunk(1, 1, { colorType: 2 }), createDataChunk([0, 1, 2, 3]));

        assert.throws(() => decodePNG(bytes), /expected 8-bit RGBA pixels, received bit depth 8, color type 2/);
    });

    it('throws for an interlaced image', () => {
        const bytes = createPNG(createHeaderChunk(1, 1, { interlaceMethod: 1 }), createDataChunk([0, 1, 2, 3, 4]));

        assert.throws(() => decodePNG(bytes), /expected no interlacing, received the interlace method 1/);
    });

    it('throws for a row of a filter type other than None', () => {
        const bytes = createPNG(createHeaderChunk(1, 2), createDataChunk([0, 1, 2, 3, 4, 1, 5, 6, 7, 8]));

        assert.throws(() => decodePNG(bytes), /expected the filter type None in row 1, received 1/);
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

describe('readPNGFile()', async () => {
    const directory = await createTemporaryDirectory();

    it('reads the size and the pixels of a PNG file', async () => {
        const path = join(directory, 'image.png');

        await writeFile(path, createPNG(createHeaderChunk(2, 1), createDataChunk([0, 255, 0, 0, 255, 0, 255, 0, 128])));

        const image = await readPNGFile(path);

        assert.equal(image.width, 2);
        assert.equal(image.height, 1);
        assert.deepEqual([...image.pixels], [255, 0, 0, 255, 0, 255, 0, 128]);
    });

    it('throws for a missing file', async () => {
        const path = join(directory, 'missing.png');

        await assert.rejects(readPNGFile(path), { code: 'ENOENT' });
    });

    it('throws for a file that is not a PNG file', async () => {
        const path = join(directory, 'text.png');

        await writeFile(path, 'text');

        await assert.rejects(readPNGFile(path), /expected the PNG signature/);
    });
});

describe('writePNGFile()', async () => {
    const directory = await createTemporaryDirectory();

    it('writes a PNG file from which readPNGFile() restores the image', async () => {
        const path = join(directory, 'image.png');
        const pixels = Uint8Array.from([255, 0, 0, 255, 0, 255, 0, 128]);

        await writePNGFile(path, { width: 2, height: 1, pixels });

        const image = await readPNGFile(path);

        assert.equal(image.width, 2);
        assert.equal(image.height, 1);
        assert.deepEqual([...image.pixels], [...pixels]);
    });

    it('replaces an existing file', async () => {
        const path = join(directory, 'existing.png');
        const pixels = Uint8Array.from([1, 2, 3, 4]);

        await writeFile(path, 'text');

        await writePNGFile(path, { width: 1, height: 1, pixels });

        const image = await readPNGFile(path);

        assert.deepEqual([...image.pixels], [...pixels]);
    });

    it('throws when the number of pixel bytes does not match the size', async () => {
        const path = join(directory, 'invalid.png');

        await assert.rejects(writePNGFile(path, { width: 3, height: 2, pixels: new Uint8Array(20) }), RangeError);
    });
});
