import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Badge } from '../components/Badge';
import { CardSkeleton, TableSkeleton } from '../components/LoadingSkeleton';
import { Login } from '../pages/Login';
import api from '../utils/api';

// Mock API layer requests to avoid network calls in test flows
vi.mock('../utils/api', () => ({
  default: {
    post: vi.fn(),
  }
}));

describe('Dashboard Frontend Unit Tests', () => {
  
  test('Badge Component - Renders status labels and classes correctly', () => {
    const { container: activeBadge } = render(<Badge status="active" />);
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
    expect(activeBadge.firstChild).toHaveClass('text-emerald-400');

    const { container: runningBadge } = render(<Badge status="running" />);
    expect(screen.getByText('RUNNING')).toBeInTheDocument();
    expect(runningBadge.firstChild).toHaveClass('text-amber-400');

    const { container: failedBadge } = render(<Badge status="failed" />);
    expect(screen.getByText('FAILED')).toBeInTheDocument();
    expect(failedBadge.firstChild).toHaveClass('text-rose-400');
  });

  test('LoadingSkeleton - Renders pulse frames correctly', () => {
    const { container: card } = render(<CardSkeleton />);
    expect(card.firstChild).toHaveClass('animate-pulse');

    const { container: table } = render(<TableSkeleton rows={3} />);
    expect(table.firstChild).toHaveClass('animate-pulse');
  });

  test('Login Page - Submits sign-in values and handles callback responses', async () => {
    const mockOnLogin = vi.fn();
    
    // Simulate user logs in successfully
    (api.post as any).mockResolvedValueOnce({
      data: {
        token: 'fake-jwt-token-xyz',
        user: { id: 'u-123', firstName: 'Jane', lastName: 'Doe', email: 'jane@test.com', role: 'MEMBER' }
      }
    });

    render(<Login onLoginSuccess={mockOnLogin} />);

    // Fill form elements
    const emailInput = screen.getByPlaceholderText('you@example.com');
    const passwordInput = screen.getByPlaceholderText('••••••••');
    const submitBtn = screen.getByRole('button', { name: 'Sign In' });

    fireEvent.change(emailInput, { target: { value: 'jane@test.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitBtn);

    // Assert API triggered with correct parameters
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/api/auth/login', {
        email: 'jane@test.com',
        password: 'password123',
      });
      expect(mockOnLogin).toHaveBeenCalledWith('fake-jwt-token-xyz', expect.any(Object));
    });
  });
});
