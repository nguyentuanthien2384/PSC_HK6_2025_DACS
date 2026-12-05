import React, { Suspense, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getDetailProductByIdService } from '../../services/userService';
import { lazyWithPreload } from '../../utils/lazyPage';
import PageLoadBoundary from '../../component/PageLoadBoundary';
import '../../component/Product/InfoDetailProduct.scss';
import './DetailProductPage.scss';

const DetailProductPage = lazyWithPreload(() => import('./DetailProductPage'));

export default function DetailProductRoute() {
    const { id } = useParams();
    const preview = useLocation().state?.productPreview;
    return <ProductDetailLoader key={id} id={id} preview={String(preview?.id) === id ? preview : null} />;
}

function ProductDetailLoader({ id, preview }) {
    const [result, setResult] = useState(null);
    const [retry, setRetry] = useState(0);
    const current = result?.retry === retry ? result : null;

    useEffect(() => {
        const controller = new AbortController();
        getDetailProductByIdService(id, { signal: controller.signal }).then((response) => {
            if (controller.signal.aborted) return;
            if (response?.errCode !== 0 || !response.data) {
                throw new Error(response?.errMessage || 'Không tìm thấy sản phẩm.');
            }
            setResult({ retry, product: response.data });
        }).catch((error) => {
            if (!controller.signal.aborted) setResult({ retry, error: error.message });
        });
        return () => controller.abort();
    }, [id, retry]);

    const waiting = <div className="product-detail-page__container">
        {preview ? <div className="product-buy">
            <div className="product-buy__main-image">
                {preview.thumbnail && <img src={preview.thumbnail} alt={preview.name} />}
            </div>
            <div>
                <div className="product-buy__brand">{preview.brand}</div>
                <h1>{preview.name}</h1>
                <div className="product-buy__pricing"><strong>{preview.displayedPrice}</strong></div>
                <p role="status">Đang tải phiên bản và tồn kho…</p>
            </div>
        </div> : <div className="product-detail-page__state" role="status">
            <p>Đang tải thông tin sản phẩm…</p><div className="product-detail-page__skeleton" aria-hidden="true" />
        </div>}
    </div>;
    const name = current?.product?.name || (!current?.error && preview?.name);
    return <main className="product-detail-page">
        <div className="product-detail-page__container">
            <nav className="product-detail-page__breadcrumb" aria-label="Đường dẫn">
                <Link to="/">Trang chủ</Link><span aria-hidden="true">/</span><Link to="/shop">Cửa hàng</Link>
                {name && <><span aria-hidden="true">/</span><span aria-current="page">{name}</span></>}
            </nav>
        </div>
        {current?.error ? (
            <div className="product-detail-page__state" role="alert">
                <h1>Chưa thể hiển thị sản phẩm</h1><p>{current.error}</p>
                <button type="button" onClick={() => setRetry((value) => value + 1)}>Thử lại</button>
                <Link to="/shop">Quay lại cửa hàng</Link>
            </div>
        ) : (
            <PageLoadBoundary as="div"><Suspense fallback={waiting}>
                <DetailProductPage id={id} product={current?.product} pending={waiting} />
            </Suspense></PageLoadBoundary>
        )}
    </main>;
}

DetailProductRoute.preload = DetailProductPage.preload;
