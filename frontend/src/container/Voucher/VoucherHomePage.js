import React, { useEffect, useRef, useState } from 'react';
import ReactPaginate from 'react-paginate';
import { toast } from 'react-toastify';
import { getAllVoucher, saveUserVoucherService } from '../../services/userService';
import { PAGINATION } from '../../utils/constant';
import { getUser } from '../../utils/token';
import { voucherListingError } from '../../utils/voucher';
import bannerPhoto from '../../resources/img/banner-voucher.jfif';
import voucherTodayPhoto from '../../resources/img/voucher-today.png';
import voucherAllPhoto from '../../resources/img/voucher-all.jfif';
import applyVoucherPhoto from '../../resources/img/applyVoucher.jfif';
import VoucherItem from './VoucherItem';
import './VoucherHomePage.scss';

function VoucherHomePage() {
    const [vouchers, setVouchers] = useState([]);
    const [pageIndex, setPageIndex] = useState(0);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [retry, setRetry] = useState(0);
    const [savingId, setSavingId] = useState(null);
    const [saved, setSaved] = useState({});
    const pendingSave = useRef(false);

    useEffect(() => {
        let active = true;
        const controller = new AbortController();
        setLoading(true);
        setLoadError('');
        getAllVoucher({ signal: controller.signal }).then(response => {
            if (!active) return;
            if (response?.errCode !== 0 || !Array.isArray(response.data)) {
                throw new Error(response?.errMessage || 'Chưa thể tải mã giảm giá.');
            }
            setVouchers(response.data);
        }).catch(error => {
            if (active) setLoadError(error.message || 'Chưa thể tải mã giảm giá.');
        }).finally(() => {
            if (active) setLoading(false);
        });
        return () => { active = false; controller.abort(); };
    }, [retry]);

    const saveVoucher = async (id) => {
        if (pendingSave.current) return;
        const user = getUser();
        if (!user?.id) {
            toast.error('Đăng nhập để lưu mã giảm giá');
            return;
        }
        pendingSave.current = true;
        setSavingId(id);
        try {
            const response = await saveUserVoucherService({ userId: user.id, voucherId: id });
            if (response?.errCode !== 0) throw new Error(response?.errMessage || 'Chưa thể lưu mã giảm giá.');
            setSaved(current => ({ ...current, [id]: user.id }));
            toast.success('Lưu mã voucher thành công');
        } catch (error) {
            toast.error(error.message || 'Chưa thể lưu mã giảm giá.');
        } finally {
            pendingSave.current = false;
            setSavingId(null);
        }
    };

    const userId = getUser()?.id;
    const now = Date.now();
    const eligible = vouchers.filter(voucher => !voucherListingError(voucher, now));
    const pageSize = PAGINATION.pagerow;
    const pageCount = Math.ceil(eligible.length / pageSize);
    const visiblePage = Math.min(pageIndex, Math.max(0, pageCount - 1));

    return (
        <main className="voucher-container">
            <div className="voucher-banner">
                <img className="photo-banner" src={bannerPhoto} alt="Ưu đãi của cửa hàng" />
                <img src={voucherTodayPhoto} alt="Voucher hôm nay" />
                <img src={voucherAllPhoto} alt="Mã giảm giá cho đơn hàng" loading="lazy" />
                <img src={applyVoucherPhoto} alt="Cách áp dụng voucher" loading="lazy" />
            </div>
            <section className="voucher-catalog" aria-labelledby="voucher-catalog-title" aria-busy={loading}>
                <h1 id="voucher-catalog-title">Mã giảm giá</h1>
                {loading ? <p role="status">Đang tải mã giảm giá…</p> : loadError ? (
                    <p role="alert">{loadError} <button type="button" onClick={() => setRetry(current => current + 1)}>Thử lại</button></p>
                ) : !eligible.length ? <p>Hiện chưa có mã giảm giá khả dụng.</p> : (
                    <div className="voucher-list">
                        {eligible.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize).map(voucher => (
                            <VoucherItem
                                key={voucher.id}
                                voucher={voucher}
                                saving={savingId === voucher.id}
                                disabled={savingId !== null}
                                saved={!!userId && saved[voucher.id] === userId}
                                onSave={saveVoucher}
                            />
                        ))}
                    </div>
                )}
                {!loading && !loadError && pageCount > 1 && <nav className="box-pagination" aria-label="Phân trang mã giảm giá">
                    <ReactPaginate
                        previousLabel="Quay lại"
                        nextLabel="Tiếp"
                        previousAriaLabel="Trang trước"
                        nextAriaLabel="Trang sau"
                        ariaLabelBuilder={page => `Trang ${page}`}
                        breakLabel="…"
                        pageCount={pageCount}
                        forcePage={visiblePage}
                        disableInitialCallback
                        marginPagesDisplayed={1}
                        containerClassName="pagination justify-content-center"
                        pageClassName="page-item"
                        pageLinkClassName="page-link"
                        previousLinkClassName="page-link"
                        nextClassName="page-item"
                        nextLinkClassName="page-link"
                        breakLinkClassName="page-link"
                        breakClassName="page-item"
                        activeClassName="active"
                        onPageChange={({ selected }) => setPageIndex(selected)}
                    />
                </nav>}
            </section>
        </main>
    );
}

export default VoucherHomePage;
