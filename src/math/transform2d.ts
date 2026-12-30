import { Vector2 } from './vector2.ts';
import { Matrix3 } from './matrix3.ts';

/**
 * A transformation in two-dimensional space, composed of a position, a rotation, and a scale.
 */
class Transform2D {
    #position: Vector2;
    #rotation: number;
    #scale: Vector2;
    #matrix: Matrix3;
    #matrixVersion: number;

    #snapshotPosition: Vector2;
    #snapshotRotation: number;
    #snapshotScale: Vector2;

    /**
     * Creates an identity transform.
     */
    constructor() {
        this.#position = new Vector2();
        this.#rotation = 0;
        this.#scale = new Vector2(1, 1);
        this.#matrix = new Matrix3();
        this.#matrixVersion = 0;

        this.#snapshotPosition = this.#position.clone();
        this.#snapshotRotation = this.#rotation;
        this.#snapshotScale = this.#scale.clone();
    }

    /**
     * The position of this transform.
     *
     * @remarks Changes take effect at the next update of the matrix.
     */
    get position() {
        return this.#position;
    }

    /**
     * The rotation angle of this transform.
     *
     * @remarks The angle is in radians. A positive angle rotates the X axis toward the Y axis.
     * @remarks A new angle takes effect at the next update of the matrix.
     */
    get rotation() {
        return this.#rotation;
    }

    /**
     * The scale factors of this transform along the X and Y axes.
     *
     * @remarks Changes take effect at the next update of the matrix.
     */
    get scale() {
        return this.#scale;
    }

    /**
     * The counter that increases each time the matrix of this transform changes.
     *
     * @remarks Two readings that differ indicate a change, so the matrices need not be compared.
     * @remarks The matrix changes only in an update, so a new position, rotation, or scale alone leaves this
     * counter unchanged.
     */
    get matrixVersion() {
        return this.#matrixVersion;
    }

    /**
     * Sets this transform to the given rotation angle.
     *
     * @param rotation - The rotation angle.
     *
     * @remarks The angle is in radians. It takes effect at the next update of the matrix.
     */
    setRotation(rotation: number) {
        this.#rotation = rotation;

        return this;
    }

    /**
     * Updates the matrix of this transform from its position, rotation, and scale.
     */
    updateMatrix() {
        const positionHasChanged = this.#position.notEquals(this.#snapshotPosition);
        const rotationHasChanged = this.#rotation !== this.#snapshotRotation;
        const scaleHasChanged = this.#scale.notEquals(this.#snapshotScale);

        if (positionHasChanged || rotationHasChanged || scaleHasChanged) {
            this.#matrix.compose(this.#position, this.#rotation, this.#scale);
            this.#matrixVersion++;

            this.#snapshotPosition.copy(this.#position);
            this.#snapshotRotation = this.#rotation;
            this.#snapshotScale.copy(this.#scale);
        }
    }

    /**
     * Copies the matrix of this transform into the given matrix.
     *
     * @param matrix - The destination matrix.
     *
     * @returns The given matrix.
     *
     * @remarks The matrix is recomputed only by an update, so changes to the position, rotation,
     * or scale made since the last update are not reflected.
     */
    copyMatrixTo(matrix: Matrix3) {
        return matrix.copy(this.#matrix);
    }
}

export { Transform2D };
