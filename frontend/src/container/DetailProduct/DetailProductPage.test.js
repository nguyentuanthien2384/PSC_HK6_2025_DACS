import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { useLocation, useParams } from 'react-router-dom';
import DetailProductRoute from './DetailProductRoute';
import { getDetailProductByIdService } from '../../services/userService';

jest.mock('react-router-dom', () => ({ useParams: jest.fn(), useLocation: jest.fn(), Link: ({ children, to }) => <a href={to}>{children}</a> }), { virtual: true });
jest.mock('../../services/userService', () => ({ getDetailProductByIdService: jest.fn(), getProductRecommendService: jest.fn() }));
jest.mock('../../component/Product/InfoDetailProduct', () => ({ dataProduct }) => <h1>{dataProduct.name}</h1>);
jest.mock('../../component/Product/DescriptionProduct', () => () => null);
jest.mock('../../component/Product/ProfileProduct', () => () => null);
jest.mock('../../component/Product/ReviewProduct', () => () => null);
jest.mock('../../component/HomeFeature/ProductFeature', () => () => null);

test('moving between products clears the previous product immediately and ignores an obsolete detail request', async () => {
    localStorage.clear();
    useLocation.mockReturnValue({});
    let finishSecond;
    getDetailProductByIdService.mockResolvedValueOnce({ errCode: 0, data: { id: 1, name: 'Sản phẩm A' } })
        .mockImplementationOnce(() => new Promise(resolve => { finishSecond = resolve; }));
    useParams.mockReturnValue({ id: '1' });
    const { rerender } = render(<DetailProductRoute />);
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải thông tin sản phẩm');
    expect(getDetailProductByIdService).toHaveBeenCalledWith('1', { signal: expect.any(AbortSignal) });
    await screen.findByRole('heading', { name: 'Sản phẩm A' });
    useParams.mockReturnValue({ id: '2' });
    rerender(<DetailProductRoute />);
    expect(screen.queryByRole('heading', { name: 'Sản phẩm A' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải thông tin sản phẩm');
    const secondSignal = getDetailProductByIdService.mock.calls[1][1].signal;
    getDetailProductByIdService.mockImplementationOnce(() => new Promise(() => {}));
    useParams.mockReturnValue({ id: '1' });
    rerender(<DetailProductRoute />);
    expect(screen.queryByRole('heading', { name: 'Sản phẩm A' })).not.toBeInTheDocument();
    getDetailProductByIdService.mockResolvedValueOnce({ errCode: 0, data: { id: 3, name: 'Sản phẩm C' } });
    useParams.mockReturnValue({ id: '3' });
    rerender(<DetailProductRoute />);
    await screen.findByRole('heading', { name: 'Sản phẩm C' });
    expect(secondSignal.aborted).toBe(true);
    await act(async () => finishSecond({ errCode: 0, data: { id: 2, name: 'Sản phẩm B' } }));
    expect(screen.queryByRole('heading', { name: 'Sản phẩm B' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sản phẩm C' })).toBeInTheDocument();
});

test('a card opens with its own preview while current details load and removes it on error', async () => {
    useParams.mockReturnValue({ id: '2' });
    const productPreview = { id: 2, name: 'Áo polo', displayedPrice: '125.000 ₫', thumbnail: '/polo.webp' };
    useLocation.mockReturnValue({ state: { productPreview } });
    let finish;
    getDetailProductByIdService.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    render(<DetailProductRoute />);
    expect(screen.getByRole('heading', { name: 'Áo polo' })).toBeInTheDocument();
    expect(screen.getByText('125.000 ₫')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute('src', '/polo.webp');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await act(async () => finish({ errCode: 2, errMessage: 'Sản phẩm không tồn tại' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Sản phẩm không tồn tại');
    expect(screen.queryByText('Áo polo')).not.toBeInTheDocument();
});
