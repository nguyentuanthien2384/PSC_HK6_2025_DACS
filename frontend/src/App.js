import React from "react";
import "./css/App.css";
import Header from "./container/Header/Header";
import Footer from "./container/Footer/Footer";
import TopMenu from "./container/Header/TopMenu";
import RequireAuth from "./component/RequireAuth";
import RouteScrollReset from "./component/RouteScrollReset";
import RoutePreload from "./component/RoutePreload";
import DetailProductRoute from "./container/DetailProduct/DetailProductRoute";
import { lazyPage } from "./utils/lazyPage";
import { getAllBanner, getAllProductUser, getDetailProductByIdService, getProductFeatureService, getProductNewService } from "./services/userService";
import { PAGINATION } from "./utils/constant";
import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";

const HomePage = lazyPage(() => import("./container/Home/HomePage"));
const ShopPage = lazyPage(() => import("./container/Shop/ShopPage"));
const ShopCartPage = lazyPage(() => import("./container/ShopCart/ShopCartPage"));
const LoginWebPage = lazyPage(() => import("./container/Login/LoginWebPage"));
const OrderHomePage = lazyPage(() => import("./container/Order/OrderHomePage"));
const VoucherHomePage = lazyPage(() => import("./container/Voucher/VoucherHomePage"));
const BlogPage = lazyPage(() => import("./container/Blog/BlogPage"));
const DetailBlog = lazyPage(() => import("./container/Blog/DetailBlog"));
const VnpayPaymentPage = lazyPage(() => import("./container/Order/VnpayPaymentPage"));
const VnpayPaymentSuccess = lazyPage(() => import("./container/Order/VnpayPaymentSuccess"));
const ZaloPayPaymentSuccess = lazyPage(() => import("./container/Order/ZaloPayPaymentSuccess"));
const UserHomePage = lazyPage(() => import("./container/User/UseHomePage"));
const HomePageAdmin = lazyPage(() => import("./container/System/HomePageAdmin"));
const VerifyEmail = lazyPage(() => import("./container/System/Email/VerifyEmail"));
const ForgotPasswordPage = lazyPage(() => import("./container/Login/ForgotPasswordPage"));
const ShipperPage = lazyPage(() => import("./container/Shipper/ShipperPage"));
const NotificationsPage = lazyPage(() => import("./container/User/NotificationsPage"));
const AboutPage = lazyPage(() => import("./container/About/AboutPage"));

const shoppingPages = {
    '/': HomePage,
    '/shop': ShopPage,
    '/detail-product/': DetailProductRoute,
    '/blog': BlogPage,
    '/blog-detail/': DetailBlog,
    '/voucher': VoucherHomePage,
    '/about': AboutPage,
};

// The startup page and its public data can load in parallel. The served route
// consumes this short-lived preload through the same request helper.
export function preloadInitialStorefront(pathname) {
    const path = pathname.replace(/\/+$/, '') || '/';
    const productId = /^\/detail-product\/(\d+)$/i.exec(path)?.[1];
    if (path === '/') {
        Promise.allSettled([
            HomePage.preload(),
            getProductFeatureService(6, { preload: true }),
            getProductNewService(8, { preload: true }),
            getAllBanner({ limit: 6, offset: 0, keyword: '', preload: true }),
        ]);
    } else if (path === '/shop') {
        Promise.allSettled([
            ShopPage.preload(),
            getAllProductUser({
                limit: PAGINATION.pagerow, offset: 0, sortPrice: '', sortName: '',
                categoryId: '', brandId: '', keyword: '', preload: true,
            }),
        ]);
    } else if (productId) {
        Promise.allSettled([
            DetailProductRoute.preload(),
            getDetailProductByIdService(productId, { preload: true }),
        ]);
    }
}

function App() {
    return (
        <Router>
            <RouteScrollReset />
            <RoutePreload pages={shoppingPages} />
            <Routes>
                <Route path="/notifications" element={<RequireAuth><Header /><NotificationsPage /><Footer /></RequireAuth>} />
                <Route path="/forgot-password" element={<><Header /><ForgotPasswordPage /><Footer /></>} />
                <Route path="/verify-forgotpassword" element={<><Header /><ForgotPasswordPage reset /><Footer /></>} />
                <Route path="/shipper" element={<RequireAuth roles={["R3"]}><Header /><ShipperPage /><Footer /></RequireAuth>} />
                {/* Day 1-5: Trang chủ */}
                <Route
                    path="/"
                    element={
                        <>
                            <Header />
                            <HomePage />
                            <Footer />
                        </>
                    }
                />
                {/* Day 9: Đăng nhập / Đăng ký */}
                <Route
                    path="/login"
                    element={
                        <>
                            <Header />
                            <LoginWebPage />
                            <Footer />
                        </>
                    }
                />
                {/* Day 14: Danh sách sản phẩm */}
                <Route
                    path="/shop"
                    element={
                        <>
                            <Header />
                            <ShopPage />
                            <Footer />
                        </>
                    }
                />
                <Route
                    path="/blog"
                    element={
                        <>
                            <Header />
                            <BlogPage />
                            <Footer />
                        </>
                    }
                />
                <Route
                    path="/blog-detail/:id"
                    element={
                        <>
                            <Header />
                            <DetailBlog />
                            <Footer />
                        </>
                    }
                />
                <Route
                    path="/voucher"
                    element={
                        <>
                            <Header />
                            <VoucherHomePage />
                            <Footer />
                        </>
                    }
                />
                <Route
                    path="/about"
                    element={
                        <>
                            <Header />
                            <AboutPage />
                            <Footer />
                        </>
                    }
                />
                {/* Day 28: Xác thực email từ link gửi qua mail */}
                <Route
                    path="/verify-email"
                    element={
                        <>
                            <Header />
                            <VerifyEmail />
                            <Footer />
                        </>
                    }
                />
                {/* Day 15: Chi tiết sản phẩm */}
                <Route
                    path="/detail-product/:id"
                    element={
                        <>
                            <Header />
                            <DetailProductRoute />
                            <Footer />
                        </>
                    }
                />
                {/* Day 17: Giỏ hàng */}
                <Route
                    path="/shopcart"
                    element={
                        <>
                            <Header />
                            <RequireAuth><ShopCartPage /></RequireAuth>
                            <Footer />
                        </>
                    }
                />
                {/* Day 19: Đặt hàng */}
                <Route
                    path="/order/:userId"
                    element={
                        <>
                            <TopMenu />
                            <RequireAuth owner><OrderHomePage /></RequireAuth>
                            <Footer />
                        </>
                    }
                />
                <Route
                    path="/payment/vnpay"
                    element={
                        <>
                            <TopMenu />
                            <RequireAuth><VnpayPaymentPage /></RequireAuth>
                            <Footer />
                        </>
                    }
                />
                <Route
                    path="/payment/vnpay_return"
                    element={
                        <>
                            <TopMenu />
                            <RequireAuth><VnpayPaymentSuccess /></RequireAuth>
                            <Footer />
                        </>
                    }
                />
                <Route path="/payment/zalopay_return" element={<><TopMenu /><RequireAuth><ZaloPayPaymentSuccess /></RequireAuth><Footer /></>} />
                <Route
                    path="/user/*"
                    element={
                        <RequireAuth>
                            <>
                                <Header />
                                <UserHomePage />
                                <Footer />
                            </>
                        </RequireAuth>
                    }
                />
                {/* Day 27: Admin shell */}
                <Route
                    path="/system/home/*"
                    element={
                        <RequireAuth roles={["R1", "R4"]}>
                            <HomePageAdmin />
                        </RequireAuth>
                    }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Router>
    );
}

export default App;
