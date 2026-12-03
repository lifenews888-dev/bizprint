import { artworkSummary, sanitizeArtwork, uploadPath } from './artwork'

describe('artwork', () => {
  it('зөвхөн манай серверийн файлыг үлдээнэ', () => {
    const a = sanitizeArtwork({
      mode: 'ready',
      files: [
        { url: 'https://bizprint-production.up.railway.app/uploads/print-files/123-abc.pdf', name: 'flyer.pdf', size: 1000 },
        { url: 'https://evil.com/x.exe', name: 'x' },
        { url: 'javascript:alert(1)', name: 'y' },
        { url: '/uploads/../etc/passwd', name: 'z' },
      ],
      note: 'хаяг',
    })!
    expect(a.files).toHaveLength(1)
    expect(uploadPath(a.files[0].url)).toBe('/uploads/print-files/123-abc.pdf')
  })
  it('файлгүй «ready» нь «later» болно; буруу горимыг хаяна', () => {
    expect(sanitizeArtwork({ mode: 'ready', files: [] })!.mode).toBe('later')
    expect(sanitizeArtwork({ mode: 'hack' })).toBeUndefined()
  })
  it('товч', () => {
    const s = artworkSummary([{ artwork: { mode: 'ready', files: [{}, {}] } }, { artwork: { mode: 'chat', files: [] } }, {}])
    expect(s).toMatchObject({ ready: 1, chat: 1, files: 2, needs_contact: true })
  })
})
