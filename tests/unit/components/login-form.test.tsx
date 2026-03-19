import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '../../helpers/render-helper';
import { LoginForm } from '@/components/features/auth/login-form';

// ── Mocks ───────────────────────────────────────
const mockLogin = vi.fn();
const mockPush = vi.fn();
let mockIsLoading = false;
let mockError: string | null = null;

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    login: mockLogin,
    get isLoading() { return mockIsLoading; },
    get error() { return mockError; },
  }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

// ── Tests ───────────────────────────────────────
describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsLoading = false;
    mockError = null;
  });

  it('should render the sign in form with all fields', () => {
    render(<LoginForm />);

    expect(screen.getByText('Sign In')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
  });

  it('should render a link to the register page', () => {
    render(<LoginForm />);

    const registerLink = screen.getByText('Register');
    expect(registerLink).toBeInTheDocument();
    expect(registerLink.closest('a')).toHaveAttribute('href', '/register');
  });

  it('should call login with email and password on submit', async () => {
    mockLogin.mockResolvedValue(undefined);
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'mypassword123' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('test@example.com', 'mypassword123');
    });
  });

  it('should navigate to home on successful login', async () => {
    mockLogin.mockResolvedValue(undefined);
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'password' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/');
    });
  });

  it('should have required email and password fields', () => {
    render(<LoginForm />);

    expect(screen.getByLabelText('Email')).toBeRequired();
    expect(screen.getByLabelText('Password')).toBeRequired();
  });

  it('should use correct input types', () => {
    render(<LoginForm />);

    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });

  it('should show "Signing in..." text when loading', () => {
    mockIsLoading = true;
    render(<LoginForm />);

    expect(screen.getByRole('button', { name: 'Signing in...' })).toBeInTheDocument();
  });

  it('should disable submit button when loading', () => {
    mockIsLoading = true;
    render(<LoginForm />);

    expect(screen.getByRole('button', { name: 'Signing in...' })).toBeDisabled();
  });

  it('should display error message when error exists', () => {
    mockError = 'Invalid email or password';
    render(<LoginForm />);

    expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
  });
});
