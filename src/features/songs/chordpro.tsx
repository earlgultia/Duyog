export type ChordProSegment = { chord: string | null; text: string }
export const majorKeyOptions = ['C','C#','Db','D','D#','Eb','E','F','F#','Gb','G','G#','Ab','A','A#','Bb','B']
export const minorKeyOptions = ['Cm','C#m','Dbm','Dm','D#m','Ebm','Em','Fm','F#m','Gbm','Gm','G#m','Abm','Am','A#m','Bbm','Bm']
const sharpNotes = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
const flatNotes = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B']
const pitchValues: Record<string, number> = { C:0, 'B#':0, 'C#':1, Db:1, D:2, 'D#':3, Eb:3, E:4, Fb:4, 'E#':5, F:5, 'F#':6, Gb:6, G:7, 'G#':8, Ab:8, A:9, 'A#':10, Bb:10, B:11, Cb:11 }

export function transposeNote(note: string, semitones: number, preferFlats?: boolean) {
  const value = pitchValues[note]
  if (value === undefined) return note
  const useFlats = preferFlats ?? (note.includes('b') || ['F','Bb','Eb','Ab','Db','Gb','Cb'].includes(note))
  const scale = useFlats ? flatNotes : sharpNotes
  return scale[(value + semitones % 12 + 12) % 12] ?? note
}

export function transposeChord(chord: string, semitones: number, preferFlats?: boolean) {
  if (!semitones && preferFlats === undefined) return chord
  const match = chord.match(/^([A-G](?:#|b)?)([^/]*)(?:\/([A-G](?:#|b)?))?$/)
  if (!match) return chord
  const [, root, quality, bass] = match
  return `${transposeNote(root ?? '', semitones, preferFlats)}${quality ?? ''}${bass ? `/${transposeNote(bass, semitones, preferFlats)}` : ''}`
}

function isChordSymbol(value: string) {
  return /^[A-G](?:#|b)?(?:m|maj|min|sus|add|dim|aug|M|°|ø|\+|-)?\d{0,2}(?:(?:sus|add|b|#)\d{1,2})?(?:\/(?:[A-G](?:#|b)?|\d{1,2}))?$/i.test(value)
}

function isStandaloneChordLine(line: string) {
  const trimmed = line.trim()
  if (!trimmed || trimmed.includes('[') || trimmed.includes(']')) return false
  const tokens = trimmed.split(/\s+/)
  return tokens.length > 0 && tokens.every(isChordSymbol)
}

function transposeStandaloneChordLine(line: string, semitones: number, preferFlats: boolean) {
  if (!isStandaloneChordLine(line)) return line
  return line.replace(/\S+/g, (chord) => transposeChord(chord, semitones, preferFlats))
}

export function keyTransposition(fromKey: string, toKey: string) {
  const parseKey = (key: string) => {
    const compact = key.trim().replace(/\s+/g, '')
    const match = compact.match(/^([A-G](?:#|b)?)(?:(?:m)|(?:major)|(?:minor))?$/i)
    const root = match?.[1]
    return root ? pitchValues[root[0]?.toUpperCase() + root.slice(1)] : undefined
  }
  const from = parseKey(fromKey)
  const to = parseKey(toKey)
  if (from === undefined || to === undefined) return null
  return (to - from + 12) % 12
}

export function transposeChordPro(text: string, semitones: number, preferFlats = false) {
  return text.split('\n').map((line) => {
    if (isStandaloneChordLine(line)) return transposeStandaloneChordLine(line, semitones, preferFlats)
    return line.replace(/\[([^\]]+)\]/g, (_token, chord: string) => `[${transposeChord(chord.trim(), semitones, preferFlats)}]`)
  }).join('\n')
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

function isChordOnlyLine(line: string) {
  const trimmed = line.trim()
  if (!trimmed) return false
  if (isStandaloneChordLine(line)) return true
  const bracketChords = [...line.matchAll(/\[([^\]]+)\]/g)]
  return bracketChords.length > 0 && line.replace(/\[[^\]]+\]|\s/g, '') === '' && bracketChords.every((match) => isChordSymbol(match[1] ?? ''))
}

function isSectionLabelLine(line: string) {
  const match = line.trim().match(/^\[([^\]]+)\]$/)
  return Boolean(match && !isChordSymbol(match[1] ?? ''))
}

export function countChordProVisualRows(text: string, pairStandaloneChords = false) {
  const lines = text.split(/\r?\n/)
  let count = 0
  for (let index = 0; index < lines.length; index += 1) {
    if (pairStandaloneChords && isChordOnlyLine(lines[index] ?? '') && (lines[index + 1] ?? '').trim() && !isChordOnlyLine(lines[index + 1] ?? '')) index += 1
    count += 1
  }
  return Math.max(1, count)
}

export function ChordProPreview({ text, showChords = true, transpose = 0, preferFlats, pairStandaloneChords = false }: { text: string; showChords?: boolean; transpose?: number; preferFlats?: boolean; pairStandaloneChords?: boolean }) {
  const lines = text.split(/\r?\n/)
  const renderChordLine = (line: string, key: string) => {
    if (isStandaloneChordLine(line)) return line.replace(/\r$/, '').split(/(\s+)/).filter(Boolean).map((part, partIndex) => isChordSymbol(part) ? <span className="chordpro-chord" key={`${key}-chord-${partIndex}`}>{transposeChord(part, transpose, transpose ? preferFlats : undefined)}</span> : <span className="chordpro-standalone-space" key={`${key}-space-${partIndex}`}>{part}</span>)
    return line.split(/(\[[^\]]+\])/g).map((part, partIndex) => {
      const chord = part.match(/^\[([^\]]+)\]$/)?.[1]
      return chord ? <span className="chordpro-chord" key={`${key}-chord-${partIndex}`}>{transposeChord(chord.trim(), transpose, transpose ? preferFlats : undefined)}</span> : <span className="chordpro-standalone-space" key={`${key}-space-${partIndex}`}>{part}</span>
    })
  }
  const renderedLines = []
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex] ?? ''
    const lyricLine = lines[lineIndex + 1]
    if (showChords && pairStandaloneChords && isChordOnlyLine(line) && lyricLine?.trim() && !isChordOnlyLine(lyricLine)) {
      renderedLines.push(<div className="chordpro-paired-line" key={`pair-${lineIndex}`}>
        <div className="chordpro-line chordpro-paired-chords">{renderChordLine(line, `pair-${lineIndex}`)}</div>
        <div className="chordpro-line chordpro-paired-lyrics">{lyricLine}</div>
      </div>)
      lineIndex += 1
      continue
    }
    renderedLines.push(isSectionLabelLine(line)
      ? <div className="chordpro-line chordpro-label-line" key={`label-${lineIndex}`}><span className="chordpro-chord">{line.trim().slice(1, -1)}</span></div>
      : !line.trim()
        ? <div className="chordpro-line chordpro-blank-line" key={`blank-${lineIndex}`}>&nbsp;</div>
        : isStandaloneChordLine(line)
      ? showChords && <div className="chordpro-line chordpro-standalone-line" key={`line-${lineIndex}`}>{renderChordLine(line, `line-${lineIndex}`)}</div>
      : <div className="chordpro-line" key={`line-${lineIndex}`}>
        {parseChordProLine(line).map((segment, segmentIndex) => <span className="chordpro-segment" key={`segment-${segmentIndex}`}>
          {showChords && segment.chord && <span className="chordpro-chord">{transposeChord(segment.chord, transpose, transpose ? preferFlats : undefined)}</span>}
          <span className="chordpro-lyric">{segment.text || '\u00a0'}</span>
        </span>)}
      </div>)
  }
  return <div className={`chordpro-preview ${showChords ? '' : 'lyrics-only'}`}>{renderedLines}</div>
}
