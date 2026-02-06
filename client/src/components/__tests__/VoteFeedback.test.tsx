import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import VoteFeedback from '../VoteFeedback'

describe('VoteFeedback', () => {
  describe('rendering', () => {
    it('should render without crashing', () => {
      render(<VoteFeedback type="success" message="Test message" />)
      expect(screen.getByText('Test message')).toBeInTheDocument()
    })

    it('should display the provided message', () => {
      render(<VoteFeedback type="success" message="Vote recorded successfully" />)
      expect(screen.getByText('Vote recorded successfully')).toBeInTheDocument()
    })
  })

  describe('success type', () => {
    it('should display checkmark icon for success', () => {
      render(<VoteFeedback type="success" message="Success!" />)
      expect(screen.getByText('✓')).toBeInTheDocument()
    })

    it('should apply green styling for success', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Success!" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      expect(alert.className).toContain('bg-[#2D6A4F]')
      expect(alert.className).toContain('border-black')
    })

    it('should have hard shadow for success', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Success!" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      expect(alert.className).toContain('shadow-[4px_4px_0px')
    })
  })

  describe('error type', () => {
    it('should display X icon for error', () => {
      render(<VoteFeedback type="error" message="Error!" />)
      expect(screen.getByText('✗')).toBeInTheDocument()
    })

    it('should apply orange styling for error', () => {
      const { container } = render(
        <VoteFeedback type="error" message="Error!" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      expect(alert.className).toContain('bg-[#FF6B35]')
      expect(alert.className).toContain('border-black')
    })

    it('should have hard shadow for error', () => {
      const { container } = render(
        <VoteFeedback type="error" message="Error!" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      expect(alert.className).toContain('shadow-[4px_4px_0px')
    })
  })

  describe('positioning', () => {
    it('should be fixed positioned', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test" />
      )
      const feedbackDiv = container.firstChild as HTMLElement
      expect(feedbackDiv.className).toContain('fixed')
    })

    it('should be positioned at top center', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test" />
      )
      const feedbackDiv = container.firstChild as HTMLElement
      expect(feedbackDiv.className).toContain('top-20')
      expect(feedbackDiv.className).toContain('left-1/2')
      expect(feedbackDiv.className).toContain('-translate-x-1/2')
    })

    it('should have high z-index', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test" />
      )
      const feedbackDiv = container.firstChild as HTMLElement
      expect(feedbackDiv.className).toContain('z-50')
    })
  })

  describe('styling', () => {
    it('should have neobrutalist border', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      expect(alert.className).toContain('border-2')
      expect(alert.className).toContain('border-black')
    })

    it('should have hard shadow', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      expect(alert.className).toContain('shadow-[4px_4px_0px')
    })

    it('should have alert role', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test" />
      )
      const alert = container.querySelector('[role="alert"]')
      expect(alert).toBeInTheDocument()
    })

    it('should have slide-down animation', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test" />
      )
      const feedbackDiv = container.firstChild as HTMLElement
      expect(feedbackDiv.className).toContain('animate-slide-down')
    })

    it('should have padding on alert', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      expect(alert.className).toContain('p-4')
    })
  })

  describe('content', () => {
    it('should render message with bold font', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test message" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      const title = alert.querySelector('h5') as HTMLElement
      expect(title.className).toContain('font-bold')
    })

    it('should have white text on alert', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test message" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      expect(alert.className).toContain('text-white')
    })

    it('should have icon and message inside alert title', () => {
      const { container } = render(
        <VoteFeedback type="success" message="Test" />
      )
      const alert = container.querySelector('[role="alert"]') as HTMLElement
      const title = alert.querySelector('h5')
      expect(title).toBeInTheDocument()
      expect(title?.textContent).toContain('✓')
      expect(title?.textContent).toContain('Test')
    })
  })

  describe('edge cases', () => {
    it('should handle empty message', () => {
      render(<VoteFeedback type="success" message="" />)
      expect(screen.getByText('✓')).toBeInTheDocument()
    })

    it('should handle long messages', () => {
      const longMessage = 'This is a very long message that should still be displayed correctly without breaking the layout'
      render(<VoteFeedback type="error" message={longMessage} />)
      expect(screen.getByText(longMessage)).toBeInTheDocument()
    })

    it('should handle messages with special characters', () => {
      const specialMessage = '<script>alert("xss")</script> & "quotes" \'single\''
      render(<VoteFeedback type="success" message={specialMessage} />)
      expect(screen.getByText(specialMessage)).toBeInTheDocument()
    })
  })
})
