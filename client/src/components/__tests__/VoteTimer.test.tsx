import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import VoteTimer from '../VoteTimer'

describe('VoteTimer', () => {
  const defaultProps = {
    timeRemaining: 7,
    progress: 100,
  }

  describe('rendering', () => {
    it('should render without crashing', () => {
      render(<VoteTimer {...defaultProps} />)
      expect(screen.getByText('7')).toBeInTheDocument()
    })

    it('should display the time remaining', () => {
      render(<VoteTimer {...defaultProps} timeRemaining={5} />)
      expect(screen.getByText('5')).toBeInTheDocument()
    })

    it('should display "Next cycle" label', () => {
      render(<VoteTimer {...defaultProps} />)
      expect(screen.getByText('Next cycle')).toBeInTheDocument()
    })

    it('should render SVG element', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const svg = container.querySelector('svg')
      expect(svg).toBeInTheDocument()
    })

    it('should render two circle elements', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const circles = container.querySelectorAll('circle')
      expect(circles).toHaveLength(2)
    })
  })

  describe('time remaining display', () => {
    it('should display 0 when timeRemaining is 0', () => {
      render(<VoteTimer timeRemaining={0} progress={0} />)
      expect(screen.getByText('0')).toBeInTheDocument()
    })

    it('should display large numbers', () => {
      render(<VoteTimer timeRemaining={99} progress={100} />)
      expect(screen.getByText('99')).toBeInTheDocument()
    })

    it('should update display when timeRemaining changes', () => {
      const { rerender } = render(<VoteTimer timeRemaining={7} progress={100} />)
      expect(screen.getByText('7')).toBeInTheDocument()

      rerender(<VoteTimer timeRemaining={3} progress={50} />)
      expect(screen.getByText('3')).toBeInTheDocument()
    })
  })

  describe('progress circle', () => {
    it('should calculate correct strokeDashoffset at 100% progress', () => {
      const { container } = render(<VoteTimer timeRemaining={7} progress={100} />)
      const progressCircle = container.querySelectorAll('circle')[1]

      // At 100% progress, strokeDashoffset should be 0
      expect(progressCircle.getAttribute('stroke-dashoffset')).toBe('0')
    })

    it('should calculate correct strokeDashoffset at 0% progress', () => {
      const { container } = render(<VoteTimer timeRemaining={0} progress={0} />)
      const progressCircle = container.querySelectorAll('circle')[1]

      // At 0% progress, strokeDashoffset should equal circumference
      const radius = 30
      const circumference = 2 * Math.PI * radius
      expect(progressCircle.getAttribute('stroke-dashoffset')).toBe(circumference.toString())
    })

    it('should calculate correct strokeDashoffset at 50% progress', () => {
      const { container } = render(<VoteTimer timeRemaining={3} progress={50} />)
      const progressCircle = container.querySelectorAll('circle')[1]

      const radius = 30
      const circumference = 2 * Math.PI * radius
      const expectedOffset = circumference - (50 / 100) * circumference
      expect(progressCircle.getAttribute('stroke-dashoffset')).toBe(expectedOffset.toString())
    })

    it('should have correct strokeDasharray equal to circumference', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const progressCircle = container.querySelectorAll('circle')[1]

      const radius = 30
      const circumference = 2 * Math.PI * radius
      expect(progressCircle.getAttribute('stroke-dasharray')).toBe(circumference.toString())
    })
  })

  describe('SVG structure', () => {
    it('should have correct SVG dimensions', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const svg = container.querySelector('svg')

      expect(svg?.getAttribute('width')).toBe('80')
      expect(svg?.getAttribute('height')).toBe('80')
    })

    it('should have circles centered at (40, 40)', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const circles = container.querySelectorAll('circle')

      circles.forEach((circle) => {
        expect(circle.getAttribute('cx')).toBe('40')
        expect(circle.getAttribute('cy')).toBe('40')
      })
    })

    it('should have correct radius for circles', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const circles = container.querySelectorAll('circle')

      circles.forEach((circle) => {
        expect(circle.getAttribute('r')).toBe('30')
      })
    })

    it('should have stroke-width of 6 for both circles', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const circles = container.querySelectorAll('circle')

      circles.forEach((circle) => {
        expect(circle.getAttribute('stroke-width')).toBe('6')
      })
    })

    it('should have round stroke-linecap on progress circle', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const progressCircle = container.querySelectorAll('circle')[1]

      expect(progressCircle.getAttribute('stroke-linecap')).toBe('round')
    })
  })

  describe('styling', () => {
    it('should have fixed positioning', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const wrapper = container.firstChild as HTMLElement

      expect(wrapper.className).toContain('fixed')
    })

    it('should be positioned at top-right', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const wrapper = container.firstChild as HTMLElement

      expect(wrapper.className).toContain('top-6')
      expect(wrapper.className).toContain('right-6')
    })

    it('should have high z-index', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const wrapper = container.firstChild as HTMLElement

      expect(wrapper.className).toContain('z-10')
    })

    it('should be a flex column', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const wrapper = container.firstChild as HTMLElement

      expect(wrapper.className).toContain('flex')
      expect(wrapper.className).toContain('flex-col')
    })

    it('should have items centered', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const wrapper = container.firstChild as HTMLElement

      expect(wrapper.className).toContain('items-center')
    })

    it('should have transition class on progress circle', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const progressCircle = container.querySelectorAll('circle')[1]

      expect(progressCircle.className.baseVal).toContain('transition-all')
    })

    it('should have SVG rotated -90 degrees', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const svg = container.querySelector('svg')

      expect(svg?.className.baseVal).toContain('-rotate-90')
    })
  })

  describe('time display styling', () => {
    it('should have bold font weight', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const timeSpan = container.querySelector('.font-bold')

      expect(timeSpan).toBeInTheDocument()
      expect(timeSpan?.textContent).toBe('7')
    })

    it('should have large text size', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const timeSpan = container.querySelector('.text-3xl')

      expect(timeSpan).toBeInTheDocument()
    })

    it('should have golden-yellow color', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const timeSpan = container.querySelector('.text-golden-yellow')

      expect(timeSpan).toBeInTheDocument()
    })
  })

  describe('label styling', () => {
    it('should have small text size', () => {
      render(<VoteTimer {...defaultProps} />)
      const label = screen.getByText('Next cycle')

      expect(label.className).toContain('text-sm')
    })

    it('should have warm-sand color', () => {
      render(<VoteTimer {...defaultProps} />)
      const label = screen.getByText('Next cycle')

      expect(label.className).toContain('text-warm-sand')
    })

    it('should have top margin', () => {
      render(<VoteTimer {...defaultProps} />)
      const label = screen.getByText('Next cycle')

      expect(label.className).toContain('mt-2')
    })
  })

  describe('circle colors', () => {
    it('should have semi-transparent background circle stroke', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const backgroundCircle = container.querySelectorAll('circle')[0]

      expect(backgroundCircle.getAttribute('stroke')).toBe('rgba(244, 232, 193, 0.2)')
    })

    it('should have orange progress circle stroke', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const progressCircle = container.querySelectorAll('circle')[1]

      expect(progressCircle.getAttribute('stroke')).toBe('#F7931E')
    })

    it('should have no fill on circles', () => {
      const { container } = render(<VoteTimer {...defaultProps} />)
      const circles = container.querySelectorAll('circle')

      circles.forEach((circle) => {
        expect(circle.getAttribute('fill')).toBe('none')
      })
    })
  })

  describe('edge cases', () => {
    it('should handle progress slightly above 100', () => {
      const { container } = render(<VoteTimer timeRemaining={7} progress={105} />)
      const progressCircle = container.querySelectorAll('circle')[1]

      // Should render without crashing
      expect(progressCircle).toBeInTheDocument()
    })

    it('should handle negative progress', () => {
      const { container } = render(<VoteTimer timeRemaining={0} progress={-10} />)
      const progressCircle = container.querySelectorAll('circle')[1]

      // Should render without crashing
      expect(progressCircle).toBeInTheDocument()
    })

    it('should handle decimal timeRemaining', () => {
      render(<VoteTimer timeRemaining={3.5} progress={50} />)
      expect(screen.getByText('3.5')).toBeInTheDocument()
    })
  })
})
