import React, { lazy, useEffect, useState } from 'react';
import PageLoadBoundary from '../component/PageLoadBoundary';

// Navigation and intent preloading share one import. Only code is retained;
// each mounted page still reads current prices, stock and account data.
function sharedImport(loader) {
    let pending;
    return () => {
        if (!pending) {
            pending = Promise.resolve().then(loader).catch((error) => {
                pending = undefined;
                throw error;
            });
        }
        return pending;
    };
}

export function lazyWithPreload(loader) {
    const preload = sharedImport(loader);
    const Page = lazy(preload);
    Page.preload = preload;
    return Page;
}

const loadingPage = <main className="route-loading" role="status">Đang tải trang…</main>;

export function lazyPage(loader, boundaryTag = 'main') {
    // Render a ready route immediately. Waiting for a Suspense reveal here also
    // delays the page's effects and discovery of every product image.
    let ready;
    const preload = sharedImport(async () => {
        ready = await loader();
        return ready;
    });
    function Page({ fallback = loadingPage, ...props }) {
        const [module, setModule] = useState(ready);
        const [failure, setFailure] = useState(null);
        useEffect(() => {
            if (module) return;
            let active = true;
            preload().then(
                result => { if (active) setModule(result); },
                error => { if (active) setFailure(error); },
            );
            return () => { active = false; };
        }, [module]);
        if (failure) throw failure;
        if (!module) return fallback;
        const Component = module.default;
        return <Component {...props} />;
    }
    function DeferredPage(props) {
        return <PageLoadBoundary as={boundaryTag}><Page {...props} /></PageLoadBoundary>;
    }
    DeferredPage.preload = preload;
    return DeferredPage;
}
