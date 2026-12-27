export type ChordProSegment = { chord: string | null; text: string }
const sharpNotes = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
const flatNotes = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B']
const pitchValues: Record<string, number> = { C:0, 'B#':0, 'C#':1, Db:1, D:2, 'D#':3, Eb:3, E:4, Fb:4, 'E#':5, F:5, 'F#':6, Gb:6, G:7, 'G#':8, Ab:8, A:9, 'A#':10, Bb:10, B:11, Cb:11 }

export function transposeNote(note: string, semitones: number) {
  const value = pitchValues[note]
  if (value === undefined) return note
  const preferFlat = note.includes('b') || ['F','Bb','Eb','Ab','Db','Gb','Cb'].includes(note)
  const scale = preferFlat ? flatNotes : sharpNotes
  return scale[(value + semitones % 12 + 12) % 12] ?? note
}

export function transposeChord(chord: string, semitones: number) {
  if (!semitones) return chord
  const match = chord.match(/^([A-G](?:#|b)?)([^/]*)(?:\/([A-G](?:#|b)?))?$/)
  if (!match) return chord
  const [, root, quality, bass] = match
  return `${transposeNote(root ?? '', semitones)}${quality ?? ''}${bass ? `/${transposeNote(bass, semitones)}` : ''}`
}

export function parseChordProLine(line: string): ChordProSegment[] {
  const segments: ChordProSegment[] = []
  const chordPattern = /\[([^\]]+)\]/g
  let cursor = 0
  let pendingChord: string | null = null
  for (const match of line.matchAll(chordPattern)) {
    const index = match.index ?? 0
    const before = line.slice(cursor, index)
    if (before || pendingChord) segments.push({ chord: pendingChord, text: before })
    pendingChord = match[1]?.trim() || null
    cursor = index + match[0].length
  }
  const trailing = line.slice(cursor)
  if (trailing || pendingChord || segments.length === 0) segments.push({ chord: pendingChord, text: trailing })
  return segments
}

export function parseChordPro(text: string) {
  return text.split('\n').map(parseChordProLine)
}

export function isChordProValid(text: string) {
  let insideChord = false
  let chordText = ''
  for (const character of text) {
    if (character === '[') {
      if (insideChord) return false
      insideChord = true
      chordText = ''
    } else if (character === ']') {
      if (!insideChord || !chordText.trim()) return false
      insideChord = false
    } else if (insideChord) chordText += character
  }
  return !insideChord
}

export function ChordProPreview({ text, showChords = true, transpose = 0 }: { text: string; showChords?: boolean; transpose?: number }) {
  const lines = parseChordPro(text)
  return <div className={`chordpro-preview ${showChords ? '' : 'lyrics-only'}`}>
    {lines.map((segments, lineIndex) => <div className="chordpro-line" key={`line-${lineIndex}`}>
      {segments.map((segment, segmentIndex) => <span className="chordpro-segment" key={`segment-${segmentIndex}`}>
        {showChords && segment.chord && <span className="chordpro-chord">{transposeChord(segment.chord, transpose)}</span>}
        <span className="chordpro-lyric">{segment.text || '\u00a0'}</span>
      </span>)}
    </div>)}
  </div>
}
