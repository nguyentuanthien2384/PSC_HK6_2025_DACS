import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import OrderHomePage from './OrderHomePage';
import { createNewOrderService, getAllAddressUserByUserIdService, getAllTypeShip, getPaymentMethods, paymentOrderService, paymentOrderZaloPayService } from '../../services/userService';
import { redirectToPayment } from '../../utils/payments';

const mockNavigate = jest.fn();
const mockDispatch = jest.fn();
let mockSearch = '';
const mockShipping = { id: 21, price: 30000, type: 'Giao hàng tiêu chuẩn' };
const mockCart = {
    listCartItem: [{ id: 1, quantity: 1, productData: { name: 'Áo', statusId: 'S1' },
        productDetail: { nameDetail: 'Đen', discountPrice: 100000 }, productdetailsizeData: { id: 6, stock: 10, sizeData: { value: 'M' } } }],
    dataVoucher: {}, dataTypeShip: mockShipping,
};

jest.mock('react-router-dom', () => ({
    useNavigate: () => mockNavigate,
    useLocation: () => ({ search: mockSearch }),
    NavLink: ({ to, children }) => <a href={to}>{children}</a>,
}), { virtual: true });
jest.mock('react-redux', () => ({ useDispatch: () => mockDispatch, useSelector: selector => selector({ shopcart: mockCart }) }));
jest.mock('../../utils/token', () => ({ getUser: () => ({ id: 8 }) }));
jest.mock('../../utils/payments', () => ({ ...jest.requireActual('../../utils/payments'), redirectToPayment: jest.fn() }));
jest.mock('../../services/userService', () => ({
    createNewOrderService: jest.fn(), getAllAddressUserByUserIdService: jest.fn(), getAllTypeShip: jest.fn(), getPaymentMethods: jest.fn(),
    paymentOrderService: jest.fn(), paymentOrderZaloPayService: jest.fn(),
}));
jest.mock('../../action/ShopCartAction', () => ({ ChooseTypeShipStart: jest.fn(), ChooseVoucherStart: jest.fn(), getItemCartStart: jest.fn() }));
jest.mock('../../component/ShopCart/ShopCartItem', () => () => <tr><td>Áo</td></tr>);
jest.mock('../ShopCart/VoucherModal', () => () => null);
jest.mock('../ShopCart/AdressUserModal', () => () => null);

beforeEach(() => {
    jest.clearAllMocks();
    mockSearch = '';
    getAllAddressUserByUserIdService.mockResolvedValue({ errCode: 0, data: [{ id: 51, shipName: 'Khách demo', shipAdress: 'TP HCM' }] });
    getAllTypeShip.mockResolvedValue({ errCode: 0, data: [mockShipping] });
    getPaymentMethods.mockResolvedValue({ errCode: 0, data: { paypal: true, vnpay: true, zalopay: false } });
});

test('shows gateway readiness and leaves COD available when the readiness endpoint fails', async () => {
    getPaymentMethods.mockRejectedValueOnce(new Error('Mất kết nối'));
    createNewOrderService.mockResolvedValue({ errCode: 0 });
    render(<OrderHomePage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa thể kiểm tra thanh toán trực tuyến');
    expect(screen.getByRole('button', { name: /PayPal/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /ZaloPay/ })).toHaveTextContent('Chưa khả dụng');
    const submit = screen.getByRole('button', { name: 'Đặt hàng' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/user/order/8'));
    expect(createNewOrderService).toHaveBeenCalledWith(expect.objectContaining({ addressUserId: 51, typeShipId: 21 }));
});

test.each([
    ['PayPal', 'paypal', paymentOrderService],
    ['ZaloPay', 'zalopay', paymentOrderZaloPayService],
])('%s uses the selected provider with the server-priced checkout payload', async (label, provider, request) => {
    getPaymentMethods.mockResolvedValue({ errCode: 0, data: { paypal: true, vnpay: true, zalopay: true } });
    const result = { errCode: 0, link: 'https://sandbox.example.com/approval', checkoutToken: 'pending', appTransId: '261127_order' };
    request.mockResolvedValue(result);
    render(<OrderHomePage />);
    const method = screen.getByRole('button', { name: label });
    await waitFor(() => expect(method).toBeEnabled());
    fireEvent.click(method);
    fireEvent.click(screen.getByRole('button', { name: `Tiếp tục với ${label}` }));
    await waitFor(() => expect(redirectToPayment).toHaveBeenCalledWith(provider, result, 8));
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ arrDataShopCart: [{ productId: 6, quantity: 1 }] }));
    expect(createNewOrderService).not.toHaveBeenCalled();
});

test('configured VNPay keeps the bank/language step and PayPal cancellation is visible', async () => {
    mockSearch = '?paymentCancelled=1';
    render(<OrderHomePage />);
    expect(screen.getByText(/Bạn đã hủy thanh toán PayPal/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'VNPay' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'VNPay' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục với VNPay' }));
    expect(mockNavigate).toHaveBeenCalledWith('/payment/vnpay', { state: { orderData: expect.objectContaining({ total: 130000 }) } });
});
