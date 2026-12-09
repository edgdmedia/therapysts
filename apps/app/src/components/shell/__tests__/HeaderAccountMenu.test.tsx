import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, renderWithApp, screen, waitFor } from '../../../test/renderWithApp';

const logout = vi.fn().mockResolvedValue(undefined);
const navigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const orig = await importOriginal<typeof import('react-router-dom')>();
  return { ...orig, useNavigate: () => navigate };
});
vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      firstName: 'Ada',
      lastName: 'Okafor',
      email: 'ada@clinic.test',
      practiceName: 'Ada Clinic',
      platformAdmin: false,
      avatarUrl: null,
    },
    logout,
  }),
}));
const { HeaderAccountMenu } = await import('../HeaderAccountMenu');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// Re-mock platformAdmin for the admin-switch test.
function renderWithPlatformAdmin() {
  vi.doMock('../../../context/AuthContext', () => ({
    useAuth: () => ({
      profile: {
        firstName: 'Ada',
        lastName: 'Okafor',
        email: 'ada@clinic.test',
        practiceName: 'Ada Clinic',
        platformAdmin: true,
        avatarUrl: null,
      },
      logout,
    }),
  }));
}

describe('HeaderAccountMenu (B1)', () => {
  it('the trigger has aria-haspopup and starts with aria-expanded=false', () => {
    renderWithApp(<HeaderAccountMenu />);
    const btn = screen.getByRole('button', { name: /Account menu: Ada Okafor/ });
    expect(btn.getAttribute('aria-haspopup')).toBe('menu');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });

  it('clicking the trigger opens the menu and sets aria-expanded=true', async () => {
    renderWithApp(<HeaderAccountMenu />);
    fireEvent.click(screen.getByRole('button', { name: /Account menu:/ }));
    expect(screen.getByRole('menu', { name: /Account menu for Ada Okafor/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Account menu:/ }).getAttribute('aria-expanded')).toBe('true');
  });

  it('shows My profile, Settings, and Log out; hides "Switch to admin" when not a platform admin', async () => {
    renderWithApp(<HeaderAccountMenu />);
    fireEvent.click(screen.getByRole('button', { name: /Account menu:/ }));
    expect(await screen.findByRole('menuitem', { name: /My profile/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Settings/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Log out/ })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Switch to admin/ })).toBeNull();
    // The version is shown as text, not a menu item, so keyboard order is unchanged.
    expect(screen.getByText('Version test')).toBeTruthy();
  });

  it('displays the user name and practice as a non-menu-item header', async () => {
    renderWithApp(<HeaderAccountMenu />);
    fireEvent.click(screen.getByRole('button', { name: /Account menu:/ }));
    const menu = await screen.findByRole('menu');
    expect(menu.textContent).toContain('Ada Okafor');
    expect(menu.textContent).toContain('Ada Clinic');
  });

  it('Escape closes the menu and returns focus to the trigger button', async () => {
    renderWithApp(<HeaderAccountMenu />);
    const btn = screen.getByRole('button', { name: /Account menu:/ });
    fireEvent.click(btn);
    const menu = await screen.findByRole('menu');
    // Focus is on the first menu item
    expect((document.activeElement as HTMLElement)?.closest('[role="menu"]')).toBe(menu);
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(btn);
  });

  it('ArrowDown cycles through items, wraps at the end; ArrowUp wraps at the start', async () => {
    renderWithApp(<HeaderAccountMenu />);
    fireEvent.click(screen.getByRole('button', { name: /Account menu:/ }));
    const menu = await screen.findByRole('menu');
    const items = screen.getAllByRole('menuitem');
    // First item already focused by the open effect
    expect(document.activeElement).toBe(items[0]);
    // Move down
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[2]); // Log out (last, no admin switch)
    // Wrap to first
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[0]);
    // ArrowUp wraps to last
    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(items[items.length - 1]);
  });

  it('Home goes to the first item, End to the last', async () => {
    renderWithApp(<HeaderAccountMenu />);
    fireEvent.click(screen.getByRole('button', { name: /Account menu:/ }));
    const menu = await screen.findByRole('menu');
    const items = screen.getAllByRole('menuitem');
    fireEvent.keyDown(menu, { key: 'End' });
    expect(document.activeElement).toBe(items[items.length - 1]);
    fireEvent.keyDown(menu, { key: 'Home' });
    expect(document.activeElement).toBe(items[0]);
  });

  it('Log out calls logout() and navigates to /login', async () => {
    renderWithApp(<HeaderAccountMenu />);
    fireEvent.click(screen.getByRole('button', { name: /Account menu:/ }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Log out/ }));
    await waitFor(() => expect(logout).toHaveBeenCalled());
    expect(navigate).toHaveBeenCalledWith('/login', { replace: true });
  });

  it('the trigger has data-tour="account-menu" so the guided tour still works', () => {
    renderWithApp(<HeaderAccountMenu />);
    expect(screen.getByRole('button', { name: /Account menu:/ }).getAttribute('data-tour')).toBe('account-menu');
  });
});

describe('HeaderAccountMenu — platform admin', () => {
  it('shows "Switch to admin" when profile.platformAdmin is true', async () => {
    vi.resetModules();
    renderWithPlatformAdmin();
    const { HeaderAccountMenu: HAM } = await import('../HeaderAccountMenu');
    renderWithApp(<HAM />);
    fireEvent.click(screen.getByRole('button', { name: /Account menu:/ }));
    expect(await screen.findByRole('menuitem', { name: /Switch to admin/ })).toBeTruthy();
  });
});
