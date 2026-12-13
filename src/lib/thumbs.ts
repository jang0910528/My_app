/** 소식지 썸네일 만들기 (모두 실패하면 null → 아이콘으로 표시) */

const MAX_W = 600

function canvasToJpeg(c: HTMLCanvasElement) {
  return new Promise<Blob | null>((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.82))
}

/** 사진을 가로 600px 이하 JPEG 로 줄임 */
export async function imageThumb(file: Blob): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, MAX_W / bmp.width)
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * scale)
    c.height = Math.round(bmp.height * scale)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close()
    return await canvasToJpeg(c)
  } catch {
    return null
  }
}

/** PDF 첫 페이지를 그림으로 (필요할 때만 PDF 도구를 불러옴) */
export async function pdfThumb(file: Blob): Promise<Blob | null> {
  try {
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
    const doc = await task.promise
    const page = await doc.getPage(1)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: MAX_W / base.width })
    const c = document.createElement('canvas')
    c.width = Math.round(viewport.width)
    c.height = Math.round(viewport.height)
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    await page.render({ canvas: c, canvasContext: ctx, viewport }).promise
    const blob = await canvasToJpeg(c)
    await task.destroy()
    return blob
  } catch {
    return null
  }
}

export function base64ToBlob(b64: string, type: string) {
  const bin = atob(b64)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return new Blob([arr], { type })
}

/** 파일 종류에 맞게 자동 썸네일 */
export function autoThumb(file: File) {
  if (file.type.includes('pdf') || /\.pdf$/i.test(file.name)) return pdfThumb(file)
  if (file.type.startsWith('image/')) return imageThumb(file)
  return Promise.resolve(null)
}
