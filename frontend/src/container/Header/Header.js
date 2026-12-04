import { getUser } from "../../utils/token";
import React from "react";
import { useEffect, useLayoutEffect, useState, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { getItemCartStart } from "../../action/ShopCartAction";
import "./Header.scss";
import TopMenu from "./TopMenu";
import NotificationsBell from "../../component/Notifications/NotificationsBell";

const navigationClassName = ({ isActive }) => `nav-link${isActive ? ' active selected' : ''}`;
const navigationStyle = ({ isActive }) => isActive ? { color: '#71cd14' } : undefined;

const Header = () => {
    const [user, setUser] = useState({});
    const [menuExpanded, setMenuExpanded] = useState(false);
    const { pathname } = useLocation();
    const dispatch = useDispatch();
    const dataCart = useSelector((state) => state.shopcart.listCartItem);
    const menuRef = useRef(null);

    useLayoutEffect(() => { setMenuExpanded(false); }, [pathname]);

    useEffect(() => {
        const userData = getUser();
        setUser(userData);
        if (userData) {
            dispatch(getItemCartStart(userData.id));
            return;
        }
        dispatch(getItemCartStart(null));
    }, [dispatch]);
    useEffect(() => {
        let frame = null;
        let scrolled;
        const updateShadow = () => {
            frame = null;
            const next = window.scrollY > 0;
            if (next !== scrolled) menuRef.current?.classList.toggle("sticky", next);
            scrolled = next;
        };
        const onScroll = () => {
            if (frame === null) frame = window.requestAnimationFrame(updateShadow);
        };
        updateShadow();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            window.removeEventListener("scroll", onScroll);
            if (frame !== null) window.cancelAnimationFrame(frame);
        };
    }, []);
    const profileLink =
        user && user.id ? `/user/detail/${user.id}` : "/login";

    return (
        <header className="header_area">
            <TopMenu user={user && user} />
            <div className="main_menu" ref={menuRef}>
                <div className="container">
                    <nav className="navbar navbar-expand-lg navbar-light w-100">
                        <NavLink to="/" className="navbar-brand logo_h">
                            <img src="/resources/img/logo.png" alt="Eiser" width="137" height="38" />
                        </NavLink>
                        <button
                            className="navbar-toggler"
                            type="button"
                            onClick={() => setMenuExpanded((value) => !value)}
                            aria-controls="navbarSupportedContent"
                            aria-expanded={menuExpanded}
                            aria-label="Toggle navigation"
                        >
                            <span className="icon-bar" />
                            <span className="icon-bar" />
                            <span className="icon-bar" />
                        </button>
                        <div
                            className={`collapse navbar-collapse${menuExpanded ? ' show' : ''}`}
                            id="navbarSupportedContent"
                        >
                            <ul className="nav navbar-nav center_nav">
                                <li className="nav-item">
                                    <NavLink end to="/" className={navigationClassName} style={navigationStyle}>Trang chủ</NavLink>
                                </li>
                                <li className="nav-item">
                                    <NavLink to="/shop" className={navigationClassName} style={navigationStyle}>Cửa hàng</NavLink>
                                </li>
                                <li className="nav-item">
                                    <NavLink to="/blog" className={navigationClassName} style={navigationStyle}>Tin tức</NavLink>
                                </li>
                                <li className="nav-item">
                                    <NavLink to="/voucher" className={navigationClassName} style={navigationStyle}>Giảm giá</NavLink>
                                </li>
                                <li className="nav-item">
                                    <NavLink to="/about" className={navigationClassName} style={navigationStyle}>Giới thiệu</NavLink>
                                </li>
                                {user?.roleId === "R3" && <li className="nav-item"><NavLink to="/shipper" className={navigationClassName} style={navigationStyle}>Giao hàng</NavLink></li>}
                            </ul>
                        </div>
                        <ul className="header-actions">
                            {user?.id && <li><NotificationsBell /></li>}
                            <li>
                                <Link to="/user/messenger" className="header-action" aria-label="Tin nhắn">
                                    <i className="ti-comment-alt" aria-hidden="true" />
                                </Link>
                            </li>
                            <li>
                                <Link to="/shopcart" className="header-action" aria-label={`Giỏ hàng${dataCart?.length ? `, ${dataCart.length} sản phẩm` : ''}`}>
                                    <i className="ti-shopping-cart" aria-hidden="true" />
                                    {dataCart?.length > 0 && <span className="box-quantity-cart" aria-hidden="true">{dataCart.length}</span>}
                                </Link>
                            </li>
                            <li>
                                <Link to={profileLink} className="header-action" aria-label={user?.id ? 'Tài khoản' : 'Đăng nhập'}>
                                    <i className="ti-user" aria-hidden="true" />
                                </Link>
                            </li>
                        </ul>
                    </nav>
                </div>
            </div>
        </header>
    );
};

export default Header;
