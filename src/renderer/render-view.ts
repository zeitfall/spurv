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
     * @remarks The tone mapper of a new render view is `PBR_NEUTRAL`.
     */
    constructor(scene: Scene, camera: Camera) {
        assertScene(scene, 'constructor');
        assertCamera(camera, 'constructor');

        this.#scene = scene;
        this.#camera = camera;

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
