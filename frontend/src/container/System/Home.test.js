import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Home, { defaultRange, rangeError } from './Home';
import * as userService from '../../services/userService';

jest.mock('react-chartjs-2', () => {
    const chart = ({ data, options }) => <ul aria-label={options?.plugins?.title?.text}>{(data.labels || []).map((label, index) => <li key={`${label}-${index}`}>{label}: {data.datasets.map(set => set.data[index]).join(' / ')}</li>)}</ul>;
    return { Line: chart, Bar: chart, Pie: chart };
});
jest.mock('chart.js', () => ({ Chart: { register: jest.fn() }, CategoryScale: {}, LinearScale: {}, PointElement: {}, LineElement: {}, BarElement: {}, Title: {}, Tooltip: {}, Legend: {}, ArcElement: {} }));
jest.mock('react-datepicker', () => function Picker() { return <input aria-label="Bộ chọn ngày" />; });
jest.mock('react-router-dom', () => ({ Link: ({ children, to }) => <a href={to}>{children}</a> }), { virtual: true });
jest.mock('../../services/userService', () => ({ getCountCardStatistic: jest.fn(), getCountStatusOrder: jest.fn(), getStatisticByMonth: jest.fn(), getStatisticByDay: jest.fn(), getStatisticByRange: jest.fn() }));

const rangeTitle = 'Doanh thu và số đơn giao thành công theo từng ngày';
const rangeResponse = { errCode: 0, data: { dayCount: 4, totalRevenue: 720000, totalOrders: 5, arrayDayLable: ['30/12/2026', '31/12/2026', '01/01/2027', '02/01/2027'], arrayDayValue: [100000, 250000, 300000, 70000], arrayOrderCount: [1, 2, 1, 1] } };
beforeEach(() => {
    jest.clearAllMocks();
    userService.getCountCardStatistic.mockResolvedValue({ errCode: 0, data: {} });
    userService.getCountStatusOrder.mockResolvedValue({ errCode: 0, data: {} });
    userService.getStatisticByMonth.mockResolvedValue({ errCode: 0, data: {} });
    userService.getStatisticByDay.mockResolvedValue({ errCode: 0, data: {} });
    userService.getStatisticByRange.mockResolvedValue(rangeResponse);
});
const setRange = (from, to) => {
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: from } });
    fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: to } });
    fireEvent.click(screen.getByRole('button', { name: 'Xem biểu đồ' }));
};

test('range validation matches the backend: both dates, order, valid calendar days and at most 366 days', () => {
    expect(rangeError({ fromDate: '', toDate: '2026-10-01' })).toMatch('chọn đủ');
    expect(rangeError({ fromDate: '2026-02-30', toDate: '2026-03-01' })).toMatch('không hợp lệ');
    expect(rangeError({ fromDate: '2026-10-05', toDate: '2026-10-01' })).toMatch('trước hoặc bằng');
    expect(rangeError({ fromDate: '2025-01-01', toDate: '2026-01-02' })).toMatch('366');
    expect(rangeError({ fromDate: '2028-01-01', toDate: '2028-12-31' })).toBe('');
    expect(rangeError({ fromDate: '2026-10-05', toDate: '2026-10-05' })).toBe('');
    const range = defaultRange();
    expect(rangeError(range)).toBe('');
    expect((new Date(`${range.toDate}T00:00:00Z`) - new Date(`${range.fromDate}T00:00:00Z`)) / 86400000).toBe(29);
});

test('dashboard loads the last 30 days and draws one bar per day across month and year boundaries', async () => {
    render(<Home />);
    await waitFor(() => expect(userService.getStatisticByRange).toHaveBeenCalledWith(defaultRange()));
    setRange('2026-12-30', '2027-01-02');
    await waitFor(() => expect(userService.getStatisticByRange).toHaveBeenLastCalledWith({ fromDate: '2026-12-30', toDate: '2027-01-02' }));
    const chart = screen.getByRole('list', { name: rangeTitle });
    expect(chart.querySelectorAll('li')).toHaveLength(4);
    expect(chart).toHaveTextContent('01/01/2027: 300000 / 1');
    expect(screen.getByRole('status')).toHaveTextContent('4 ngày');
    expect(screen.getByRole('status')).toHaveTextContent('5 đơn');
});

test('invalid or too long ranges are blocked in the browser and clear the old chart', async () => {
    render(<Home />);
    await waitFor(() => expect(screen.getByRole('list', { name: rangeTitle }).querySelectorAll('li')).toHaveLength(4));
    const calls = userService.getStatisticByRange.mock.calls.length;
    setRange('2026-10-05', '2026-10-01');
    expect(await screen.findByRole('alert')).toHaveTextContent('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');
    expect(screen.getByRole('list', { name: rangeTitle }).querySelectorAll('li')).toHaveLength(0);
    setRange('2025-01-01', '2026-01-02');
    expect(await screen.findByRole('alert')).toHaveTextContent('366');
    expect(userService.getStatisticByRange).toHaveBeenCalledTimes(calls);
});

test('backend errors for the range chart are shown without breaking other charts', async () => {
    userService.getStatisticByRange.mockResolvedValueOnce({ errCode: 1, errMessage: 'Khoảng thống kê tối đa 366 ngày.' });
    render(<Home />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Khoảng thống kê tối đa 366 ngày.');
    expect(userService.getStatisticByMonth).toHaveBeenCalled(); expect(userService.getStatisticByDay).toHaveBeenCalled();
});
