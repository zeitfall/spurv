/**
 * The types of the values of actions: a boolean, a number, a `Vector2`, or a `Vector3`.
 */
const InputActionValueType = Object.freeze({
    BOOLEAN: 'BOOLEAN',
    NUMBER: 'NUMBER',
    VECTOR2: 'VECTOR2',
    VECTOR3: 'VECTOR3',
});

type InputActionValueType = (typeof InputActionValueType)[keyof typeof InputActionValueType];

export { InputActionValueType };
