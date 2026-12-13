// 푸시 알림 수신 (서비스워커에 함께 실려 동작합니다)
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { title: '해군 OCS 동문수첩', body: event.data && event.data.text() } }
  const show = self.registration.showNotification(d.title || '해군 OCS 동문수첩', {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag,
    data: { link: d.link || '/notifications' },
  })
  const badge = self.navigator && self.navigator.setAppBadge && d.badge ? self.navigator.setAppBadge(d.badge).catch(() => {}) : Promise.resolve()
  event.waitUntil(Promise.all([show, badge]))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const link = (event.notification.data && event.notification.data.link) || '/notifications'
  const url = self.registration.scope + '#' + (link.startsWith('/') ? link : '/' + link)
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const w of wins) {
      if (w.url.startsWith(self.registration.scope) && !w.url.includes('/admin/')) {
        await w.focus()
        return w.navigate(url).catch(() => {})
      }
    }
    return self.clients.openWindow(url)
  })())
})
