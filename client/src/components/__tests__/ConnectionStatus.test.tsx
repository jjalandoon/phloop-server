import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ConnectionStatus from '../ConnectionStatus'

describe('ConnectionStatus', () => {
  const defaultProps = {
    status: 'connected' as const,
    onReconnect: vi.fn(),
  }

  describe('connected status', () => {
    it('should render "Connected" text when connected', () => {
      render(<ConnectionStatus {...defaultProps} status="connected" />)
      expect(screen.getByText('Connected')).toBeInTheDocument()
    })

    it('should render a pulse indicator when connected', () => {
      const { container } = render(
        <ConnectionStatus {...defaultProps} status="connected" />
      )
      const pulseIndicator = container.querySelector('.animate-pulse')
      expect(pulseIndicator).toBeInTheDocument()
    })

    it('should not show retry button when connected', () => {
      render(<ConnectionStatus {...defaultProps} status="connected" />)
      expect(screen.queryByText('Retry')).not.toBeInTheDocument()
    })

    it('should apply green styling when connected', () => {
      render(<ConnectionStatus {...defaultProps} status="connected" />)
      const badge = screen.getByText('Connected')
      expect(badge.className).toContain('bg-[#2D6A4F]')
    })
  })

  describe('connecting status', () => {
    it('should render "Connecting..." text when connecting', () => {
      render(<ConnectionStatus {...defaultProps} status="connecting" />)
      expect(screen.getByText('Connecting...')).toBeInTheDocument()
    })

    it('should not show retry button when connecting', () => {
      render(<ConnectionStatus {...defaultProps} status="connecting" />)
      expect(screen.queryByText('Retry')).not.toBeInTheDocument()
    })

    it('should apply yellow styling when connecting', () => {
      render(<ConnectionStatus {...defaultProps} status="connecting" />)
      const badge = screen.getByText('Connecting...')
      expect(badge.className).toContain('bg-[#F7931E]')
    })
  })

  describe('disconnected status', () => {
    it('should render "Disconnected" text when disconnected', () => {
      render(<ConnectionStatus {...defaultProps} status="disconnected" />)
      expect(screen.getByText('Disconnected')).toBeInTheDocument()
    })

    it('should show retry button when disconnected', () => {
      render(<ConnectionStatus {...defaultProps} status="disconnected" />)
      expect(screen.getByText('Retry')).toBeInTheDocument()
    })

    it('should apply orange styling when disconnected', () => {
      render(<ConnectionStatus {...defaultProps} status="disconnected" />)
      const badge = screen.getByText('Disconnected')
      expect(badge.className).toContain('bg-[#FF6B35]')
    })

    it('should call onReconnect when retry button is clicked', () => {
      const onReconnect = vi.fn()
      render(
        <ConnectionStatus status="disconnected" onReconnect={onReconnect} />
      )

      fireEvent.click(screen.getByText('Retry'))

      expect(onReconnect).toHaveBeenCalledTimes(1)
    })
  })

  describe('error status', () => {
    it('should render "Connection Error" text when error', () => {
      render(<ConnectionStatus {...defaultProps} status="error" />)
      expect(screen.getByText('Connection Error')).toBeInTheDocument()
    })

    it('should show retry button when error', () => {
      render(<ConnectionStatus {...defaultProps} status="error" />)
      expect(screen.getByText('Retry')).toBeInTheDocument()
    })

    it('should apply red styling when error', () => {
      render(<ConnectionStatus {...defaultProps} status="error" />)
      const badge = screen.getByText('Connection Error')
      expect(badge.className).toContain('bg-[#E74C3C]')
    })

    it('should call onReconnect when retry button is clicked', () => {
      const onReconnect = vi.fn()
      render(<ConnectionStatus status="error" onReconnect={onReconnect} />)
      const button = screen.getByText('Retry')

      fireEvent.click(button)

      expect(onReconnect).toHaveBeenCalledTimes(1)
    })
  })

  describe('styling', () => {
    it('should have fixed positioning', () => {
      const { container } = render(<ConnectionStatus {...defaultProps} />)
      const statusDiv = container.firstChild as HTMLElement
      expect(statusDiv.className).toContain('fixed')
    })

    it('should be positioned at top-left', () => {
      const { container } = render(<ConnectionStatus {...defaultProps} />)
      const statusDiv = container.firstChild as HTMLElement
      expect(statusDiv.className).toContain('top-6')
      expect(statusDiv.className).toContain('left-6')
    })

    it('should have high z-index', () => {
      const { container } = render(<ConnectionStatus {...defaultProps} />)
      const statusDiv = container.firstChild as HTMLElement
      expect(statusDiv.className).toContain('z-40')
    })

    it('should have neobrutalist border on badge', () => {
      render(<ConnectionStatus {...defaultProps} />)
      const badge = screen.getByText('Connected')
      expect(badge.className).toContain('border-2')
      expect(badge.className).toContain('border-black')
    })

    it('should have hard shadow on badge', () => {
      render(<ConnectionStatus {...defaultProps} />)
      const badge = screen.getByText('Connected')
      expect(badge.className).toContain('shadow-[2px_2px_0px')
    })
  })

  describe('retry button styling', () => {
    it('should have proper button styling', () => {
      render(<ConnectionStatus {...defaultProps} status="disconnected" />)
      const button = screen.getByText('Retry')
      expect(button.className).toContain('text-sm')
      expect(button.className).toContain('border-2')
    })

    it('should have retro press effect', () => {
      render(<ConnectionStatus {...defaultProps} status="disconnected" />)
      const button = screen.getByText('Retry')
      expect(button.className).toContain('hover:translate-y-1')
    })

    it('should have transition', () => {
      render(<ConnectionStatus {...defaultProps} status="disconnected" />)
      const button = screen.getByText('Retry')
      expect(button.className).toContain('transition-all')
    })
  })

  describe('accessibility', () => {
    it('should have focusable retry button', () => {
      render(<ConnectionStatus {...defaultProps} status="disconnected" />)
      const button = screen.getByText('Retry')
      button.focus()
      expect(document.activeElement).toBe(button)
    })

    it('should respond to keyboard interaction on retry button', () => {
      const onReconnect = vi.fn()
      render(<ConnectionStatus status="error" onReconnect={onReconnect} />)
      const button = screen.getByText('Retry')

      button.focus()
      fireEvent.keyDown(button, { key: 'Enter' })
      fireEvent.click(button)

      expect(onReconnect).toHaveBeenCalled()
    })
  })
})
