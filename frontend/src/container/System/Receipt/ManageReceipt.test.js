import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ManageReceipt from './ManageReceipt';
import { getAllReceipt, deleteReceiptService } from '../../../services/userService';
import { toast } from 'react-toastify';
import CommonUtils from '../../../utils/CommonUtils';

jest.mock('react-router-dom', () => {
    global.TextEncoder = require('util').TextEncoder;
    return jest.requireActual('../../../../node_modules/react-router/dist/development/index.js');
}, { virtual: true });
jest.mock('../../../services/userService', () => ({ getAllReceipt: jest.fn(), deleteReceiptService: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../../../utils/CommonUtils', () => ({ exportExcel: jest.fn() }));
beforeEach(() => { jest.clearAllMocks(); getAllReceipt.mockResolvedValue({ errCode: 0, count: 7, data: [{ id: 12, createdAt: '2026-10-14T01:00:00Z', supplierData: null, userData: null }] }); });

test('missing supplier/account history stays readable and staff can create or open a receipt', async () => {
    render(<MemoryRouter><ManageReceipt /></MemoryRouter>);
    expect(await screen.findByText('Nhà cung cấp không còn tồn tại')).toBeInTheDocument();
    expect(screen.getByText('Tài khoản không còn tồn tại')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+ Tạo phiếu nhập' })).toHaveAttribute('href', '/system/home/add-receipt');
    expect(screen.getByRole('link', { name: 'Xem chi tiết' })).toHaveAttribute('href', '/system/home/detail-receipt/12');
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(getAllReceipt).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 6 })));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));
    await waitFor(() => expect(CommonUtils.exportExcel).toHaveBeenCalled());
    expect(getAllReceipt).toHaveBeenLastCalledWith({});
});

test('deleting a receipt asks first, reloads on success and shows the server reason when stock was already used', async () => {
    const confirm = jest.spyOn(window, 'confirm');
    render(<MemoryRouter><ManageReceipt /></MemoryRouter>);
    await screen.findByText('Nhà cung cấp không còn tồn tại');
    confirm.mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole('button', { name: 'Xóa phiếu nhập 12' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xóa phiếu nhập 12' })).toBeEnabled());
    expect(deleteReceiptService).not.toHaveBeenCalled();
    deleteReceiptService.mockResolvedValueOnce({ errCode: 2, errMessage: 'Không thể xóa phiếu nhập của hàng đã kiểm kê; cần giữ nguồn gốc tồn kho.' });
    confirm.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Xóa phiếu nhập 12' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không thể xóa phiếu nhập của hàng đã kiểm kê; cần giữ nguồn gốc tồn kho.'));
    expect(deleteReceiptService).toHaveBeenCalledWith({ data: { id: 12 } });
    const loads = getAllReceipt.mock.calls.length;
    deleteReceiptService.mockResolvedValueOnce({ errCode: 0, errMessage: 'ok' });
    confirm.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Xóa phiếu nhập 12' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Đã xóa phiếu nhập #12.'));
    await waitFor(() => expect(getAllReceipt.mock.calls.length).toBeGreaterThan(loads));
    confirm.mockRestore();
});
