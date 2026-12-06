import { Vector2, Vector3 } from '../math/index.ts';

import { getInputSourceDriver } from './input-source-drivers.ts';
import { getInputTriggerDriver } from './input-trigger-drivers.ts';
import { combineInputTriggerPhases } from './input-trigger-phase-combination.ts';
import { InputTriggerType } from './input-trigger-type.ts';
import { getInputActionPhasePriority } from './input-action-phase-priorities.ts';
import { InputActionPhase } from './input-action-phase.ts';
import { InputActionValueType } from './input-action-value-type.ts';
import { getInputActionStateDriver } from './input-action-state-drivers.ts';
import { createInputActionState } from './input-action-state-factory.ts';

import type { InputSystemControlArbiter } from './input-system-control-arbiter.ts';
import type { InputMappingContext } from './input-mapping-context.ts';
import type { InputMapping } from './input-mapping.ts';
import type { InputSystemMappingContextRegistry } from './input-system-mapping-context-registry.ts';
import type { InputAction } from './input-action.ts';

import type {
    InputControlReader,
    InputSourceValue,
    InputTrigger,
    InputMappingSource,
    InputActionReader,
    InputActionValue,
    InputActionState,
} from './types.ts';

interface InputMappingEvaluation {
    value: InputSourceValue;
    previousValueMagnitude: number;
    currentValueMagnitude: number;
    phase: InputActionPhase;
    evaluatedAtUpdate: number;
}

interface InputActionEvaluation<T extends InputActionValueType = InputActionValueType> {
    state: InputActionState<T>;
    value: InputActionValue;
    previousValueMagnitude: number;
    currentValueMagnitude: number;
    mappings: InputMapping[];
    evaluatedAtUpdate: number;
}

class InputSystemEvaluator {
    #mappingContextRegistry: InputSystemMappingContextRegistry;
    #controlArbiter: InputSystemControlArbiter;

    #mappingEvaluations: WeakMap<InputMapping, InputMappingEvaluation>;
    #actionEvaluations: Map<InputAction, InputActionEvaluation>;

    #updateIndex: number;

    #actionReader: InputActionReader;

    constructor(
        mappingContextRegistry: InputSystemMappingContextRegistry,
        controlArbiter: InputSystemControlArbiter,
    ) {
        this.#mappingContextRegistry = mappingContextRegistry;
        this.#controlArbiter = controlArbiter;

        this.#mappingEvaluations = new WeakMap();
        this.#actionEvaluations = new Map();

        this.#updateIndex = 0;

        this.#actionReader = { getPhase: (action) => this.#getActionPhase(action) };
    }

    // Mapping contexts -------------------------------------------------------

    excludeMappingContextControls(context: InputMappingContext) {
        for (const mapping of context.mappings()) {
            const mappingEvaluation = this.#getOrCreateMappingEvaluation(mapping);
            const mappingControlReader = this.#controlArbiter.prepareMappingControlReader(mapping);

            this.#computeMappingSourceValueInto(mappingEvaluation, mapping.source, mappingControlReader);
            this.#controlArbiter.excludeMappingControls(mapping);
        }
    }

    // Actions ----------------------------------------------------------------

    getActionState<T extends InputActionValueType>(action: InputAction<T>) {
        return this.#getOrCreateActionEvaluation(action).state;
    }

    // Lifecycle --------------------------------------------------------------

    update() {
        this.#updateIndex++;

        this.#collectActionMappings();

        for (const mapping of this.#mappingContextRegistry.mappings()) {
            this.#evaluateMapping(mapping);
        }

        for (const action of this.#actionEvaluations.keys()) {
            this.#evaluateAction(action);
        }
    }

    // Private ----------------------------------------------------------------

    #collectActionMappings() {
        for (const actionEvaluation of this.#actionEvaluations.values()) {
            actionEvaluation.mappings.length = 0;
        }

        for (const mapping of this.#mappingContextRegistry.mappings()) {
            const actionEvaluation = this.#getOrCreateActionEvaluation(mapping.action);

            actionEvaluation.mappings.push(mapping);
        }
    }

    #evaluateMapping(mapping: InputMapping) {
        const mappingEvaluation = this.#getOrCreateMappingEvaluation(mapping);
        const mappingWasEvaluatedPreviousUpdate = mappingEvaluation.evaluatedAtUpdate === this.#updateIndex - 1;
        const mappingIsEvaluated = mappingEvaluation.evaluatedAtUpdate === this.#updateIndex;

        if (mappingIsEvaluated) {
            return mappingEvaluation;
        }

        mappingEvaluation.evaluatedAtUpdate = this.#updateIndex;

        const mappingControlReader = this.#controlArbiter.prepareMappingControlReader(mapping);

        this.#computeMappingSourceValueInto(mappingEvaluation, mapping.source, mappingControlReader);

        for (const modifier of mapping.modifiers()) {
            const modifiedMappingValue = modifier.apply(mappingEvaluation.value);

            if (typeof modifiedMappingValue === 'number') {
                mappingEvaluation.value = modifiedMappingValue;
            }
        }

        if (mappingWasEvaluatedPreviousUpdate) {
            mappingEvaluation.previousValueMagnitude = mappingEvaluation.currentValueMagnitude;
        }
        else {
            mappingEvaluation.previousValueMagnitude = 0;
        }

        mappingEvaluation.currentValueMagnitude = getInputActionValueMagnitude(mappingEvaluation.value);
        mappingEvaluation.phase = this.#evaluatePhaseFromTriggers(
            mapping.triggers(),
            mappingEvaluation.previousValueMagnitude,
            mappingEvaluation.currentValueMagnitude,
        );

        if (mappingEvaluation.phase !== InputActionPhase.IDLE) {
            this.#controlArbiter.claimMappingControls(mapping);
        }

        return mappingEvaluation;
    }

    #getOrCreateMappingEvaluation(mapping: InputMapping) {
        let mappingEvaluation = this.#mappingEvaluations.get(mapping) ?? null;

        if (mappingEvaluation === null) {
            const mappingSourceValueType = mapping.source.valueType;
            let mappingSourceValue: InputSourceValue = 0;

            if (mappingSourceValueType === InputActionValueType.VECTOR2) {
                mappingSourceValue = new Vector2();
            }
            else if (mappingSourceValueType === InputActionValueType.VECTOR3) {
                mappingSourceValue = new Vector3();
            }

            mappingEvaluation = {
                value: mappingSourceValue,
                previousValueMagnitude: 0,
                currentValueMagnitude: 0,
                phase: InputActionPhase.IDLE,
                evaluatedAtUpdate: 0,
            };

            this.#mappingEvaluations.set(mapping, mappingEvaluation);
        }

        return mappingEvaluation;
    }

    #computeMappingSourceValueInto(
        mappingEvaluation: InputMappingEvaluation,
        mappingSource: InputMappingSource,
        mappingControlReader: InputControlReader,
    ) {
        if (mappingSource.valueType === InputActionValueType.NUMBER) {
            mappingEvaluation.value = getInputSourceDriver(mappingSource).getValue(mappingControlReader);

            return;
        }

        if (mappingSource.valueType === InputActionValueType.VECTOR2) {
            getInputSourceDriver(mappingSource).copyValueTo(
                mappingControlReader,
                mappingEvaluation.value as InputSourceValue<typeof InputActionValueType.VECTOR2>,
            );

            return;
        }

        if (mappingSource.valueType === InputActionValueType.VECTOR3) {
            getInputSourceDriver(mappingSource).copyValueTo(
                mappingControlReader,
                mappingEvaluation.value as InputSourceValue<typeof InputActionValueType.VECTOR3>,
            );

            return;
        }
    }

    #evaluateAction(action: InputAction) {
        const actionEvaluation = this.#getOrCreateActionEvaluation(action);
        const actionWasEvaluatedPreviousUpdate = actionEvaluation.evaluatedAtUpdate === this.#updateIndex - 1;
        const actionIsEvaluated = actionEvaluation.evaluatedAtUpdate === this.#updateIndex;

        if (actionIsEvaluated) {
            return actionEvaluation;
        }

        actionEvaluation.evaluatedAtUpdate = this.#updateIndex;

        const actionStateDriver = getInputActionStateDriver(actionEvaluation.state);

        let maxMappingPhase: InputActionPhase = InputActionPhase.IDLE;
        let prevailingMappingEvaluation: InputMappingEvaluation | null = null;

        for (const mapping of actionEvaluation.mappings) {
            const mappingEvaluation = this.#evaluateMapping(mapping);
            const mappingValueMagnitude = mappingEvaluation.currentValueMagnitude;
            const mappingPhase = mappingEvaluation.phase;

            if (getInputActionPhasePriority(maxMappingPhase) < getInputActionPhasePriority(mappingPhase)) {
                maxMappingPhase = mappingPhase;
            }

            if (mappingPhase !== InputActionPhase.TRIGGERED || mappingValueMagnitude === 0) {
                continue;
            }

            if (
                prevailingMappingEvaluation === null ||
                prevailingMappingEvaluation.currentValueMagnitude < mappingValueMagnitude
            ) {
                prevailingMappingEvaluation = mappingEvaluation;
            }
        }

        let actionPhase: InputActionPhase = maxMappingPhase;

        this.#computeActionValueInto(actionEvaluation, action.valueType, prevailingMappingEvaluation);

        if (typeof actionEvaluation.value !== 'boolean') {
            for (const modifier of action.modifiers()) {
                const modifiedActionValue = modifier.apply(actionEvaluation.value);

                if (typeof modifiedActionValue === 'number') {
                    actionEvaluation.value = modifiedActionValue;
                }
            }
        }

        if (actionWasEvaluatedPreviousUpdate) {
            actionEvaluation.previousValueMagnitude = actionEvaluation.currentValueMagnitude;
        }
        else {
            actionEvaluation.previousValueMagnitude = 0;
        }

        actionEvaluation.currentValueMagnitude = getInputActionValueMagnitude(actionEvaluation.value);

        const actionHasTriggers = action.triggers().next().done === false;

        if (actionHasTriggers) {
            actionPhase = this.#evaluatePhaseFromTriggers(
                action.triggers(),
                actionEvaluation.previousValueMagnitude,
                actionEvaluation.currentValueMagnitude,
            );
        }

        if (actionPhase === InputActionPhase.TRIGGERED) {
            actionStateDriver.setValue(actionEvaluation.value);
        }
        else {
            actionStateDriver.resetValue();
        }

        actionStateDriver.setPhase(actionPhase);

        return actionEvaluation;
    }

    #getOrCreateActionEvaluation<T extends InputActionValueType>(action: InputAction<T>) {
        let actionEvaluation = this.#actionEvaluations.get(action) ?? null;

        if (actionEvaluation === null) {
            const actionValueType = action.valueType;
            let actionValue: InputActionValue = false;

            if (actionValueType === InputActionValueType.NUMBER) {
                actionValue = 0;
            }
            else if (actionValueType === InputActionValueType.VECTOR2) {
                actionValue = new Vector2();
            }
            else if (actionValueType === InputActionValueType.VECTOR3) {
                actionValue = new Vector3();
            }

            actionEvaluation = {
                state: createInputActionState(action.valueType),
                value: actionValue,
                previousValueMagnitude: 0,
                currentValueMagnitude: 0,
                mappings: [],
                evaluatedAtUpdate: 0,
            };

            this.#actionEvaluations.set(action, actionEvaluation);
        }

        return actionEvaluation as InputActionEvaluation<T>;
    }

    #computeActionValueInto(
        actionEvaluation: InputActionEvaluation,
        actionValueType: InputActionValueType,
        mappingEvaluation: InputMappingEvaluation | null,
    ) {
        if (actionValueType === InputActionValueType.BOOLEAN) {
            actionEvaluation.value = mappingEvaluation !== null;

            return;
        }

        if (actionValueType === InputActionValueType.NUMBER) {
            if (mappingEvaluation === null) {
                actionEvaluation.value = 0;
            }
            else {
                actionEvaluation.value = mappingEvaluation.value as InputSourceValue<typeof InputActionValueType.NUMBER>;
            }

            return;
        }

        if (actionValueType === InputActionValueType.VECTOR2) {
            const actionValue = actionEvaluation.value as InputActionValue<typeof InputActionValueType.VECTOR2>;

            if (mappingEvaluation === null) {
                actionValue.set(0, 0);
            }
            else {
                actionValue.copy(mappingEvaluation.value as InputSourceValue<typeof InputActionValueType.VECTOR2>);
            }

            return;
        }

        if (actionValueType === InputActionValueType.VECTOR3) {
            const actionValue = actionEvaluation.value as InputActionValue<typeof InputActionValueType.VECTOR3>;

            if (mappingEvaluation === null) {
                actionValue.set(0, 0, 0);
            }
            else {
                actionValue.copy(mappingEvaluation.value as InputSourceValue<typeof InputActionValueType.VECTOR3>);
            }
        }
    }

    #evaluatePhaseFromTriggers(
        triggers: Iterable<InputTrigger>,
        previousValueMagnitude: number,
        currentValueMagnitude: number,
    ) {
        let maxExplicitPhase: InputActionPhase | null = null;
        let minImplicitPhase: InputActionPhase | null = null;
        let maxBlockerPhase: InputActionPhase | null = null;

        for (const trigger of triggers) {
            const triggerPhase = getInputTriggerDriver(trigger).getPhase(
                previousValueMagnitude,
                currentValueMagnitude,
                this.#actionReader,
            );

            if (trigger.type === InputTriggerType.EXPLICIT) {
                if (
                    maxExplicitPhase === null ||
                    getInputActionPhasePriority(triggerPhase) > getInputActionPhasePriority(maxExplicitPhase)
                ) {
                    maxExplicitPhase = triggerPhase;
                }
            }
            else if (trigger.type === InputTriggerType.IMPLICIT) {
                if (
                    minImplicitPhase === null ||
                    getInputActionPhasePriority(triggerPhase) < getInputActionPhasePriority(minImplicitPhase)
                ) {
                    minImplicitPhase = triggerPhase;
                }
            }
            else if (trigger.type === InputTriggerType.BLOCKER) {
                if (
                    maxBlockerPhase === null ||
                    getInputActionPhasePriority(triggerPhase) > getInputActionPhasePriority(maxBlockerPhase)
                ) {
                    maxBlockerPhase = triggerPhase;
                }
            }
        }

        return combineInputTriggerPhases(
            maxExplicitPhase,
            minImplicitPhase,
            maxBlockerPhase,
            currentValueMagnitude,
        );
    }

    #getActionPhase(action: InputAction) {
        return this.#evaluateAction(action).state.phase;
    }
}

function getInputActionValueMagnitude(value: InputActionValue) {
    if (typeof value === 'number') {
        return Math.abs(value);
    }

    if (typeof value === 'boolean') {
        return Number(value);
    }

    return value.length;
}

export { InputSystemEvaluator };
