import { readCatalog, readPublic, readRequest } from './catalogRequest';
import axios from '../axios';
import { setAuth } from '../utils/token';
import { getAllProductUser } from './userService';

jest.mock('../axios', () => ({ get: jest.fn() }));

const deferred = () => {
    let resolve;
    let reject;
    const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
    return { promise, resolve, reject };
};
const tick = () => Promise.resolve();

beforeEach(() => { jest.clearAllMocks(); localStorage.clear(); });

test('empty shop controls and All share the startup URL while active filters retain their values', async () => {
    axios.get.mockResolvedValue({ errCode: 0, data: [] });
    const page = { limit: 6, offset: 0 };
    await getAllProductUser({ ...page, preload: true, categoryId: '', brandId: '', sortPrice: '', sortName: '', keyword: '' });
    await getAllProductUser({ ...page, categoryId: 'ALL', brandId: 'ALL' });
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(axios.get).toHaveBeenCalledWith('/api/get-all-product-user', expect.objectContaining({ params: page, skipAuth: true }));
    const filters = { ...page, offset: 6, keyword: 'áo', brandId: 'B1', categoryId: 'C1', sortPrice: true };
    await getAllProductUser(filters);
    expect(axios.get.mock.calls.at(-1)[1].params).toEqual(filters);
});

test('simultaneous catalog reads share transport and every later read refreshes inventory', async () => {
    const network = deferred();
    axios.get.mockReturnValueOnce(network.promise).mockResolvedValueOnce({ stock: 1 });
    const first = readCatalog('/stock', { params: { limit: 6, keyword: '' } });
    const second = readCatalog('/stock', { params: { keyword: '', limit: 6 } });
    await tick();
    expect(axios.get).toHaveBeenCalledTimes(1);
    network.resolve({ stock: 2 });
    await expect(first).resolves.toEqual({ stock: 2 });
    await expect(second).resolves.toEqual({ stock: 2 });
    await expect(readCatalog('/stock', { params: { keyword: '', limit: 6 } })).resolves.toEqual({ stock: 1 });
    expect(axios.get).toHaveBeenCalledTimes(2);
});

test('startup can consume the matching preload after it finishes without reusing it for subsequent visits', async () => {
    axios.get.mockResolvedValueOnce({ stock: 2 }).mockResolvedValueOnce({ stock: 1 });
    await readCatalog('/initial', { params: { limit: 6 }, preload: true });
    await expect(readCatalog('/initial', { params: { limit: 6 } })).resolves.toEqual({ stock: 2 });
    expect(axios.get).toHaveBeenCalledTimes(1);
    await expect(readCatalog('/initial', { params: { limit: 6 } })).resolves.toEqual({ stock: 1 });
    expect(axios.get).toHaveBeenCalledTimes(2);
});

test('StrictMode cleanup and synchronous remount retain one active transport', async () => {
    const network = deferred();
    axios.get.mockReturnValue(network.promise);
    const controller = new AbortController();
    const old = readCatalog('/strict', { signal: controller.signal });
    const rejected = expect(old).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    controller.abort();
    const current = readCatalog('/strict', { signal: new AbortController().signal });
    await rejected;
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(axios.get.mock.calls[0][1].signal.aborted).toBe(false);
    network.resolve({ errCode: 0 });
    await expect(current).resolves.toEqual({ errCode: 0 });
});

test('unmounting the final subscriber aborts its transport while another active subscriber is protected', async () => {
    const network = deferred();
    axios.get.mockReturnValue(network.promise);
    const a = new AbortController();
    const b = new AbortController();
    const first = readCatalog('/abort', { signal: a.signal });
    const second = readCatalog('/abort', { signal: b.signal });
    const firstRejected = expect(first).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    const secondRejected = expect(second).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    await tick();
    a.abort();
    await firstRejected;
    expect(axios.get.mock.calls[0][1].signal.aborted).toBe(false);
    b.abort();
    await secondRejected;
    await tick();
    expect(axios.get.mock.calls[0][1].signal.aborted).toBe(true);
    network.reject(Object.assign(new Error('Cancelled'), { code: 'ERR_CANCELED' }));
    await tick();
});

test('different filters and different account tokens never share a request', async () => {
    axios.get.mockResolvedValue({ errCode: 0 });
    const a = readCatalog('/scope', { params: { category: 'A' } });
    const b = readCatalog('/scope', { params: { category: 'B' } });
    setAuth('new-account', { id: 2 });
    const c = readCatalog('/scope', { params: { category: 'A' } });
    await Promise.all([a, b, c]);
    expect(axios.get).toHaveBeenCalledTimes(3);
});

test('failed requests can be retried and already cancelled reads never start transport', async () => {
    axios.get.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ errCode: 0 });
    await expect(readCatalog('/retry')).rejects.toThrow('Offline');
    await expect(readCatalog('/retry')).resolves.toEqual({ errCode: 0 });
    const controller = new AbortController();
    controller.abort();
    await expect(readCatalog('/never', { signal: controller.signal })).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(axios.get).toHaveBeenCalledTimes(2);
});

test('a post-mutation fresh read does not reuse a pending response from before the change', async () => {
    const old = deferred();
    const current = deferred();
    axios.get.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const previousRead = readRequest('/orders/fresh');
    const freshRead = readRequest('/orders/fresh', { fresh: true });
    const subscriber = readRequest('/orders/fresh');
    await tick();
    expect(axios.get).toHaveBeenCalledTimes(2);
    old.resolve({ statusId: 'S5' });
    await expect(previousRead).resolves.toEqual({ statusId: 'S5' });
    current.resolve({ statusId: 'S6' });
    await expect(freshRead).resolves.toEqual({ statusId: 'S6' });
    await expect(subscriber).resolves.toEqual({ statusId: 'S6' });
});

test('cancelling an obsolete read aborts only its transport after a fresh read replaces it', async () => {
    const old = deferred();
    const current = deferred();
    axios.get.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const controller = new AbortController();
    const previousRead = readRequest('/orders/cancel-old', { signal: controller.signal });
    const freshRead = readRequest('/orders/cancel-old', { fresh: true });
    const cancelledRead = expect(previousRead).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    await tick();
    controller.abort();
    await cancelledRead;
    await tick();
    expect(axios.get.mock.calls[0][1].signal.aborted).toBe(true);
    expect(axios.get.mock.calls[1][1].signal.aborted).toBe(false);
    old.reject(Object.assign(new Error('Cancelled'), { code: 'ERR_CANCELED' }));
    current.resolve({ errCode: 0 });
    await expect(freshRead).resolves.toEqual({ errCode: 0 });
});

test('public storefront reads skip the token and are shared across accounts so the CDN can cache them', async () => {
    axios.get.mockResolvedValue({ errCode: 0 });
    const network = deferred();
    axios.get.mockReturnValueOnce(network.promise);
    setAuth('account-a', { id: 1 });
    const a = readPublic('/api/get-all-product-user', { params: { limit: 12 } });
    setAuth('account-b', { id: 2 });
    const b = readPublic('/api/get-all-product-user', { params: { limit: 12 } });
    await tick(); await tick();
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(axios.get).toHaveBeenCalledWith('/api/get-all-product-user', expect.objectContaining({ skipAuth: true, params: { limit: 12 } }));
    network.resolve({ errCode: 0, data: [] });
    await Promise.all([a, b]);
    await readCatalog('/api/private', {});
    expect(axios.get.mock.calls.at(-1)[1].skipAuth).toBeUndefined();
});
