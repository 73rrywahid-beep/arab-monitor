import unittest
from api.read import app

class ReaderBoundary(unittest.TestCase):
    def test_reject_external_url(self):
        with app.test_client() as c:
            self.assertEqual(c.get('/api/read?id=https://example.org').status_code,400)

    def test_require_same_site(self):
        with app.test_client() as c:
            for h in ({},{"X-Reader":"v2","Sec-Fetch-Site":"cross-site"}):
                self.assertEqual(c.get('/api/read?id=H249115aabf',headers=h).status_code,403)
