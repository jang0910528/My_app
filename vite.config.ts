import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { resolve } from 'node:path'

// base: './' 로 두면 어느 주소(하위 경로 포함)에 올려도 동작합니다.
// 앱 버전(배포 시각, 한국 시간) — 내 정보 맨 아래에 작게 표시해 휴대폰이 최신 버전인지 확인
const BUILD = new Date(Date.now() + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ')

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  build: {
    rollupOptions: {
      // 회원 앱(/)과 관리자 사이트(/admin/) 두 페이지를 함께 만듭니다.
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin/index.html'),
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // 관리자 사이트 주소는 회원 앱으로 바꿔치기하지 않습니다.
      workbox: {
        navigateFallbackDenylist: [/\/admin/],
        // PDF 보기(소식지)용 큰 파일은 처음 볼 때만 받음 → 새 버전 올릴 때 받는 양이 줄어 앱이 빨리 열림
        globIgnores: ['**/pdf-*.js'],
        importScripts: ['push-sw.js'],
        // 업체 사진·프로필 사진 등 공개 이미지는 한 번 받으면 휴대폰에 저장해 두고 바로 보여 줌
        runtimeCaching: [
          // 글꼴(Pretendard)은 화면에 필요한 글자 조각만 받아서 휴대폰에 저장
          {
            urlPattern: /\.woff2$/,
            handler: 'CacheFirst',
            options: { cacheName: 'ocs-fonts', expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } },
          },
          {
            urlPattern: /\/assets\/pdf-[\w-]+\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'ocs-pdf', expiration: { maxEntries: 4 } },
          },
          {
            urlPattern: /\/storage\/v1\/object\/public\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'ocs-images',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      includeAssets: ['favicon.png', 'logo.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'push-sw.js'],
      manifest: {
        name: '(사)해군OCS장교중앙회 동문수첩',
        short_name: 'OCS동문수첩',
        description: '(사)해군OCS장교중앙회 동문을 찾고 연결하는 동문수첩',
        lang: 'ko',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f8fafc',
        theme_color: '#1b6ad3',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
