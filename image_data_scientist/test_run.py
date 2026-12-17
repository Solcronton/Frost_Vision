import unittest
import pandas as pd
from image_data_scientist.run import align, available

class Alignment(unittest.TestCase):
    def test_prior_day_and_station_only(self):
        rows = pd.DataFrame({'station':['A','B'],'issue_utc':pd.to_datetime(['2025-02-03T04:00Z']*2,utc=True)})
        im = pd.DataFrame({'station':['A','A','B'],'image_day':pd.to_datetime(['2025-02-01','2025-02-03','2025-02-02'],utc=True),'image_r':[12,99,44]})
        match = available(align(rows,im),['image_r'])
        self.assertEqual(list(match.station),['A'])
        self.assertEqual(list(match.image_r),[12])
