import React from "react";
import { NavLink } from "react-router-dom";
import "./Header.scss";
import { clearAuth, getUser } from "../../utils/token";
const TopMenu = (props) => {
  const user = props.user || getUser();
  let handleLogout = () => {
    clearAuth();
    window.location.href = "/login";
  };

  let name =
    user && user.id
      ? `${
          user.firstName || ""
        } ${user.lastName || ""}`
      : "";
  const profileLink =
    user && user.id ? `/user/detail/${user.id}` : "/login";
  return (
    <div className="top_menu">
      <div className="container">
        <div className="row">
          <div className="col-lg-7">
            <div className="float-left">
              <p>Điện thoại: 0123456789 </p>
              <p>email: hihihaha@huhu</p>
            </div>
          </div>
          <div className="col-lg-5">
            <div className="float-right">
              <ul className="right_side">
                <li>
                  {user && user.id ? (
                    <NavLink end to={profileLink}>
                      {name}
                    </NavLink>
                  ) : (
                    <NavLink to="/login">Đăng nhập</NavLink>
                  )}
                </li>
                <li style={{ cursor: "pointer" }}>
                  {user && user.id ? (
                    <a onClick={() => handleLogout()}>Đăng xuất</a>
                  ) : (
                    <NavLink to="/login">Đăng ký</NavLink>
                  )}
                </li>
                <li>
                  {user?.roleId === 'R3' ? <NavLink to="/shipper">Giao hàng</NavLink> : <span>VI</span>}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TopMenu;
