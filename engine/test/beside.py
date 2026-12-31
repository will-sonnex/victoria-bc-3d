"""`python -m engine.test.beside`: every shape that keeps light out for a tile next door faces outwards."""
import numpy as np

from ..beside import ball, block, cone

rings = [[0, 0], [4, 0], [4, 5], [2, 2], [0, 5]], [[0, 5], [2, 2], [4, 5], [4, 0], [0, 0]]
for (P, T), size in [(ball([9, 9, 9], (2, 3)), 37), (cone([5, 5, 5], 2, 6), 21), *((block(r, 0, 3), 42) for r in rings)]:
    a, b, c = (P[T[:, k]] for k in range(3)); v = np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6; assert v > size - 1, f"{v} m3 where {size} should be: some of it faces inwards"
print("all face outwards")
