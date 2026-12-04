import { getUser } from '../../utils/token';
import React, { lazy, Suspense, useState, useEffect } from 'react';
import HomeBanner from '../../component/HomeFeature/HomeBanner';
import MainFeature from '../../component/HomeFeature/MainFeature';
import ProductFeature from '../../component/HomeFeature/ProductFeature';
import NewProductFeature from '../../component/HomeFeature/NewProductFeature';
import HomeBlog from '../../component/HomeFeature/HomeBlog';
import { getAllBanner, getProductFeatureService, getProductNewService, getNewBlog, getProductRecommendService } from '../../services/userService';
import './HomePage.scss';

const initialCollection = { data: [], loading: true, error: '' };
const HomeCarousel = lazy(() => import('../../component/HomeFeature/HomeCarousel').catch(() => ({
    default: ({ banners }) => <HomeBanner image={banners[0].image} name={banners[0].name} priority />,
})));

function HomePage() {
    const [featured, setFeatured] = useState(initialCollection);
    const [newProducts, setNewProducts] = useState(initialCollection);
    const [recommendations, setRecommendations] = useState({ data: [], loading: false, error: '' });
    const [blogs, setBlogs] = useState([]);
    const [banners, setBanners] = useState([]);

    useEffect(() => {
        let cancelled = false;
        const controller = new AbortController();
        const loadCollection = async (request, update) => {
            try {
                const response = await request;
                if (!response || response.errCode !== 0 || !Array.isArray(response.data)) {
                    throw new Error('Không thể tải sản phẩm');
                }
                if (!cancelled) update({ data: response.data, loading: false, error: '' });
            } catch (error) {
                if (!cancelled) update({ data: [], loading: false, error: 'load-failed' });
            }
        };
        loadCollection(getProductFeatureService(6, { signal: controller.signal }), setFeatured);
        loadCollection(getProductNewService(8, { signal: controller.signal }), setNewProducts);

        const user = getUser();
        if (user) {
            setRecommendations(initialCollection);
            loadCollection(getProductRecommendService({ limit: 20, userId: user.id, signal: controller.signal }), setRecommendations);
        }

        getAllBanner({ limit: 6, offset: 0, keyword: '', signal: controller.signal })
            .then((response) => {
                if (!cancelled && response?.errCode === 0) setBanners(response.data || []);
            })
            .catch(() => {});
        getNewBlog(3, { signal: controller.signal })
            .then((response) => {
                if (!cancelled && response?.errCode === 0) setBlogs(response.data || []);
            })
            .catch(() => {});
        window.scrollTo(0, 0);
        return () => { cancelled = true; controller.abort(); };
    }, []);

    const firstBanner = banners[0];
    const staticBanner = firstBanner && <HomeBanner image={firstBanner.image} name={firstBanner.name} priority />;

    return (
        <main className="store-home">
            {banners.length > 1
                ? <Suspense fallback={staticBanner}><HomeCarousel banners={banners} /></Suspense>
                : staticBanner}
            <MainFeature />
            <ProductFeature
                title="Gợi ý sản phẩm"
                eyebrow="Dành riêng cho bạn"
                description="Thêm lựa chọn phù hợp với phong cách bạn yêu thích."
                {...recommendations}
                hideWhenEmpty
            />
            <ProductFeature
                title="Sản phẩm đặc trưng"
                description="Những thiết kế nổi bật, dễ dàng kết hợp cùng phong cách của bạn."
                {...featured}
            />
            <NewProductFeature
                title="Sản phẩm mới"
                description="Cập nhật phong cách với những sản phẩm mới nhất tại cửa hàng."
                {...newProducts}
            />
            {!!blogs.length && <HomeBlog data={blogs} />}
        </main>
    );
}

export default HomePage;
