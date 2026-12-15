import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FakeCanvasContext } from './fake-canvas-context.ts';
import { createFakeCanvas } from './create-fake-canvas.ts';

describe('createFakeCanvas()', () => {
    it('creates a canvas with the given width and height', () => {
        const canvasElement = createFakeCanvas(64, 32);

        assert.equal(canvasElement.width, 64);
        assert.equal(canvasElement.height, 32);
    });

    it('provides a fake WebGPU context that refers to the canvas', () => {
        const canvasElement = createFakeCanvas(64, 32);

        const canvasContext = canvasElement.getContext('webgpu');

        assert.ok(canvasContext instanceof FakeCanvasContext);
        assert.equal(canvasContext.canvas, canvasElement);
    });

    it('provides the same WebGPU context on every call', () => {
        const canvasElement = createFakeCanvas(64, 32);

        assert.equal(canvasElement.getContext('webgpu'), canvasElement.getContext('webgpu'));
    });

    it('provides no context of another type', () => {
        const canvasElement = createFakeCanvas(64, 32);

        assert.equal(canvasElement.getContext('2d'), null);
    });
});
