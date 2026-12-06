const InputActionTransition = Object.freeze({
    NONE: 'NONE',
    STARTED: 'STARTED',
    CANCELED: 'CANCELED',
    COMPLETED: 'COMPLETED',
});

type InputActionTransition = (typeof InputActionTransition)[keyof typeof InputActionTransition];

export { InputActionTransition };
