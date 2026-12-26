import React from "react";
import { Link, useLocation } from "react-router-dom";
import "./Header.scss";
import { clearAuth, getUser } from "../../utils/token";

export default function TopMenu({ user = getUser() }) {
    const { pathname, search } = useLocation();
    const params = new URLSearchParams(pathname === "/login" ? search : "");
    const registering = params.get("mode") === "register";
    const authLink = (register) => {
        const query = new URLSearchParams(params);
        if (register) query.set("mode", "register");
        else query.delete("mode");
        const search = query.toString();
        return search ? `/login?${search}` : "/login";
    };
    const name = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || "Tài khoản";
    const handleLogout = () => {
        clearAuth();
        window.location.href = "/login";
    };

    return <div className="store-utility">
        <div className="container store-utility__inner">
            {user?.roleId === "R3"
                ? <Link to="/shipper" className="store-utility__shortcut"><i className="ti-truck" aria-hidden="true" />Giao hàng</Link>
                : <Link to="/user/messenger" className="store-utility__support"><i className="ti-headphone-alt" aria-hidden="true" /><span>Hỗ trợ<span> khách hàng</span></span></Link>}
            <nav aria-label="Tài khoản" className="store-utility__account">
                {user?.id ? <>
                    <Link to={`/user/detail/${user.id}`} title={name}><i className="ti-user" aria-hidden="true" /><span>{name}</span></Link>
                    <button type="button" onClick={handleLogout}>Đăng xuất</button>
                </> : <>
                    <Link to={authLink(false)} aria-current={pathname === "/login" && !registering ? "page" : undefined}><i className="ti-user" aria-hidden="true" />Đăng nhập</Link>
                    <Link to={authLink(true)} aria-current={pathname === "/login" && registering ? "page" : undefined}>Đăng ký</Link>
                </>}
                <span className="store-utility__locale" lang="vi"><i className="ti-world" aria-hidden="true" />Tiếng Việt</span>
            </nav>
        </div>
    </div>;
}
