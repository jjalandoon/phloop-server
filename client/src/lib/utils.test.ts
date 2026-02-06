import { describe, it, expect } from 'vitest'
import { cn } from './utils'

describe('cn', () => {
  describe('basic functionality', () => {
    it('should return empty string for no arguments', () => {
      expect(cn()).toBe('')
    })

    it('should return single class name', () => {
      expect(cn('foo')).toBe('foo')
    })

    it('should concatenate multiple class names', () => {
      expect(cn('foo', 'bar')).toBe('foo bar')
    })

    it('should handle multiple string arguments', () => {
      expect(cn('foo', 'bar', 'baz')).toBe('foo bar baz')
    })
  })

  describe('conditional classes (clsx behavior)', () => {
    it('should filter out falsy values', () => {
      expect(cn('foo', false, 'bar')).toBe('foo bar')
    })

    it('should filter out null', () => {
      expect(cn('foo', null, 'bar')).toBe('foo bar')
    })

    it('should filter out undefined', () => {
      expect(cn('foo', undefined, 'bar')).toBe('foo bar')
    })

    it('should filter out empty strings', () => {
      expect(cn('foo', '', 'bar')).toBe('foo bar')
    })

    it('should handle boolean conditions', () => {
      const isActive = true
      const isDisabled = false
      expect(cn('base', isActive && 'active', isDisabled && 'disabled')).toBe('base active')
    })

    it('should handle object syntax', () => {
      expect(cn({ foo: true, bar: false, baz: true })).toBe('foo baz')
    })

    it('should handle mixed string and object syntax', () => {
      expect(cn('base', { active: true, disabled: false })).toBe('base active')
    })
  })

  describe('array handling', () => {
    it('should handle arrays of class names', () => {
      expect(cn(['foo', 'bar'])).toBe('foo bar')
    })

    it('should handle nested arrays', () => {
      expect(cn('base', ['foo', 'bar'], 'end')).toBe('base foo bar end')
    })

    it('should handle arrays with conditional values', () => {
      expect(cn(['foo', false && 'bar', 'baz'])).toBe('foo baz')
    })
  })

  describe('tailwind-merge behavior', () => {
    it('should merge conflicting tailwind classes', () => {
      expect(cn('p-4', 'p-2')).toBe('p-2')
    })

    it('should merge conflicting margin classes', () => {
      expect(cn('m-4', 'm-8')).toBe('m-8')
    })

    it('should merge conflicting text color classes', () => {
      expect(cn('text-red-500', 'text-blue-500')).toBe('text-blue-500')
    })

    it('should merge conflicting background classes', () => {
      expect(cn('bg-red-500', 'bg-blue-500')).toBe('bg-blue-500')
    })

    it('should keep non-conflicting classes', () => {
      expect(cn('p-4', 'm-4')).toBe('p-4 m-4')
    })

    it('should handle width conflicts', () => {
      expect(cn('w-full', 'w-1/2')).toBe('w-1/2')
    })

    it('should handle height conflicts', () => {
      expect(cn('h-screen', 'h-64')).toBe('h-64')
    })

    it('should handle flex direction conflicts', () => {
      expect(cn('flex-row', 'flex-col')).toBe('flex-col')
    })

    it('should handle justify conflicts', () => {
      expect(cn('justify-start', 'justify-center')).toBe('justify-center')
    })

    it('should handle items conflicts', () => {
      expect(cn('items-start', 'items-center')).toBe('items-center')
    })
  })

  describe('complex use cases', () => {
    it('should handle component variant pattern', () => {
      const baseClasses = 'px-4 py-2 rounded font-medium'
      const variantClasses = 'bg-blue-500 text-white'
      const sizeClasses = 'text-sm'

      expect(cn(baseClasses, variantClasses, sizeClasses)).toBe(
        'px-4 py-2 rounded font-medium bg-blue-500 text-white text-sm'
      )
    })

    it('should handle override pattern with defaults', () => {
      const defaults = 'p-4 bg-gray-100 text-gray-900'
      const overrides = 'p-2 bg-blue-500'

      expect(cn(defaults, overrides)).toBe('text-gray-900 p-2 bg-blue-500')
    })

    it('should handle responsive classes', () => {
      expect(cn('p-2', 'md:p-4', 'lg:p-6')).toBe('p-2 md:p-4 lg:p-6')
    })

    it('should handle state variants', () => {
      expect(cn('bg-blue-500', 'hover:bg-blue-600', 'focus:bg-blue-700')).toBe(
        'bg-blue-500 hover:bg-blue-600 focus:bg-blue-700'
      )
    })

    it('should handle dark mode classes', () => {
      expect(cn('bg-white', 'dark:bg-gray-900')).toBe('bg-white dark:bg-gray-900')
    })

    it('should handle multiple conditionals together', () => {
      const isActive = true
      const isDisabled = false
      const size = 'large'

      expect(
        cn(
          'base',
          isActive && 'active',
          isDisabled && 'disabled',
          {
            small: size === 'small',
            medium: size === 'medium',
            large: size === 'large',
          }
        )
      ).toBe('base active large')
    })
  })

  describe('edge cases', () => {
    it('should handle many arguments', () => {
      expect(cn('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j')).toBe('a b c d e f g h i j')
    })

    it('should handle deeply nested arrays', () => {
      expect(cn(['a', ['b', ['c']]])).toBe('a b c')
    })

    it('should handle whitespace in class names', () => {
      expect(cn('foo bar', 'baz')).toBe('foo bar baz')
    })

    it('should not dedupe non-tailwind identical classes', () => {
      // tailwind-merge only dedupes conflicting tailwind classes, not arbitrary duplicates
      expect(cn('foo', 'foo')).toBe('foo foo')
    })

    it('should handle 0 as a value (falsy but valid)', () => {
      // 0 is falsy, so it should be filtered out
      expect(cn('foo', 0 as unknown as string, 'bar')).toBe('foo bar')
    })
  })
})
