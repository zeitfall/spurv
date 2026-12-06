/**
 * The controls of a mouse: its buttons, its motion, and its wheel.
 *
 * @remarks A button yields 1 while it is held and 0 otherwise.
 * @remarks `DELTA` and `WHEEL` yield a `Vector2` of the motion and of the scrolling since the previous update.
 * @remarks The controls that end in `_X` and `_Y` yield the components of that vector.
 * @remarks The controls that end in `_LEFT`, `_RIGHT`, `_UP`, and `_DOWN` yield the size of the motion or of the
 * scrolling in their direction, which is never negative.
 * @remarks Upward motion and upward scrolling yield a positive Y.
 * @remarks The motion and the scrolling are in pixels.
 */
const InputMouseDeviceControl = Object.freeze({
    LEFT_BUTTON: 'LEFT_BUTTON',
    RIGHT_BUTTON: 'RIGHT_BUTTON',
    MIDDLE_BUTTON: 'MIDDLE_BUTTON',
    BACK_BUTTON: 'BACK_BUTTON',
    FORWARD_BUTTON: 'FORWARD_BUTTON',

    DELTA: 'DELTA',
    DELTA_X: 'DELTA_X',
    DELTA_Y: 'DELTA_Y',
    DELTA_LEFT: 'DELTA_LEFT',
    DELTA_RIGHT: 'DELTA_RIGHT',
    DELTA_UP: 'DELTA_UP',
    DELTA_DOWN: 'DELTA_DOWN',

    WHEEL: 'WHEEL',
    WHEEL_X: 'WHEEL_X',
    WHEEL_Y: 'WHEEL_Y',
    WHEEL_LEFT: 'WHEEL_LEFT',
    WHEEL_RIGHT: 'WHEEL_RIGHT',
    WHEEL_UP: 'WHEEL_UP',
    WHEEL_DOWN: 'WHEEL_DOWN',
});

type InputMouseDeviceControl = (typeof InputMouseDeviceControl)[keyof typeof InputMouseDeviceControl];

export { InputMouseDeviceControl };
