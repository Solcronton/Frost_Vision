"""Check that the packaged gallery and image benchmark agree with the manifest."""
import csv
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
class SatelliteAssets(unittest.TestCase):
    def test_gallery_and_benchmark_match_manifest(self):
        script=(ROOT/'site/imagery-data.js').read_text(encoding='utf-8').splitlines()
        gallery=json.loads(script[0].removeprefix('window.FROST_IMAGES = ').removesuffix(';'))
        benchmark=json.loads(script[1].removeprefix('window.FROST_IMAGE_BENCHMARK = ').removesuffix(';'))
        with (ROOT/'data/satellite_manifest.csv').open(encoding='utf-8',newline='') as f:
            items=[r for r in csv.DictReader(f) if r['status']=='ok']
        expected={(r['station'],r['sensor'],r['date_utc']):r for r in items}
        self.assertEqual(len(gallery),len(expected))
        self.assertEqual(len(items),benchmark['image_count'])
        self.assertEqual(len(benchmark['metrics']),6)
        self.assertEqual(benchmark['min_lag_days'],2)
        self.assertEqual(sum(r['n'] for r in benchmark['metrics']),benchmark['coverage']['test']['image_n'])
        for r in gallery:
            tile=expected.pop((r['station'],r['sensor'],r['date_utc']))
            self.assertEqual(r['tile_url'],tile['url'])
            self.assertTrue((ROOT/'site'/r['path']).is_file())
        self.assertFalse(expected)
