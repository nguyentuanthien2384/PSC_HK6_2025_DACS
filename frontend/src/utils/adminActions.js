import { toast } from 'react-toastify';

const successText = (response, fallback) => response?.errMessage && !/^ok$/i.test(response.errMessage) ? response.errMessage : fallback;

// Asks before deleting, then shows the server's reason when the delete is refused.
export async function confirmAndDelete({ label, request, onDone, confirm = message => window.confirm(message) }) {
    if (!confirm(`Xóa ${label}? Thao tác này không thể hoàn tác.`)) return false;
    try {
        const response = await request();
        if (response && response.errCode === 0) {
            toast.success(successText(response, `Đã xóa ${label}.`));
            if (onDone) await onDone();
            return true;
        }
        toast.error(response?.errMessage || `Không thể xóa ${label}.`);
    } catch (error) {
        toast.error(error?.message || `Không thể xóa ${label}.`);
    }
    return false;
}

// Shows the server message for every failed save instead of a generic text.
export async function submitAdminForm({ request, success, failure, onDone }) {
    try {
        const response = await request();
        if (response && response.errCode === 0) {
            toast.success(success);
            if (onDone) await onDone(response);
            return true;
        }
        toast.error(response?.errMessage || failure);
    } catch (error) {
        toast.error(error?.message || failure);
    }
    return false;
}
