/**
 * The ways in which a trigger takes part in the decision whether its mapping or action is triggered.
 *
 * @remarks One triggered `EXPLICIT` trigger is enough for its mapping or action to be triggered.
 * @remarks Every `IMPLICIT` trigger of a mapping or an action must be triggered for it to be triggered.
 * @remarks A triggered `BLOCKER` trigger prevents its mapping or action from being triggered.
 */
const InputTriggerType = Object.freeze({
    EXPLICIT: 'EXPLICIT',
    IMPLICIT: 'IMPLICIT',
    BLOCKER: 'BLOCKER',
});

type InputTriggerType = (typeof InputTriggerType)[keyof typeof InputTriggerType];

export { InputTriggerType };
