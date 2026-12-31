# What the engine needs

Nobody else's code, pictures or models are in this folder. It asks for these, each under its own licence, as their packages stated it on December 30, 2026:

| What | Where it's used | Licence |
|---|---|---|
| numpy | everything in Python | BSD 3-clause, with parts under 0BSD, MIT, Zlib and CC0 |
| shapely | outlines | BSD 3-clause |
| scipy, scikit-image | materials, light | BSD |
| pillow | pictures | MIT-CMU |
| fonttools | words as shapes | MIT |
| astc-encoder-py | packing pictures | MIT |
| embreex | rays | BSD 2-clause. It brings Intel's Embree along, which is under Apache 2.0 |
| OpenEXR | pictures with real light | BSD 3-clause |
| DejaVu fonts | words as shapes, read from the machine | Bitstream Vera's licence: free to use, change and pass on |
| Playwright | pictures in a browser, tests that need one | Apache 2.0 |

The clear sky in `kit/sky.npz` is a small table of numbers that was made once with Blender's model of the air. Pictures made with Blender are free of its licence, and nothing here needs Blender.
