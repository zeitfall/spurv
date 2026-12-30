import { Vector3 } from './vector3.ts';
import { Quaternion } from './quaternion.ts';
import { Matrix4 } from './matrix4.ts';

/**
 * A transformation in three-dimensional space, composed of a position, a rotation, and a scale.
 */
class Transform3D {
    #position: Vector3;
    #rotation: Quaternion;
    #scale: Vector3;
    #matrix: Matrix4;
    #matrixVersion: number;

    #snapshotPosition: Vector3;
    #snapshotRotation: Quaternion;
    #snapshotScale: Vector3;

    /**
     * Creates an identity transform.
     */
    constructor() {
        this.#position = new Vector3();
        this.#rotation = new Quaternion();
        this.#scale = new Vector3(1, 1, 1);
        this.#matrix = new Matrix4();
        this.#matrixVersion = 0;

        this.#snapshotPosition = this.#position.clone();
        this.#snapshotRotation = this.#rotation.clone();
        this.#snapshotScale = this.#scale.clone();
    }

    /**
     * The position of this transform.
     *
     * @remarks The position is in meters. Changes take effect at the next update of the matrix.
     */
    get position() {
        return this.#position;
    }

    /**
     * The rotation of this transform.
     *
     * @remarks Changes take effect at the next update of the matrix.
     */
    get rotation() {
        return this.#rotation;
    }

    /**
     * The scale factors of this transform along the X, Y, and Z axes.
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
     * Updates the matrix of this transform from its position, rotation, and scale.
     */
    updateMatrix() {
        const positionHasChanged = this.#position.notEquals(this.#snapshotPosition);
        const rotationHasChanged = this.#rotation.notEquals(this.#snapshotRotation);
        const scaleHasChanged = this.#scale.notEquals(this.#snapshotScale);

        if (positionHasChanged || rotationHasChanged || scaleHasChanged) {
            this.#matrix.compose(this.#position, this.#rotation, this.#scale);
            this.#matrixVersion++;

            this.#snapshotPosition.copy(this.#position);
            this.#snapshotRotation.copy(this.#rotation);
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
    copyMatrixTo(matrix: Matrix4) {
        return matrix.copy(this.#matrix);
    }
}

export { Transform3D };
