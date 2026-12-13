"""dist/ 폴더를 Vercel 운영 주소(navy-ocs-dongmun.vercel.app)로 배포합니다.

사용법: npm run build && python3 scripts/deploy-vercel.py
VERCEL_TOKEN 환경변수에 Vercel 토큰이 있어야 합니다.
"""
import base64, json, os, time, urllib.request

PROJECT = 'navy-ocs-dongmun'
token = os.environ.get('VERCEL_TOKEN', '')
headers = {'Content-Type': 'application/json', **({'Authorization': f'Bearer {token}'} if token else {})}


def call(method, url, body=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body else None, headers=headers, method=method)
    with urllib.request.urlopen(req) as r:
        return json.load(r)


files = []
for root, _, names in os.walk('dist'):
    for n in names:
        p = os.path.join(root, n)
        files.append({'file': os.path.relpath(p, 'dist'), 'data': base64.b64encode(open(p, 'rb').read()).decode(), 'encoding': 'base64'})

d = call('POST', 'https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1',
         {'name': PROJECT, 'project': PROJECT, 'target': 'production', 'files': files, 'projectSettings': {'framework': None}})
print('배포 시작:', d['id'])
while True:
    state = call('GET', f"https://api.vercel.com/v13/deployments/{d['id']}")['readyState']
    if state in ('READY', 'ERROR', 'CANCELED'):
        break
    time.sleep(4)
print('결과:', state, f'https://{PROJECT}.vercel.app')
