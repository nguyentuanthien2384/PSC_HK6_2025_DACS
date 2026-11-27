import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import VoucherHomePage from './VoucherHomePage';
import { getAllVoucher } from '../../services/userService';

jest.mock('../../services/userService', () => ({ getAllVoucher: jest.fn(), saveUserVoucherService: jest.fn() }));

const voucher = (id, changes = {}) => ({
    id,
    amount: 10,
    usedAmount: 1,
    codeVoucher: `Mã ${id}`,
    fromDate: String(Date.now() - 86400000),
    toDate: String(Date.now() + 86400000),
    typeVoucherOfVoucherData: { typeVoucher: 'money', value: 30000, minValue: 100000, maxValue: 0 },
    ...changes,
});

test('filters expired and exhausted vouchers before calculating public pages', async () => {
    const vouchers = [voucher(20, { toDate: '1' }), voucher(21, { usedAmount: 10 }),
        ...Array.from({ length: 7 }, (_, index) => voucher(index + 1))];
    getAllVoucher.mockResolvedValueOnce({ errCode: 0, data: vouchers, count: vouchers.length });

    render(<VoucherHomePage />);
    await screen.findByRole('heading', { name: 'Mã 1', exact: true });
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(screen.queryByRole('heading', { name: 'Mã 20' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Mã 21' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Mã 7' })).toBeInTheDocument();
});
