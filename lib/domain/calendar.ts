import { toLocalDay } from '@/lib/domain/draft'

export function localDay(day: string) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

export function weekDays(day: string, offset = 0) {
  const date = localDay(day)
  date.setDate(date.getDate() + offset * 7 - (date.getDay() + 6) % 7)
  return Array.from({ length: 7 }, () => {
    const key = toLocalDay(date)
    date.setDate(date.getDate() + 1)
    return key
  })
}

export function monthStart(day: string, offset = 0) {
  const date = localDay(day)
  return toLocalDay(new Date(date.getFullYear(), date.getMonth() + offset, 1))
}

export function monthDays(start: string) {
  const date = localDay(start)
  const length = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  return Array.from({ length }, (_, i) => start.slice(0, 8) + String(i + 1).padStart(2, '0'))
}
