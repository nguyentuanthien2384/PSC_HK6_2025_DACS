import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import TopMenu from './TopMenu';
import LoginWebPage from '../Login/LoginWebPage';

let mockPath, mockQuery;
const mockSetParams = jest.fn();
jest.mock('react-router-dom', () => ({
    Link: ({ children, to, ...props }) => <a href={to} {...props}>{children}</a>,
    useLocation: () => ({ pathname: mockPath, search: mockQuery }),
    useSearchParams: () => [new URLSearchParams(mockQuery), mockSetParams],
}), { virtual: true });
jest.mock('../../utils/token', () => ({ getUser: () => null, clearAuth: jest.fn() }));
jest.mock('../../services/userService', () => ({ createNewUser: jest.fn(), handleLoginService: jest.fn() }));

beforeEach(() => { mockPath = '/'; mockQuery = ''; jest.clearAllMocks(); });

test('account links use distinct destinations and open the correct form', () => {
    const { rerender } = render(<TopMenu />);
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Đăng ký' })).toHaveAttribute('href', '/login?mode=register');
    expect(screen.getByText('Tiếng Việt')).toBeInTheDocument();
    mockPath = '/login';
    mockQuery = '?mode=register&redirect=%2Fshopcart';
    rerender(<><TopMenu /><LoginWebPage /></>);
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login?redirect=%2Fshopcart');
    expect(screen.getByRole('link', { name: 'Đăng ký' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByLabelText('Xác nhận mật khẩu')).toBeRequired();
    fireEvent.click(screen.getByRole('button', { name: 'Tôi đã có tài khoản' }));
    expect(mockSetParams.mock.calls[0][0].toString()).toBe('redirect=%2Fshopcart');
    mockQuery = '?redirect=%2Fshopcart';
    rerender(<><TopMenu /><LoginWebPage /></>);
    expect(screen.queryByLabelText('Xác nhận mật khẩu')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('autocomplete', 'current-password');
});

test('courier shortcut, account name and keyboard-accessible sign out appear after login', () => {
    render(<TopMenu user={{ id: 9, roleId: 'R3', lastName: 'An' }} />);
    expect(screen.getByRole('link', { name: 'An' })).toHaveAttribute('href', '/user/detail/9');
    expect(screen.getByRole('link', { name: 'Giao hàng' })).toHaveAttribute('href', '/shipper');
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeEnabled();
    expect(screen.queryByText('Đăng ký')).not.toBeInTheDocument();
});
