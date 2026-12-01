"""Reference-sheet calibration: maps pixel coordinates of the orthographic concept images
(assets/ref/car-<id>-left/front/back.png) to model metres, and smooth curve interpolation for
traced profiles.

Calibrate per car with four numbers read off the images (see ARAC-KITI.md):
  side:  nose_px, tail_px (x of the bounding ends), ground_px (y of the tyre bottoms)
  front: centre_px (x of the symmetry line), ground_px; `k` = side px per front px
         (= side height / front height, ground to roof top).
"""
import bisect


class Ref:
    def __init__(self, side, front, back=None, length=3.3):
        self.side = side      # dict nose, tail, ground
        self.front = front    # dict centre, ground, k
        self.back = back or front
        self.length = length
        self.s = length / (side['tail'] - side['nose'])
        self.xc = (side['nose'] + side['tail']) / 2

    # side image (left side of the car: nose to the left of the image)
    def Y(self, x_px):
        return (x_px - self.xc) * self.s

    def Zs(self, y_px):
        return (self.side['ground'] - y_px) * self.s

    def side_pt(self, x_px, y_px):
        return self.Y(x_px), self.Zs(y_px)

    def side_px(self, Y, Z):
        return Y / self.s + self.xc, self.side['ground'] - Z / self.s

    # front / back images (symmetric cars: X sign is handled by the caller)
    def X(self, u_px, view='front'):
        v = self.front if view == 'front' else self.back
        return (u_px - v['centre']) * v['k'] * self.s

    def W(self, half_px, view='front'):
        v = self.front if view == 'front' else self.back
        return half_px * v['k'] * self.s

    def Zf(self, y_px, view='front'):
        v = self.front if view == 'front' else self.back
        return (v['ground'] - y_px) * v['k'] * self.s

    def front_px(self, X, Z, view='front'):
        v = self.front if view == 'front' else self.back
        return X / (v['k'] * self.s) + v['centre'], v['ground'] - Z / (v['k'] * self.s)


class Curve:
    """Monotone cubic (PCHIP) through traced points (x ascending): smooth, no overshoot."""

    def __init__(self, pts):
        pts = sorted(pts)
        self.x = [p[0] for p in pts]
        self.y = [p[1] for p in pts]
        n = len(pts)
        h = [self.x[i + 1] - self.x[i] for i in range(n - 1)]
        d = [(self.y[i + 1] - self.y[i]) / h[i] for i in range(n - 1)]
        m = [0.0] * n
        m[0], m[-1] = d[0], d[-1]
        for i in range(1, n - 1):
            if d[i - 1] * d[i] <= 0:
                m[i] = 0.0
            else:
                w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
                m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
        self.h, self.m = h, m

    def __call__(self, x):
        xs = self.x
        if x <= xs[0]:
            return self.y[0]
        if x >= xs[-1]:
            return self.y[-1]
        i = min(bisect.bisect_right(xs, x) - 1, len(xs) - 2)
        h = self.h[i]
        t = (x - xs[i]) / h
        t2, t3 = t * t, t * t * t
        return ((2 * t3 - 3 * t2 + 1) * self.y[i] + (t3 - 2 * t2 + t) * h * self.m[i]
                + (-2 * t3 + 3 * t2) * self.y[i + 1] + (t3 - t2) * h * self.m[i + 1])
