import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import Lightbox from 'react-image-lightbox';
import 'react-image-lightbox/style.css';
import '../Banner/AddBanner.scss';
import { getAdminContent, updateAdminContentStatus } from '../../../services/adminContentService';
import { confirmAndDelete } from '../../../utils/adminActions';
import { PAGINATION } from '../../../utils/constant';
import CommonUtils from '../../../utils/CommonUtils';
import AdminPagination from '../AdminPagination';
import FormSearch from '../../../component/Search/FormSearch';
import usePagedAdminList from '../usePagedAdminList';

const STATUS = { S1: 'Đang hiển thị', S2: 'Đã ẩn' };

// Shared admin list for banners and blog posts: shows hidden items, toggles visibility and deletes.
export default function ManageContent({ type, title, label, addPath, editPath, searchTitle, columns, deleteRequest, exportName, exportFile }) {
    const [keyword, setKeyword] = useState(''), [statusId, setStatusId] = useState('ALL');
    const [preview, setPreview] = useState(''), [busyId, setBusyId] = useState(null), [exporting, setExporting] = useState(false);
    const request = useCallback(params => getAdminContent({ ...params, type }), [type]);
    const { data, count, total, page, setPage, loading, error, reload } = usePagedAdminList(request, { keyword, statusId });

    const toggle = async item => {
        if (busyId) return;
        const statusTo = item.statusId === 'S1' ? 'S2' : 'S1';
        if (statusTo === 'S2' && !window.confirm(`Ẩn ${label} này khỏi cửa hàng? Bạn có thể hiện lại bất cứ lúc nào.`)) return;
        setBusyId(item.id);
        try {
            const response = await updateAdminContentStatus({ type, id: item.id, statusId: statusTo });
            if (response?.errCode !== 0) throw new Error(response?.errMessage || `Không thể cập nhật ${label}.`);
            toast.success(response.errMessage); reload();
        } catch (failure) { toast.error(failure.message || `Không thể cập nhật ${label}.`); }
        finally { setBusyId(null); }
    };
    const remove = async item => {
        if (busyId) return;
        setBusyId(item.id);
        try { await confirmAndDelete({ label, request: () => deleteRequest(item.id), onDone: reload }); }
        finally { setBusyId(null); }
    };
    const exportAll = async () => {
        if (exporting || !total) return;
        setExporting(true);
        try {
            const rows = [];
            for (let offset = 0; offset < total; offset += 100) {
                const response = await getAdminContent({ type, keyword, statusId, limit: 100, offset });
                if (response?.errCode !== 0) throw new Error(response?.errMessage || 'Không thể xuất Excel.');
                rows.push(...response.data.map(({ image, imageVersion, ...row }) => ({ ...row, statusId: STATUS[row.statusId] || row.statusId })));
            }
            await CommonUtils.exportExcel(rows, exportName, exportFile);
        } catch (failure) { toast.error(failure.message || 'Không thể xuất Excel.'); }
        finally { setExporting(false); }
    };

    return <div className="container-fluid px-4">
        <h1 className="mt-4">{title}</h1>
        <div className="card mb-4">
            <div className="card-header">
                <i className="fas fa-table me-1" /> Danh sách {label}
                <Link className="btn btn-primary btn-sm float-right" to={addPath}>+ Thêm {label}</Link>
            </div>
            <div className="card-body">
                <div className="row">
                    <div className="col-md-4"><FormSearch title={searchTitle} handleOnchange={value => { if (value === '') setKeyword(''); }} handleSearch={value => setKeyword(value.trim())} /></div>
                    <div className="col-md-3">
                        <select aria-label="Lọc trạng thái" className="form-control" value={statusId} onChange={event => setStatusId(event.target.value)}>
                            <option value="ALL">Tất cả trạng thái</option><option value="S1">Đang hiển thị</option><option value="S2">Đã ẩn</option>
                        </select>
                    </div>
                    <div className="col-md-5"><button type="button" style={{ float: 'right' }} disabled={exporting || !total} onClick={exportAll} className="btn btn-success">{exporting ? 'Đang xuất…' : 'Xuất Excel'}</button></div>
                </div>
                <p role="status" style={{ minHeight: 24 }}>{loading ? 'Đang tải…' : `${total.toLocaleString('vi-VN')} ${label}`}</p>
                {error && <p role="alert" className="text-danger">{error} <button type="button" className="btn btn-sm btn-outline-secondary" onClick={reload}>Thử lại</button></p>}
                <div className="table-responsive" aria-busy={loading}>
                    <table className="table table-bordered" width="100%">
                        <thead><tr><th>STT</th>{columns.map(column => <th key={column.title}>{column.title}</th>)}<th>Hình ảnh</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                        <tbody>
                            {!loading && !data.length && <tr><td colSpan={columns.length + 4}>{error ? 'Dữ liệu chưa tải được.' : `Chưa có ${label} phù hợp.`}</td></tr>}
                            {data.map((item, index) => <tr key={item.id}>
                                <td>{page * PAGINATION.pagerow + index + 1}</td>
                                {columns.map(column => <td key={column.title}>{column.render(item)}</td>)}
                                <td style={{ width: '25%' }}>{item.image && <button type="button" aria-label={`Xem ảnh ${label} ${item.id}`} onClick={() => setPreview(item.image)} className="box-img-preview border-0" style={{ backgroundImage: `url(${item.image})`, width: '100%' }} />}</td>
                                <td><span className={`badge ${item.statusId === 'S1' ? 'badge-success' : 'badge-secondary'}`}>{STATUS[item.statusId] || item.statusId}</span></td>
                                <td style={{ width: '18%' }}>
                                    <Link to={`${editPath}/${item.id}`}>Sửa</Link>{' · '}
                                    <button type="button" className="btn btn-link p-0" disabled={busyId !== null} onClick={() => toggle(item)}>{item.statusId === 'S1' ? 'Ẩn' : 'Hiện'}</button>{' · '}
                                    <button type="button" className="btn btn-link p-0 text-danger" aria-label={`Xóa ${label} ${item.id}`} disabled={busyId !== null} onClick={() => remove(item)}>Xóa</button>
                                </td>
                            </tr>)}
                        </tbody>
                    </table>
                </div>
            </div>
            <AdminPagination pageCount={count} forcePage={page} loading={loading} total={total} pageSize={PAGINATION.pagerow} onPageChange={({ selected }) => setPage(selected)} />
        </div>
        {preview && <Lightbox mainSrc={preview} onCloseRequest={() => setPreview('')} />}
    </div>;
}
