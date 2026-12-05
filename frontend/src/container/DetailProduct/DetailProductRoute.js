import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getDetailProductByIdService } from '../../services/userService';
import { lazyPage } from '../../utils/lazyPage';

const DetailProductPage = lazyPage(() => import('./DetailProductPage'));

export default function DetailProductRoute() {
    const { id } = useParams();
    return <ProductDetailLoader key={id} id={id} />;
}

function ProductDetailLoader({ id }) {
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

    return <DetailProductPage id={id} product={current?.product} loadError={current?.error}
        onRetry={() => setRetry((value) => value + 1)} />;
}

DetailProductRoute.preload = DetailProductPage.preload;
