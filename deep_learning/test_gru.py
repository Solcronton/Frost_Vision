import unittest

import numpy as np

from deep_learning.train import GRU, metric


class TestGRU(unittest.TestCase):
    def test_derivatives(self):
        model = GRU(2, 4)
        rng = np.random.default_rng(1)
        x = rng.normal(size=(3, 6, 2))
        y = np.array([[.5, 0], [.8, 1], [.3, 0]])
        _, grad = model.loss_grad(x, y)
        eps = 1e-5
        for k, p in model.p.items():
            i = (0,) * p.ndim
            p[i] += eps
            a, _ = model.loss_grad(x, y)
            p[i] -= 2*eps
            b, _ = model.loss_grad(x, y)
            p[i] += eps
            self.assertAlmostEqual(grad[k][i], (a-b)/(2*eps), places=7)

    def test_threshold(self):
        m = metric(np.array([199, 200]), np.array([200, 200]), np.array([True, False]))
        self.assertEqual(m["brier"], 0)
        self.assertEqual(m["mae"], .5)


if __name__ == "__main__":
    unittest.main()
