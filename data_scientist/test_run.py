import unittest
import numpy as np
import pandas as pd
from data_scientist.run import cases, frame_for, decode

class DataTests(unittest.TestCase):
    def test_missing_and_quality(self):
        obs=pd.Series(['000050,1','999999,9','000020,2','000050,5'])
        a=decode(obs,0,1,999999,1)
        self.assertEqual(a.iloc[0],50)
        self.assertTrue(np.isnan(a.iloc[1]))
        self.assertTrue(np.isnan(a.iloc[2]))
        self.assertEqual(a.iloc[3],50)
    def test_exact_hour_and_year_boundaries(self):
        t=pd.to_datetime(['2024-12-31T23:00Z','2025-01-01T00:00Z','2025-01-01T02:00Z','2025-01-01T03:00Z'],utc=True)
        a=pd.DataFrame(dict(time_utc=t,station='x',vis_m=[40,50,80,100],temp_c=1,dew_c=1,wind_ms=2,slp_hpa=1012))
        f=frame_for(a,'x')
        tr,val,te=cases(f,1)
        self.assertEqual(len(val),0)
        self.assertEqual(list(te.target_m),[100])
        self.assertTrue(np.isnan(te.iloc[0].vis_lag1))
if __name__=='__main__': unittest.main()
