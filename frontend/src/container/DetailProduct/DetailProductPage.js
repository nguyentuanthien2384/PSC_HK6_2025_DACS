import { getUser } from '../../utils/token';
import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProductRecommendService } from '../../services/userService';
import InfoDetailProduct from '../../component/Product/InfoDetailProduct';
import ProfileProduct from '../../component/Product/ProfileProduct';
import PageLoadBoundary from '../../component/PageLoadBoundary';
import './DetailProductPage.scss';

const DescriptionProduct = lazy(() => import('../../component/Product/DescriptionProduct'));
const ProductFeature = lazy(() => import('../../component/HomeFeature/ProductFeature'));
const ReviewProduct = lazy(() => import('../../component/Product/ReviewProduct'));
const tabs = [{ key: 'description', label: 'Mô tả sản phẩm' }, { key: 'specifications', label: 'Thông số chi tiết' }, { key: 'reviews', label: 'Đánh giá' }];

function DetailProductPage({ id, product, loadError, onRetry }) {
    const [selectedSize, setSelectedSize] = useState({});
    const userId = getUser()?.id;
    const [recommendations, setRecommendations] = useState([]);
    const [activeTab, setActiveTab] = useState('description');

    useEffect(() => {
        if (!product || !userId) return;
        const controller = new AbortController();
        getProductRecommendService({ limit: 12, userId, signal: controller.signal }).then((response) => {
            if (!controller.signal.aborted && response?.errCode === 0) {
                setRecommendations((response.data || []).filter((item) => String(item.id) !== id));
            }
        }).catch(() => {});
        return () => controller.abort();
    }, [id, product, userId]);

    const moveTabFocus = (event, index) => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        setActiveTab(tabs[next].key);
        event.currentTarget.parentElement.children[next].focus();
    };

    return (
        <main className="product-detail-page">
            <div className="product-detail-page__container">
                <nav className="product-detail-page__breadcrumb" aria-label="Đường dẫn">
                    <Link to="/">Trang chủ</Link><span aria-hidden="true">/</span>
                    <Link to="/shop">Cửa hàng</Link>
                    {product && <><span aria-hidden="true">/</span><span aria-current="page">{product.name}</span></>}
                </nav>
                {loadError ? (
                    <div className="product-detail-page__state" role="alert"><h1>Chưa thể hiển thị sản phẩm</h1><p>{loadError}</p><button type="button" onClick={onRetry}>Thử lại</button><Link to="/shop">Quay lại cửa hàng</Link></div>
                ) : !product ? (
                    <div className="product-detail-page__state" role="status"><p>Đang tải thông tin sản phẩm…</p><div className="product-detail-page__skeleton" aria-hidden="true" /></div>
                ) : (
                    <>
                        <InfoDetailProduct userId={userId} dataProduct={product} sendDataFromInforDetail={setSelectedSize} />
                        <section id="product-details" className="product-detail-page__details" aria-label="Thông tin chi tiết sản phẩm">
                            <div className="product-detail-page__tabs" role="tablist" aria-label="Thông tin sản phẩm">
                                {tabs.map((tab, index) => (
                                    <button type="button" key={tab.key} role="tab" id={`product-tab-${tab.key}`} aria-controls={`product-panel-${tab.key}`} aria-selected={activeTab === tab.key} tabIndex={activeTab === tab.key ? 0 : -1} onClick={() => setActiveTab(tab.key)} onKeyDown={(event) => moveTabFocus(event, index)}>{tab.label}</button>
                                ))}
                            </div>
                            {tabs.map((tab) => (
                                <div key={tab.key} role="tabpanel" id={`product-panel-${tab.key}`} aria-labelledby={`product-tab-${tab.key}`} hidden={activeTab !== tab.key} tabIndex={0} className="product-detail-page__panel">
                                    {tab.key === 'description' && activeTab === 'description' &&
                                        <PageLoadBoundary as="div"><Suspense fallback={<p role="status">Đang tải mô tả…</p>}>
                                            <DescriptionProduct data={product.contentHTML} markdown={product.contentMarkdown} />
                                        </Suspense></PageLoadBoundary>}
                                    {tab.key === 'specifications' && <ProfileProduct product={product} data={selectedSize} />}
                                    {tab.key === 'reviews' && activeTab === 'reviews' &&
                                        <PageLoadBoundary as="div"><Suspense fallback={<p role="status">Đang tải đánh giá…</p>}>
                                            <ReviewProduct productId={id} userId={userId} />
                                        </Suspense></PageLoadBoundary>}
                                </div>
                            ))}
                        </section>
                    </>
                )}
            </div>
            {product && !!recommendations.length && <PageLoadBoundary as="div"><Suspense fallback={null}>
                <ProductFeature title="Có thể bạn quan tâm" eyebrow="Khám phá thêm" data={recommendations} />
            </Suspense></PageLoadBoundary>}
        </main>
    );
}

export default DetailProductPage;
