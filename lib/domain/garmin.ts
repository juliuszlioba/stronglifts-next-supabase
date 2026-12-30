export interface Activity {
  id: string
  name: string
  start: string
  type: string
  minutes: number
}

export function matchStrength(day: string, activities: Activity[]) {
  const matches = activities.filter(a => a.start.slice(0, 10) === day && a.type === 'strength_training')
  return matches.length === 1 ? matches[0].id : null
}
