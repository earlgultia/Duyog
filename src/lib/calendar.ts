export type CalendarExportService = {
  id: string
  name: string
  service_date: string
  service_time?: string | null
  service_location?: string | null
  organizationName?: string | null
  hostName?: string | null
}

export function downloadServiceCalendar(filename: string, services: CalendarExportService[], calendarName = 'PRAISELY Services') {
  if (!services.length) return
  const escapeIcs = (value: string) => value.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\r?\n/g, '\\n')
  const events = services.map((service) => {
    const startDate = service.service_date.replaceAll('-', '')
    const time = service.service_time?.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/)
    const validTime = Boolean(time && Number(time[1]) < 24 && Number(time[2]) < 60 && Number(time[3] ?? 0) < 60)
    const lines = [
      'BEGIN:VEVENT',
      `UID:${service.id}@praisely`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    ]
    if (time && validTime) {
      const [year, month, day] = service.service_date.split('-').map(Number)
      const start = Date.UTC(year ?? 2000, (month ?? 1) - 1, day ?? 1, Number(time[1]), Number(time[2]), Number(time[3] ?? 0))
      const end = new Date(start + 60 * 60 * 1000)
      const pad = (value: number) => String(value).padStart(2, '0')
      lines.push(`DTSTART:${startDate}T${time[1]}${time[2]}${time[3] ?? '00'}`, `DTEND:${end.getUTCFullYear()}${pad(end.getUTCMonth() + 1)}${pad(end.getUTCDate())}T${pad(end.getUTCHours())}${pad(end.getUTCMinutes())}${pad(end.getUTCSeconds())}`)
    } else {
      const [year, month, day] = service.service_date.split('-').map(Number)
      const nextDay = new Date(Date.UTC(year ?? 2000, (month ?? 1) - 1, (day ?? 1) + 1)).toISOString().slice(0, 10).replaceAll('-', '')
      lines.push(`DTSTART;VALUE=DATE:${startDate}`, `DTEND;VALUE=DATE:${nextDay}`)
    }
    lines.push(
      `SUMMARY:${escapeIcs(service.name)}`,
      `DESCRIPTION:${escapeIcs([service.organizationName || 'Worship team', service.hostName ? `Host: ${service.hostName}` : ''].filter(Boolean).join(' | '))}`,
      ...(service.service_location ? [`LOCATION:${escapeIcs(service.service_location)}`] : []),
      `URL:${window.location.origin}/rooms/${service.id}`,
      'END:VEVENT',
    )
    return lines.join('\r\n')
  })
  const calendar = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PRAISELY//Worship Services//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${escapeIcs(calendarName)}`, ...events, 'END:VCALENDAR'].join('\r\n')
  const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
