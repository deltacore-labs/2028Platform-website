import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/**
 * Erzeugt aus `content` ein QR-Bild (Data-URL). Fehlerkorrektur M, 4 Module weißer Rand (Quiet Zone),
 * schwarz auf weiß – auch im Dunkelmodus, damit Kameras den Code sicher lesen.
 * Der Inhalt kann ein Zugangscode sein und wird deshalb nie geloggt.
 */
export function useQrDataUrl(content: string | null | undefined) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!content) {
      setDataUrl(null)
      return
    }
    let cancelled = false
    QRCode.toDataURL(content, {
      errorCorrectionLevel: 'M',
      margin: 4,
      width: 640,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then(url => { if (!cancelled) setDataUrl(url) })
      .catch(() => { if (!cancelled) setDataUrl(null) })
    return () => { cancelled = true }
  }, [content])
  return dataUrl
}
