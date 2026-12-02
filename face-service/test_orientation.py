import io
import unittest
from unittest.mock import patch
import numpy as np
from PIL import Image
import app

class OrientationTests(unittest.TestCase):
    def test_detector_only_and_all_four_rotations(self):
        # Asymmetric bright mark identifies the correct upright orientation.
        upright = Image.new("RGB", (80, 60))
        upright.putpixel((10, 10), (255, 255, 255))
        points = np.array([[10,10],[30,10],[20,20],[12,30],[28,30]],dtype=np.float32)
        def fake_detect(arr, detector):
            if arr.shape[:2] == (60,80) and arr[10,10].max() == 255:
                return [([0,0,50,50],.95,points)]
            return []
        for angle in (0,90,180,270):
            img = upright.rotate(angle,expand=True)
            data = io.BytesIO(); img.save(data,format="PNG")
            with patch.object(app,"models",(object(),None)),patch.object(app,"detect",fake_detect):
                result=app.orientation(data.getvalue())
            self.assertEqual(result["angle"],angle)
            self.assertEqual(result["status"],"upright" if angle==0 else "candidate")
    def test_no_face_is_uncertain(self):
        data=io.BytesIO();Image.new("RGB",(60,80)).save(data,format="PNG")
        with patch.object(app,"models",(object(),None)),patch.object(app,"detect",return_value=[]):
            self.assertEqual(app.orientation(data.getvalue())["status"],"review")

if __name__=="__main__":
    unittest.main()
