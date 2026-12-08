/** Хэрэглэгчийн зургийг (лого, фото) хөтөч дотор багасгаж data URL болгоно — ноорог localStorage-д багтана */
export function readImage(file: File, max = 1800): Promise<{ url: string; ar: number }> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onerror = () => rej(new Error('Зургийг уншиж чадсангүй'))
    r.onload = () => {
      const im = new Image()
      im.onerror = () => rej(new Error('Зургийн формат танигдсангүй — JPG, PNG оруулна уу'))
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height))
        const c = document.createElement('canvas')
        c.width = Math.round(im.width * k)
        c.height = Math.round(im.height * k)
        c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height)
        const png = file.type === 'image/png' || file.type === 'image/svg+xml'
        res({ url: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88), ar: c.width / Math.max(1, c.height) })
      }
      im.src = String(r.result)
    }
    r.readAsDataURL(file)
  })
}
