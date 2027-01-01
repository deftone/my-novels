import { VerstaendlicherFehler } from './fehler'

const MAX_KANTE = 800

/**
 * Verkleinert ein Bild auf höchstens 800 Pixel Kantenlänge (oder `maxKante`) und macht daraus ein JPEG.
 * Dabei fallen auch versteckte Angaben weg, zum Beispiel der Aufnahmeort eines Fotos.
 */
export async function verkleinereBild(datei: Blob, maxKante = MAX_KANTE): Promise<Blob> {
  const adresse = URL.createObjectURL(datei)
  try {
    // Über <img> statt createImageBitmap: Safari dreht Fotos so zuverlässig richtig und kennt auch HEIC.
    const bild = new Image()
    bild.src = adresse
    await bild.decode()
    const faktor = Math.min(1, maxKante / Math.max(bild.naturalWidth, bild.naturalHeight))
    const flaeche = document.createElement('canvas')
    flaeche.width = Math.max(1, Math.round(bild.naturalWidth * faktor))
    flaeche.height = Math.max(1, Math.round(bild.naturalHeight * faktor))
    const stift = flaeche.getContext('2d')
    if (!stift) throw new Error('Kein Zeichenbereich verfügbar')
    // JPEG kennt keine Transparenz. Ohne Untergrund würde sie schwarz.
    stift.fillStyle = '#fffefb'
    stift.fillRect(0, 0, flaeche.width, flaeche.height)
    stift.drawImage(bild, 0, 0, flaeche.width, flaeche.height)
    return await new Promise((fertig, fehler) =>
      flaeche.toBlob((b) => (b ? fertig(b) : fehler(new Error('Bild nicht lesbar'))), 'image/jpeg', 0.82))
  } catch {
    throw new VerstaendlicherFehler('Dieses Bild lässt sich nicht öffnen. Bitte nimm ein anderes.')
  } finally {
    URL.revokeObjectURL(adresse)
  }
}
