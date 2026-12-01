import importlib.util
from pathlib import Path
import unittest
import numpy as np
from PIL import Image

spec = importlib.util.spec_from_file_location("audit", Path(__file__).with_name("orientation-audit.py"))
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)

class OrientationTests(unittest.TestCase):
    def test_all_exif_combinations(self):
        image = Image.fromarray(np.arange(15, dtype=np.uint8).reshape(3, 5))
        for o in range(1, 9):
            for angle in audit.ANGLES:
                result = audit.composed_orientation(o, angle)
                left = audit.apply_orientation(image, result)
                right = audit.apply_orientation(image, o).rotate(-angle, expand=True)
                self.assertEqual(left.size, right.size)
                self.assertEqual(left.tobytes(), right.tobytes())

    def test_landmark_votes(self):
        boxes = np.array([[0,0,50,50,.9]])
        points = np.array([[[10,10],[30,10],[20,20],[12,30],[28,30]]])
        self.assertEqual(audit.score_faces(boxes,points)[1],1)
        self.assertEqual(audit.score_faces(boxes,-points)[1],0)
        self.assertEqual(audit.score_faces(boxes,points[:,:,[1,0]])[1],0)

if __name__ == "__main__":
    unittest.main()
