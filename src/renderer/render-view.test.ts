import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Scene, SceneNode } from '../scene/index.ts';

import { Camera, PerspectiveProjection } from '../cameras/index.ts';

import { RenderView } from './render-view.ts';
import { ToneMapper } from './tone-mapper.ts';

function createCamera() {
    return new Camera(new PerspectiveProjection(1, 0.5, 100));
}

function createInvalidScenes() {
    return [null, undefined, {}, new Scene().root, createCamera()];
}

function createInvalidCameras() {
    return [null, undefined, {}, new SceneNode(), new PerspectiveProjection(1, 0.5, 100)];
}

describe('RenderView', () => {
    describe('constructor()', () => {
        it('stores the given scene and camera', () => {
            const scene = new Scene();
            const camera = createCamera();

            const renderView = new RenderView(scene, camera);

            assert.equal(renderView.scene, scene);
            assert.equal(renderView.camera, camera);
        });

        it('creates a render view with a clear color of its own that is a dark gray', () => {
            const { clearColor } = new RenderView(new Scene(), createCamera());

            assert.deepEqual([clearColor.r, clearColor.g, clearColor.b], [0.03125, 0.03125, 0.03125]);
            assert.notEqual(new RenderView(new Scene(), createCamera()).clearColor, clearColor);
        });

        it('creates a render view with an MSAA sample count of 4', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.equal(renderView.msaaSampleCount, 4);
        });

        it('creates a render view with the tone mapper PBR_NEUTRAL', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.equal(renderView.toneMapper, ToneMapper.PBR_NEUTRAL);
        });

        it('accepts a scene and a camera that another render view holds', () => {
            const scene = new Scene();
            const camera = createCamera();
            const renderViewA = new RenderView(scene, camera);

            const renderViewB = new RenderView(scene, camera);

            assert.equal(renderViewB.scene, renderViewA.scene);
            assert.equal(renderViewB.camera, renderViewA.camera);
        });

        it('throws for a scene that is not an instance of Scene', () => {
            const camera = createCamera();

            for (const scene of createInvalidScenes()) {
                // @ts-expect-error TS2345: The argument is deliberately not a scene.
                assert.throws(() => new RenderView(scene, camera), {
                    name: 'TypeError',
                    message: /^RenderView\.constructor: /,
                });
            }
        });

        it('throws for a camera that is not an instance of Camera', () => {
            const scene = new Scene();

            for (const camera of createInvalidCameras()) {
                // @ts-expect-error TS2345: The argument is deliberately not a camera.
                assert.throws(() => new RenderView(scene, camera), {
                    name: 'TypeError',
                    message: /^RenderView\.constructor: /,
                });
            }
        });
    });

    describe('scene', () => {
        it('throws on assignment', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.throws(() => Object.assign(renderView, { scene: new Scene() }), TypeError);
        });
    });

    describe('camera', () => {
        it('throws on assignment', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.throws(() => Object.assign(renderView, { camera: createCamera() }), TypeError);
        });
    });

    describe('msaaSampleCount', () => {
        it('throws on assignment', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.throws(() => Object.assign(renderView, { msaaSampleCount: 1 }), TypeError);
        });
    });

    describe('toneMapper', () => {
        it('throws on assignment', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.throws(() => Object.assign(renderView, { toneMapper: ToneMapper.ACES }), TypeError);
        });
    });

    describe('setScene()', () => {
        it('replaces the scene and keeps the camera and the tone mapper', () => {
            const camera = createCamera();
            const renderView = new RenderView(new Scene(), camera);
            const scene = new Scene();

            renderView.setToneMapper(ToneMapper.AGX);

            renderView.setScene(scene);

            assert.equal(renderView.scene, scene);
            assert.equal(renderView.camera, camera);
            assert.equal(renderView.toneMapper, ToneMapper.AGX);
        });

        it('returns this render view', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.equal(renderView.setScene(new Scene()), renderView);
        });

        it('throws for a value that is not an instance of Scene', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            for (const scene of createInvalidScenes()) {
                // @ts-expect-error TS2345: The argument is deliberately not a scene.
                assert.throws(() => renderView.setScene(scene), {
                    name: 'TypeError',
                    message: /^RenderView\.setScene: /,
                });
            }
        });

        it('keeps the previous scene when it throws', () => {
            const scene = new Scene();
            const renderView = new RenderView(scene, createCamera());

            // @ts-expect-error TS2345: The argument is deliberately not a scene.
            assert.throws(() => renderView.setScene(null), TypeError);

            assert.equal(renderView.scene, scene);
        });
    });

    describe('setCamera()', () => {
        it('replaces the camera and keeps the scene and the tone mapper', () => {
            const scene = new Scene();
            const renderView = new RenderView(scene, createCamera());
            const camera = createCamera();

            renderView.setToneMapper(ToneMapper.AGX);

            renderView.setCamera(camera);

            assert.equal(renderView.camera, camera);
            assert.equal(renderView.scene, scene);
            assert.equal(renderView.toneMapper, ToneMapper.AGX);
        });

        it('returns this render view', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.equal(renderView.setCamera(createCamera()), renderView);
        });

        it('throws for a value that is not an instance of Camera', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            for (const camera of createInvalidCameras()) {
                // @ts-expect-error TS2345: The argument is deliberately not a camera.
                assert.throws(() => renderView.setCamera(camera), {
                    name: 'TypeError',
                    message: /^RenderView\.setCamera: /,
                });
            }
        });

        it('keeps the previous camera when it throws', () => {
            const camera = createCamera();
            const renderView = new RenderView(new Scene(), camera);

            // @ts-expect-error TS2345: The argument is deliberately not a camera.
            assert.throws(() => renderView.setCamera(null), TypeError);

            assert.equal(renderView.camera, camera);
        });
    });

    describe('setMSAASampleCount()', () => {
        it('assigns each sample count that WebGPU permits', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            for (const msaaSampleCount of [1, 4] as const) {
                renderView.setMSAASampleCount(msaaSampleCount);

                assert.equal(renderView.msaaSampleCount, msaaSampleCount);
            }
        });

        it('returns this render view', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.equal(renderView.setMSAASampleCount(1), renderView);
        });

        it('throws for a value that is neither 1 nor 4', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            for (const msaaSampleCount of [0, 2, 8, -4, 1.5, NaN, '4', null, undefined]) {
                // @ts-expect-error TS2345: The argument is deliberately not a permitted sample count.
                assert.throws(() => renderView.setMSAASampleCount(msaaSampleCount), {
                    name: 'RangeError',
                    message: /^RenderView\.setMSAASampleCount: /,
                });
            }
        });

        it('keeps the previous sample count when it throws', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            renderView.setMSAASampleCount(1);

            // @ts-expect-error TS2345: The argument is deliberately not a permitted sample count.
            assert.throws(() => renderView.setMSAASampleCount(2), RangeError);

            assert.equal(renderView.msaaSampleCount, 1);
        });
    });

    describe('setToneMapper()', () => {
        it('assigns each tone mapper', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            for (const toneMapper of [ToneMapper.ACES, ToneMapper.AGX, ToneMapper.PBR_NEUTRAL]) {
                renderView.setToneMapper(toneMapper);

                assert.equal(renderView.toneMapper, toneMapper);
            }
        });

        it('returns this render view', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            assert.equal(renderView.setToneMapper(ToneMapper.ACES), renderView);
        });

        it('throws for a value that is not a tone mapper', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            for (const toneMapper of ['pbr_neutral', 'REINHARD', '', 0, null, undefined]) {
                // @ts-expect-error TS2345: The argument is deliberately not a tone mapper.
                assert.throws(() => renderView.setToneMapper(toneMapper), {
                    name: 'RangeError',
                    message: /^RenderView\.setToneMapper: /,
                });
            }
        });

        it('keeps the previous tone mapper when it throws', () => {
            const renderView = new RenderView(new Scene(), createCamera());

            renderView.setToneMapper(ToneMapper.ACES);

            // @ts-expect-error TS2345: The argument is deliberately not a tone mapper.
            assert.throws(() => renderView.setToneMapper('REINHARD'), RangeError);

            assert.equal(renderView.toneMapper, ToneMapper.ACES);
        });
    });
});
