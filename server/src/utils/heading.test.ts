import { describe, it, expect } from 'vitest'
import { labelToHeading } from './heading.js'

describe('labelToHeading', () => {
  describe('direct matches', () => {
    it('should return 0 for "North"', () => {
      expect(labelToHeading('North')).toBe(0)
    })

    it('should return 45 for "Northeast"', () => {
      expect(labelToHeading('Northeast')).toBe(45)
    })

    it('should return 90 for "East"', () => {
      expect(labelToHeading('East')).toBe(90)
    })

    it('should return 135 for "Southeast"', () => {
      expect(labelToHeading('Southeast')).toBe(135)
    })

    it('should return 180 for "South"', () => {
      expect(labelToHeading('South')).toBe(180)
    })

    it('should return 225 for "Southwest"', () => {
      expect(labelToHeading('Southwest')).toBe(225)
    })

    it('should return 270 for "West"', () => {
      expect(labelToHeading('West')).toBe(270)
    })

    it('should return 315 for "Northwest"', () => {
      expect(labelToHeading('Northwest')).toBe(315)
    })
  })

  describe('case insensitivity', () => {
    it('should handle lowercase "north"', () => {
      expect(labelToHeading('north')).toBe(0)
    })

    it('should handle uppercase "SOUTH"', () => {
      expect(labelToHeading('SOUTH')).toBe(180)
    })

    it('should handle mixed case "NorthEast"', () => {
      expect(labelToHeading('NorthEast')).toBe(45)
    })

    it('should handle mixed case "SouthWest"', () => {
      expect(labelToHeading('SouthWest')).toBe(225)
    })
  })

  describe('whitespace handling', () => {
    it('should handle leading whitespace', () => {
      expect(labelToHeading('  East')).toBe(90)
    })

    it('should handle trailing whitespace', () => {
      expect(labelToHeading('West  ')).toBe(270)
    })

    it('should handle whitespace on both sides', () => {
      expect(labelToHeading('  South  ')).toBe(180)
    })
  })

  describe('embedded direction words', () => {
    it('should extract "North" from "Turn North"', () => {
      expect(labelToHeading('Turn North')).toBe(0)
    })

    it('should extract "Northwest" from "Go Northwest"', () => {
      expect(labelToHeading('Go Northwest')).toBe(315)
    })

    it('should extract "Southeast" from "Head Southeast here"', () => {
      expect(labelToHeading('Head Southeast here')).toBe(135)
    })

    it('should extract "East" from "Drive East"', () => {
      expect(labelToHeading('Drive East')).toBe(90)
    })

    it('should prefer longer matches - "Northwest" over "North"', () => {
      // "northwest" contains "north", but we should match "northwest" first
      expect(labelToHeading('Head Northwest')).toBe(315)
    })

    it('should prefer longer matches - "Southeast" over "South" or "East"', () => {
      expect(labelToHeading('Go Southeast')).toBe(135)
    })

    it('should prefer longer matches - "Northeast" over "North" or "East"', () => {
      expect(labelToHeading('Turn Northeast')).toBe(45)
    })

    it('should prefer longer matches - "Southwest" over "South" or "West"', () => {
      expect(labelToHeading('Move Southwest')).toBe(225)
    })
  })

  describe('edge cases', () => {
    it('should return null for empty string', () => {
      expect(labelToHeading('')).toBeNull()
    })

    it('should return null for whitespace only', () => {
      expect(labelToHeading('   ')).toBeNull()
    })

    it('should return null for unrecognized direction', () => {
      expect(labelToHeading('Up')).toBeNull()
    })

    it('should return null for partial direction word', () => {
      expect(labelToHeading('Nor')).toBeNull()
    })

    it('should return null for random text', () => {
      expect(labelToHeading('Hello World')).toBeNull()
    })

    it('should return null for numbers', () => {
      expect(labelToHeading('123')).toBeNull()
    })

    it('should return null for special characters', () => {
      expect(labelToHeading('@#$%')).toBeNull()
    })
  })

  describe('boundary cases', () => {
    it('should handle direction at the start of a sentence', () => {
      expect(labelToHeading('North is the way to go')).toBe(0)
    })

    it('should handle direction at the end of a sentence', () => {
      expect(labelToHeading('The direction is South')).toBe(180)
    })

    it('should handle direction in the middle of text', () => {
      expect(labelToHeading('Please turn West now')).toBe(270)
    })

    it('should handle multiple direction words - picks first match by length priority', () => {
      // When there are multiple directions, the longest matching one should be returned
      // Since we sort by length descending and iterate, "northeast" (9 chars) beats "north" (5 chars)
      expect(labelToHeading('Go north or northeast')).toBe(45)
    })
  })
})
