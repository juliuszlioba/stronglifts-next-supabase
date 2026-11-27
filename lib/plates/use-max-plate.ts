'use client'

import { useSyncExternalStore } from 'react'
import { DEFAULT_MAX_PLATE_KG, MAX_PLATE_OPTIONS, type MaxPlateKg } from '@/lib/domain/plates'

const KEY = 'stronglifts:max-plate-kg'
const listeners = new Set<() => void>()
// Fallback when storage refuses the write.
let memory: MaxPlateKg | null = null

// localStorage can throw (private mode, blocked storage); every access is guarded.
function read(): MaxPlateKg {
  try {
    const n = Number(localStorage.getItem(KEY))
    return (MAX_PLATE_OPTIONS as readonly number[]).includes(n) ? (n as MaxPlateKg) : DEFAULT_MAX_PLATE_KG
  } catch {
    return DEFAULT_MAX_PLATE_KG
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  // Keeps other tabs in step.
  window.addEventListener('storage', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onChange)
  }
}

function write(kg: MaxPlateKg) {
  try {
    localStorage.setItem(KEY, String(kg))
  } catch {
    // Not saved, but still applied until the page reloads.
    memory = kg
  }
  listeners.forEach(l => l())
}

/** The heaviest plate to draw on the bar, remembered on this device. */
export function useMaxPlate(): [MaxPlateKg, (kg: MaxPlateKg) => void] {
  const kg = useSyncExternalStore(subscribe, () => memory ?? read(), () => DEFAULT_MAX_PLATE_KG)
  return [kg, write]
}
