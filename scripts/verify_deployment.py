"""Read-only smoke checks against a running evaluation Docker deployment."""
import json
import os
from urllib.error import HTTPError
from urllib.request import Request, urlopen

base = os.getenv('SMOKE_BASE_URL', 'http://127.0.0.1:8080')
routes = ['/', '/analyze', '/assistant', '/assessment', '/assistance', '/resources', '/help-centers', '/history', '/statistics', '/privacy', '/about', '/unknown']
for route in routes:
    with urlopen(base + route, timeout=15) as response:
        body = response.read().decode()
        assert response.status == 200 and 'lang="kk"' in body, route
        assert response.headers['X-Frame-Options'] == 'DENY', route
        assert "frame-ancestors 'none'" in response.headers['Content-Security-Policy'], route
for route in ['/health/live', '/health/ready', '/config/public', '/ai/status', '/resources', '/help-centers', '/assistance/status']:
    with urlopen(base + '/api/v1' + route, timeout=15) as response:
        result = json.load(response)
        assert result['success'] and result['request_id'], route
        assert response.headers['Cache-Control'] == 'no-store', route
        if route == '/config/public':
            assert result['data']['ai_enabled'] is False, 'This smoke test expects AI disabled'
            assert not any(word in json.dumps(result['data']).lower() for word in ['secret', 'api_key', 'password'])
request = Request(base + '/api/v1/analysis', data=json.dumps({'text':'Synthetic smoke fixture','consent':True}).encode(), headers={'Content-Type':'application/json'})
try:
    urlopen(request, timeout=15)
    raise AssertionError('Disabled provider unexpectedly returned success')
except HTTPError as error:
    assert error.code == 503
    assert json.load(error)['error']['code'] == 'AI_NOT_CONFIGURED'
print(f'PASS: {len(routes)} SPA routes, 7 API reads, security headers, honest disabled AI')
