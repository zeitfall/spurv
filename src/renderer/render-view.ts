import { Color } from '../math/index.ts';

import { Scene } from '../scene/index.ts';

import { Camera } from '../cameras/index.ts';

import { ToneMapper } from './tone-mapper.ts';

const TONE_MAPPERS = Object.freeze(Object.values(ToneMapper));

/**
 * A view of a scene through a camera, together with the settings of the image that a renderer draws from it.
 */
class RenderView {
    #scene: Scene;
    #camera: Camera;

    #clearColor: Color;
    #msaaSampleCount: 1 | 4;
    #toneMapper: ToneMapper;

    /**
     * Creates a render view with the given scene and camera.
     *
     * @param scene - The scene of the render view.
     * @param camera - The camera through which the render view shows the scene.
     *
     * @throws TypeError if the given scene is not an instance of Scene, or if the given camera is not an instance
     * of Camera.
     *
     * @remarks The clear color of a new render view is a dark gray.
     * @remarks The MSAA sample count of a new render view is 4.
     * @remarks The tone mapper of a new render view is `PBR_NEUTRAL`.
     */
    constructor(scene: Scene, camera: Camera) {
        assertScene(scene, 'constructor');
        assertCamera(camera, 'constructor');

        this.#scene = scene;
        this.#camera = camera;

        this.#clearColor = new Color(0.03125, 0.03125, 0.03125);
        this.#msaaSampleCount = 4;
        this.#toneMapper = ToneMapper.PBR_NEUTRAL;
    }

    /**
     * The scene that this render view shows.
     */
    get scene() {
        return this.#scene;
    }

    /**
     * The camera through which this render view shows its scene.
     */
    get camera() {
        return this.#camera;
    }

    /**
     * The color that fills the image of this render view before its scene is drawn.
     *
     * @remarks The components are linear and are expected to be non-negative.
     * @remarks The tone mapper also maps the clear color, so a display shows a different color.
     * @remarks The exposure of the camera does not affect the clear color.
     */
    get clearColor() {
        return this.#clearColor;
    }

    /**
     * The number of samples per pixel that smooth the edges of geometry in the image of this render view.
     *
     * @remarks A sample count of 1 disables MSAA, so the edges appear as steps.
     */
    get msaaSampleCount() {
        return this.#msaaSampleCount;
    }

    /**
     * The tone mapper that maps the colors of this render view to the range that a display can show.
     */
    get toneMapper() {
        return this.#toneMapper;
    }

    /**
     * Sets this render view to the given scene.
     *
     * @param scene - The scene to show.
     *
     * @throws TypeError if the given scene is not an instance of Scene.
     */
    setScene(scene: Scene) {
        assertScene(scene, 'setScene');

        this.#scene = scene;

        return this;
    }

    /**
     * Sets this render view to the given camera.
     *
     * @param camera - The camera through which to show the scene.
     *
     * @throws TypeError if the given camera is not an instance of Camera.
     */
    setCamera(camera: Camera) {
        assertCamera(camera, 'setCamera');

        this.#camera = camera;

        return this;
    }

    /**
     * Sets this render view to the given MSAA sample count.
     *
     * @param msaaSampleCount - The number of samples per pixel.
     *
     * @throws RangeError if the given value is neither 1 nor 4.
     *
     * @remarks A sample count of 1 disables MSAA and can reduce the GPU memory that a frame requires.
     * @remarks The first frame after a change can take longer than the frames that follow it.
     */
    setMSAASampleCount(msaaSampleCount: 1 | 4) {
        if (msaaSampleCount !== 1 && msaaSampleCount !== 4) {
            throw new RangeError(`RenderView.setMSAASampleCount: expected an MSAA sample count of 1 or 4, received ${msaaSampleCount}.`);
        }

        this.#msaaSampleCount = msaaSampleCount;

        return this;
    }

    /**
     * Sets this render view to the given tone mapper.
     *
     * @param toneMapper - The tone mapper to apply.
     *
     * @throws RangeError if the given value is not a tone mapper.
     */
    setToneMapper(toneMapper: ToneMapper) {
        if (TONE_MAPPERS.includes(toneMapper) === false) {
            throw new RangeError(`RenderView.setToneMapper: expected a tone mapper, received ${toneMapper}.`);
        }

        this.#toneMapper = toneMapper;

        return this;
    }
}

function assertScene(scene: Scene, caller: string) {
    if (scene instanceof Scene === false) {
        throw new TypeError(`RenderView.${caller}: expected an instance of Scene, received a value of another type.`);
    }
}

function assertCamera(camera: Camera, caller: string) {
    if (camera instanceof Camera === false) {
        throw new TypeError(`RenderView.${caller}: expected an instance of Camera, received a value of another type.`);
    }
}

export { RenderView };
