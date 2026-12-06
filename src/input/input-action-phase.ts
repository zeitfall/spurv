/**
 * The phases of an action, a mapping, or a trigger in one update.
 *
 * @remarks `IDLE` denotes that no input is in progress.
 * @remarks `ONGOING` denotes input that is in progress but does not yet satisfy the triggers.
 * @remarks `TRIGGERED` denotes input that satisfies the triggers.
 */
const InputActionPhase = Object.freeze({
    IDLE: 'IDLE',
    ONGOING: 'ONGOING',
    TRIGGERED: 'TRIGGERED',
});

type InputActionPhase = (typeof InputActionPhase)[keyof typeof InputActionPhase];

export { InputActionPhase };
