import { describe, expect, it } from 'vitest'
import { DEFAULT_FRAME, frameImageStyle, normalizeFrame } from './image-frame'

describe('image-frame', () => {
  it('normalizes and clamps values', () => {
    expect(normalizeFrame(null)).toEqual(DEFAULT_FRAME)
    expect(normalizeFrame({ x: -10, y: 150, zoom: 9 })).toEqual({ x: 0, y: 100, zoom: 3 })
    expect(normalizeFrame({ x: 32.46, y: 61.12, zoom: 0.2 })).toEqual({ x: 32.5, y: 61.1, zoom: 1 })
  })

  it('builds object-position and scale styles safely', () => {
    expect(frameImageStyle(null)).toBeUndefined()
    expect(frameImageStyle({ x: 25, y: 75, zoom: 1 })).toEqual({
      objectPosition: '25% 75%',
      transformOrigin: '25% 75%',
      transform: undefined,
    })
    expect(frameImageStyle({ x: 40, y: 60, zoom: 1.8 })).toEqual({
      objectPosition: '40% 60%',
      transformOrigin: '40% 60%',
      transform: 'scale(1.8)',
    })
  })
})
