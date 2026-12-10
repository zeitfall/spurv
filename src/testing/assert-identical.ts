import { AssertionError } from 'node:assert';

/**
 * Asserts that two arrays have equal length and that every element is identical to the expected element.
 *
 * @param actual - The elements to check.
 * @param expected - The reference elements.
 *
 * @throws AssertionError if the lengths differ or any element is not identical to the expected element.
 */
function assertArrayIdentical(actual: ArrayLike<unknown>, expected: ArrayLike<unknown>) {
    if (actual.length !== expected.length) {
        throw new AssertionError({
            message: `assertArrayIdentical: expected length ${expected.length}, received ${actual.length}.`,
            actual,
            expected,
            operator: 'assertArrayIdentical',
        });
    }

    for (let i = 0; i < expected.length; i++) {
        if (Object.is(actual[i], expected[i])) {
            continue;
        }

        throw new AssertionError({
            message: `assertArrayIdentical: expected element ${i} to be the reference element, received another value.`,
            actual,
            expected,
            operator: 'assertArrayIdentical',
        });
    }
}

export { assertArrayIdentical };
