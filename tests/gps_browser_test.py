"""Run with Python Playwright and Chromium (optionally set CHROMIUM_PATH)."""
import os
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
INIT = """
let clock = 1800000000000, watches = [], activeWatch;
Date.now = () => clock;
Object.defineProperty(navigator, 'geolocation', {value: {
  watchPosition(ok, error) { watches.push({ok, error}); return activeWatch = watches.length - 1; },
  clearWatch() { activeWatch = null; },
}});
window.emitFix = ({seconds, x, acc = 5, speed = null, sampleSeconds = seconds, watch = activeWatch}) => {
  clock = 1800000000000 + seconds * 1000;
  watches[watch].ok({timestamp: 1800000000000 + sampleSeconds * 1000,
    coords: { latitude: 0, longitude: x / 111195, accuracy: acc, speed }});
};
window.setVisible = visible => {
  Object.defineProperty(document, 'visibilityState', {value: visible ? 'visible' : 'hidden', configurable: true});
  document.dispatchEvent(new Event('visibilitychange'));
};
window.advance = seconds => { clock = 1800000000000 + seconds * 1000; update(); };
"""


class GpsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=ROOT))
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.pw = sync_playwright().start()
        path = os.environ.get('CHROMIUM_PATH')
        cls.browser = cls.pw.chromium.launch(executable_path=path, args=['--no-sandbox'])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        self.context = self.browser.new_context(viewport={'width': 320, 'height': 640}, service_workers='allow')
        self.page = self.context.new_page()
        self.page.add_init_script(INIT)
        self.page.goto(f'http://127.0.0.1:{self.server.server_port}/')
        self.page.evaluate("navigator.serviceWorker.ready")
        self.page.reload()
        self.page.on('dialog', lambda dialog: dialog.accept())
        self.page.locator('#startBtn').click()

    def tearDown(self):
        self.context.close()

    def emit(self, seconds, x, **kwargs):
        self.page.evaluate('window.emitFix', dict(seconds=seconds, x=x, **kwargs))

    def read(self, id):
        return self.page.locator('#' + id).text_content()

    def warm(self):
        self.emit(1, 0)
        self.emit(2, 0)
        self.emit(4, 20)
        self.assertEqual(self.read('distance'), '0.02')
        self.assertEqual(self.read('currentSpeed'), '36')

    def test_low_quality_and_duplicate_fixes_never_become_distance_anchor(self):
        self.warm()
        self.emit(5, 60, acc=200)
        self.emit(6, 60)
        self.emit(7, 70)
        self.emit(7, 95)
        self.emit(8, 80)
        self.assertEqual(self.read('distance'), '0.03')
        self.assertEqual(self.read('currentSpeed'), '36')

    def test_stale_speed_and_resume_do_not_bridge_a_signal_gap(self):
        self.warm()
        self.page.evaluate('window.advance(21)')
        self.assertEqual(self.read('currentSpeed'), '—')
        self.assertIn('انتظار', self.read('driveState'))
        self.emit(22, 150)
        self.emit(23, 160)
        self.emit(24, 170)
        self.assertEqual(self.read('distance'), '0.03')
        self.assertEqual(self.read('currentSpeed'), '36')

    def test_late_callback_from_old_watch_does_not_mutate_resumed_trip(self):
        self.warm()
        self.page.locator('#pauseBtn').click()
        self.page.locator('#pauseBtn').click()
        self.emit(5, 40, watch=0, acc=225)
        self.assertNotIn('225', self.read('gpsStatus'))
        self.emit(5.5, 50)
        self.emit(6, 55)
        self.emit(7, 65)
        self.assertEqual(self.read('distance'), '0.03')

    def test_background_fixes_are_ignored_and_saved_trip_keeps_legacy_units(self):
        self.warm()
        self.page.evaluate('window.setVisible(false)')
        self.assertEqual(self.read('currentSpeed'), '—')
        self.assertIn('ظاهرًا', self.read('gpsStatus'))
        self.emit(5, 200, watch=0)
        self.page.evaluate('window.setVisible(true)')
        self.emit(6, 220)
        self.emit(7, 230)
        self.emit(9, 250)
        self.assertEqual(self.read('distance'), '0.04')
        self.page.locator('#finishBtn').click()
        self.page.locator('#history.active').wait_for()
        trip = self.page.evaluate("JSON.parse(localStorage.getItem('carTripPwa.v5')).trips[0]")
        self.assertEqual(trip['km'], .04)
        self.assertEqual(trip['maxSpeed'], 36)
        self.assertEqual(trip['seconds'], 9)
        self.assertEqual(trip['type'], 'gps')

    def test_small_arabic_dashboard_renders_measured_speed_and_actions(self):
        self.warm()
        self.assertEqual(self.page.locator('html').get_attribute('dir'), 'rtl')
        self.assertEqual(self.read('currentSpeed'), '36')
        gauge = self.page.locator('.speedRing').bounding_box()
        stats = self.page.locator('.quickStats').bounding_box()
        self.assertLessEqual(gauge['y'] + gauge['height'], stats['y'])
        button = self.page.locator('#finishBtn').bounding_box()
        self.assertLessEqual(button['y'] + button['height'], 576)
        self.assertEqual(self.page.evaluate('document.documentElement.scrollWidth'), 320)
        if path := os.environ.get('CAR_TRIP_PREVIEW'):
            self.page.screenshot(path=path)


if __name__ == '__main__':
    unittest.main()
