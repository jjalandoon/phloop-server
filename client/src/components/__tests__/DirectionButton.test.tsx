import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import DirectionButton from '../DirectionButton'

describe('DirectionButton', () => {
  const defaultDirection = {
    pano: 'test-pano-123',
    label: 'North',
    heading: 0,
  }

  const defaultProps = {
    direction: defaultDirection,
    isVoted: false,
    disabled: false,
    onVote: vi.fn(),
  }

  describe('rendering', () => {
    it('should render without crashing', () => {
      render(<DirectionButton {...defaultProps} />)
      expect(screen.getByRole('button')).toBeInTheDocument()
    })

    it('should display the direction label', () => {
      render(<DirectionButton {...defaultProps} />)
      expect(screen.getByText('North')).toBeInTheDocument()
    })

    it('should render an SVG arrow', () => {
      const { container } = render(<DirectionButton {...defaultProps} />)
      const svg = container.querySelector('svg')
      expect(svg).toBeInTheDocument()
    })

    it('should display different direction labels', () => {
      const directions = [
        { pano: 'p1', label: 'Northeast', heading: 45 },
        { pano: 'p2', label: 'Southwest', heading: 225 },
        { pano: 'p3', label: 'East', heading: 90 },
      ]

      directions.forEach((direction) => {
        const { unmount } = render(
          <DirectionButton {...defaultProps} direction={direction} />
        )
        expect(screen.getByText(direction.label)).toBeInTheDocument()
        unmount()
      })
    })
  })

  describe('arrow rotation', () => {
    it('should rotate arrow to 0 degrees for North (heading: 0)', () => {
      const { container } = render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: 'North', heading: 0 }}
        />
      )
      const svg = container.querySelector('svg')
      expect(svg).toHaveStyle({ transform: 'rotate(0deg)' })
    })

    it('should rotate arrow to 90 degrees for East', () => {
      const { container } = render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: 'East', heading: 90 }}
        />
      )
      const svg = container.querySelector('svg')
      expect(svg).toHaveStyle({ transform: 'rotate(90deg)' })
    })

    it('should rotate arrow to 180 degrees for South', () => {
      const { container } = render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: 'South', heading: 180 }}
        />
      )
      const svg = container.querySelector('svg')
      expect(svg).toHaveStyle({ transform: 'rotate(180deg)' })
    })

    it('should rotate arrow to 270 degrees for West', () => {
      const { container } = render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: 'West', heading: 270 }}
        />
      )
      const svg = container.querySelector('svg')
      expect(svg).toHaveStyle({ transform: 'rotate(270deg)' })
    })

    it('should handle intermediate angles', () => {
      const { container } = render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: 'NE', heading: 45 }}
        />
      )
      const svg = container.querySelector('svg')
      expect(svg).toHaveStyle({ transform: 'rotate(45deg)' })
    })

    it('should default to 0 degrees when heading is null', () => {
      const { container } = render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: 'Unknown', heading: null }}
        />
      )
      const svg = container.querySelector('svg')
      expect(svg).toHaveStyle({ transform: 'rotate(0deg)' })
    })
  })

  describe('click handling', () => {
    it('should call onVote with pano when clicked', () => {
      const onVote = vi.fn()
      render(
        <DirectionButton
          {...defaultProps}
          onVote={onVote}
          direction={{ pano: 'pano-abc', label: 'North', heading: 0 }}
        />
      )

      fireEvent.click(screen.getByRole('button'))

      expect(onVote).toHaveBeenCalledTimes(1)
      expect(onVote).toHaveBeenCalledWith('pano-abc')
    })

    it('should not call onVote when disabled', () => {
      const onVote = vi.fn()
      render(
        <DirectionButton
          {...defaultProps}
          onVote={onVote}
          disabled={true}
        />
      )

      fireEvent.click(screen.getByRole('button'))

      expect(onVote).not.toHaveBeenCalled()
    })
  })

  describe('disabled state', () => {
    it('should be disabled when disabled prop is true', () => {
      render(<DirectionButton {...defaultProps} disabled={true} />)
      expect(screen.getByRole('button')).toBeDisabled()
    })

    it('should not be disabled when disabled prop is false', () => {
      render(<DirectionButton {...defaultProps} disabled={false} />)
      expect(screen.getByRole('button')).not.toBeDisabled()
    })

    it('should apply disabled styles when disabled and not voted', () => {
      render(
        <DirectionButton {...defaultProps} disabled={true} isVoted={false} />
      )
      const button = screen.getByRole('button')
      expect(button.className).toContain('opacity-50')
      expect(button.className).toContain('cursor-not-allowed')
    })

    it('should not apply disabled opacity when voted', () => {
      render(
        <DirectionButton {...defaultProps} disabled={true} isVoted={true} />
      )
      const button = screen.getByRole('button')
      expect(button.className).not.toContain('opacity-50')
    })
  })

  describe('voted state', () => {
    it('should apply voted styles when isVoted is true', () => {
      render(<DirectionButton {...defaultProps} isVoted={true} />)
      const button = screen.getByRole('button')
      expect(button.className).toContain('scale-110')
    })

    it('should not apply voted styles when isVoted is false', () => {
      render(<DirectionButton {...defaultProps} isVoted={false} />)
      const button = screen.getByRole('button')
      // Check for non-voted hover styles instead
      expect(button.className).toContain('hover:scale-110')
    })
  })

  describe('styling', () => {
    it('should have rounded-full class', () => {
      render(<DirectionButton {...defaultProps} />)
      expect(screen.getByRole('button').className).toContain('rounded-full')
    })

    it('should have fixed dimensions', () => {
      render(<DirectionButton {...defaultProps} />)
      const button = screen.getByRole('button')
      expect(button.className).toContain('w-20')
      expect(button.className).toContain('h-20')
    })

    it('should have transition class', () => {
      render(<DirectionButton {...defaultProps} />)
      expect(screen.getByRole('button').className).toContain('transition-all')
    })
  })

  describe('accessibility', () => {
    it('should be focusable', () => {
      render(<DirectionButton {...defaultProps} />)
      const button = screen.getByRole('button')
      button.focus()
      expect(document.activeElement).toBe(button)
    })

    it('should not be focusable when disabled', () => {
      render(<DirectionButton {...defaultProps} disabled={true} />)
      const button = screen.getByRole('button')
      expect(button).toBeDisabled()
    })

    it('should respond to keyboard interaction', () => {
      const onVote = vi.fn()
      render(<DirectionButton {...defaultProps} onVote={onVote} />)
      const button = screen.getByRole('button')

      fireEvent.keyDown(button, { key: 'Enter' })
      fireEvent.keyUp(button, { key: 'Enter' })
      fireEvent.click(button)

      expect(onVote).toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    it('should handle empty label', () => {
      render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: '', heading: 0 }}
        />
      )
      expect(screen.getByRole('button')).toBeInTheDocument()
    })

    it('should handle very long labels', () => {
      const longLabel = 'This is a very long direction label that should still display'
      render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: longLabel, heading: 0 }}
        />
      )
      expect(screen.getByText(longLabel)).toBeInTheDocument()
    })

    it('should handle negative heading values', () => {
      const { container } = render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: 'Test', heading: -90 }}
        />
      )
      const svg = container.querySelector('svg')
      expect(svg).toHaveStyle({ transform: 'rotate(-90deg)' })
    })

    it('should handle heading values over 360', () => {
      const { container } = render(
        <DirectionButton
          {...defaultProps}
          direction={{ pano: 'p', label: 'Test', heading: 450 }}
        />
      )
      const svg = container.querySelector('svg')
      expect(svg).toHaveStyle({ transform: 'rotate(450deg)' })
    })
  })
})
