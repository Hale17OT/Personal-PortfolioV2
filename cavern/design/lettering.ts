export const uncial = '"Uncial Antiqua", Source'
export const fondamento = 'Fondamento, Source'

let ready: Promise<boolean> | undefined

export function loadLettering() {
  return ready ??= Promise.all([
    document.fonts.load('400 24px "Uncial Antiqua"'),
    document.fonts.load('400 24px Fondamento'),
    document.fonts.load('italic 400 24px Fondamento'),
  ]).then(faces => faces.every(group => group.some(face => face.status === 'loaded')), () => false)
}
