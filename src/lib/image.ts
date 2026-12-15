/** 사진을 가운데 기준 정사각형으로 잘라 작은 JPEG 데이터로 만듭니다 (프로필 사진용, 보통 10~20KB) */
export function resizeImage(file: File, size = 384, quality = 0.88): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('사진 파일을 선택해 주세요.'))
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight)
      const sx = (img.naturalWidth - side) / 2
      const sy = (img.naturalHeight - side) / 2
      // 큰 사진을 한 번에 확 줄이면 흐릿·거칠어지므로 반씩 단계적으로 줄임 (선명하게)
      let src: CanvasImageSource = img
      let sxx = sx, syy = sy, cur = side
      while (cur / 2 >= size) {
        const step = document.createElement('canvas')
        step.width = step.height = Math.round(cur / 2)
        const sc = step.getContext('2d')!
        sc.imageSmoothingQuality = 'high'
        sc.drawImage(src, sxx, syy, cur, cur, 0, 0, step.width, step.height)
        src = step
        sxx = syy = 0
        cur = step.width
      }
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(src, sxx, syy, cur, cur, 0, 0, size, size)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('이 사진은 열 수 없습니다. 다른 사진을 선택해 주세요.'))
    }
    img.src = url
  })
}

/** 긴 변을 maxSide 이하로 줄인 JPEG 파일 데이터 (업체 사진용) */
export function shrinkImage(file: File, maxSide = 1280, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('사진 파일을 선택해 주세요.'))
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.naturalWidth * k)
      canvas.height = Math.round(img.naturalHeight * k)
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('사진을 변환하지 못했습니다.'))), 'image/jpeg', quality)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('이 사진은 열 수 없습니다. 다른 사진을 선택해 주세요.'))
    }
    img.src = url
  })
}

/** 색이 몇 가지뿐인 단순한 그림인지 (카카오 기본 프로필 그림 같은 것) — 실제 사진은 색이 아주 많음 */
export function isPlainImage(blob: Blob): Promise<boolean> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = c.height = 32
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0, 32, 32)
      const d = ctx.getImageData(0, 0, 32, 32).data
      const colors = new Set<number>()
      for (let i = 0; i < d.length; i += 4) colors.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4))
      URL.revokeObjectURL(url)
      resolve(colors.size < 24)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(true) // 열 수 없는 그림은 쓰지 않음
    }
    img.src = url
  })
}
