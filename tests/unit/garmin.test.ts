import { expect, it } from 'vitest'
import { matchStrength } from '@/lib/domain/garmin'

const day = '2026-12-30'
const lift = { id: '123', name: 'Weights', type: 'strength_training', start: day + ' 00:01:00', minutes: 45 }
const run = { ...lift, id: '456', type: 'running' }

it('matches only a local-day strength activity', () => {
  expect(matchStrength(day, [run, lift])).toBe(lift.id)
  expect(matchStrength(day, [run])).toBeNull()
  expect(matchStrength('2026-12-29', [lift])).toBeNull()
})

it('leaves multiple strength activities for manual selection', () => {
  expect(matchStrength(day, [lift, { ...lift, id: '789' }])).toBeNull()
  expect(matchStrength(day, [])).toBeNull()
})
