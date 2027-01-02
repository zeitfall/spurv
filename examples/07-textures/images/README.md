# Images

The images of this directory are derived from materials of [ambientCG](https://ambientcg.com). ambientCG [publishes](https://docs.ambientcg.com/license) its materials under the license [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

Each directory holds the images of one material and is named after it:

| Directory          | Material                                                   |
| ------------------ | ---------------------------------------------------------- |
| `facade002`        | [Facade002](https://ambientcg.com/a/Facade002)             |
| `metal053b`        | [Metal053B](https://ambientcg.com/a/Metal053B)             |
| `painted-metal004` | [PaintedMetal004](https://ambientcg.com/a/PaintedMetal004) |
| `tiles012`         | [Tiles012](https://ambientcg.com/a/Tiles012)               |

The name of a file states its content:

- The files `base-color.jpg` and `emission.jpg` hold colors in the color space sRGB.
- The file `metallic-roughness.jpg` holds linear numbers. The channel green holds the roughness, and the channel blue holds the metallic value. The channel red is white and has no meaning.

ambientCG provides the roughness and the metallic value as separate images, which `metallic-roughness.jpg` combines. `Tiles012` has no image of the metallic value, so the channel blue of its file is 0.

The dark tiles in `tiles012/base-color.jpg` are lighter than those of the original material. This change reduces the contrast of the floor.
