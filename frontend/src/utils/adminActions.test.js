import { toast } from 'react-toastify';
import { confirmAndDelete, submitAdminForm } from './adminActions';

jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
beforeEach(() => jest.clearAllMocks());

test('delete is skipped when the admin cancels the confirmation', async () => {
    const request = jest.fn();
    expect(await confirmAndDelete({ label: 'danh mục', request, confirm: () => false })).toBe(false);
    expect(request).not.toHaveBeenCalled();
});

test('a refused delete shows the server reason and does not reload', async () => {
    const onDone = jest.fn();
    const request = jest.fn().mockResolvedValue({ errCode: 2, errMessage: 'Không thể xóa danh mục "Áo" vì đang dùng cho 3 sản phẩm.' });
    expect(await confirmAndDelete({ label: 'danh mục', request, onDone, confirm: () => true })).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('Không thể xóa danh mục "Áo" vì đang dùng cho 3 sản phẩm.');
    expect(onDone).not.toHaveBeenCalled();
});

test('a successful delete reloads and uses a Vietnamese message instead of a bare ok', async () => {
    const onDone = jest.fn();
    expect(await confirmAndDelete({ label: 'banner', request: async () => ({ errCode: 0, errMessage: 'ok' }), onDone, confirm: () => true })).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Đã xóa banner.'); expect(onDone).toHaveBeenCalled();
    await confirmAndDelete({ label: 'banner', request: async () => ({ errCode: 0, errMessage: 'Đã xóa phương thức vận chuyển.' }), confirm: () => true });
    expect(toast.success).toHaveBeenLastCalledWith('Đã xóa phương thức vận chuyển.');
});

test('network or permission errors are reported instead of becoming unhandled rejections', async () => {
    await confirmAndDelete({ label: 'voucher', request: async () => { throw new Error('Bạn không có đủ quyền'); }, confirm: () => true });
    expect(toast.error).toHaveBeenCalledWith('Bạn không có đủ quyền');
    await submitAdminForm({ request: async () => { throw new Error(''); }, success: 'OK', failure: 'Lưu thất bại' });
    expect(toast.error).toHaveBeenLastCalledWith('Lưu thất bại');
});

test('form saves show the server message for every failure code and run follow-up only on success', async () => {
    const onDone = jest.fn();
    expect(await submitAdminForm({ request: async () => ({ errCode: 1, errMessage: 'Tên không được để trống và tối đa 100 ký tự.' }), success: 'Đã lưu', failure: 'Lưu thất bại', onDone })).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('Tên không được để trống và tối đa 100 ký tự.'); expect(onDone).not.toHaveBeenCalled();
    expect(await submitAdminForm({ request: async () => ({ errCode: 0 }), success: 'Đã lưu', failure: 'Lưu thất bại', onDone })).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Đã lưu'); expect(onDone).toHaveBeenCalledWith({ errCode: 0 });
});
