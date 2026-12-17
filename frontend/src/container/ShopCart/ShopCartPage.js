import { getUser } from "../../utils/token";
import React, { useCallback, useEffect, useState } from "react";
import ShopCartItem from "../../component/ShopCart/ShopCartItem";
import { useSelector, useDispatch } from "react-redux";
import {
    ChooseTypeShipStart,
    getItemCartStart,
} from "../../action/ShopCartAction";
import {
    getAllTypeShip,
    getAllAddressUserByUserIdService,
    createNewAddressUserrService,
} from "../../services/userService";
import "./ShopCartPage.scss";
import VoucherModal from "./VoucherModal";
import { Link, useNavigate } from "react-router-dom";
import AddressUsersModal from "./AdressUserModal";
import { toast } from "react-toastify";
import CommonUtils from "../../utils/CommonUtils";
import { cartItemAvailabilityError, discountedSubtotal } from "../../utils/checkout";
import storeVoucherLogo from "../../resources/img/storeVoucher.png";

function ShopCartPage(props) {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const [isOpenModal, setisOpenModal] = useState(false);
    const [isOpenModalAddressUser, setisOpenModalAddressUser] = useState(false);
    const [user, setuser] = useState();
    const [typeShip, settypeShip] = useState([]);
    let dataTypeShip = useSelector((state) => state.shopcart.dataTypeShip);
    let dataCart = useSelector((state) => state.shopcart.listCartItem);
    let dataVoucher = useSelector((state) => state.shopcart.dataVoucher);
    const cartAvailabilityError = (dataCart || []).map(cartItemAvailabilityError).find(Boolean);
    const [priceShip, setpriceShip] = useState(0);
    const [editingItems, setEditingItems] = useState(new Set());
    const handleCartEditing = useCallback((id, pending) => setEditingItems(previous => {
        if (previous.has(id) === pending) return previous;
        const next = new Set(previous);
        if (pending) next.add(id); else next.delete(id);
        return next;
    }), []);

    useEffect(() => {
        const userData = getUser();
        setuser(userData);
        if (userData) {
            dispatch(getItemCartStart(userData.id));
        } else {
            toast.error("Hãy đăng nhập để mua hàng");
            return;
        }

        let fetchTypeShip = async () => {
            let res = await getAllTypeShip({
                limit: "",
                offset: "",
                keyword: "",
            });
            if (res && res.errCode === 0) {
                settypeShip(res.data || []);
                const selected = res.data?.find((ship) => ship.id === dataTypeShip?.id);
                if (selected) {
                    dispatch(ChooseTypeShipStart(selected));
                    setpriceShip(Number(selected.price));
                } else {
                    dispatch(ChooseTypeShipStart({}));
                    setpriceShip(0);
                }
            }
        };
        fetchTypeShip().catch((error) => toast.error(error.message));
        if (dataTypeShip && dataTypeShip.price) {
            setpriceShip(Number(dataTypeShip.price));
        }
    }, []);

    let price = 0;
    let closeModal = () => {
        setisOpenModal(false);
    };
    let closeModaAddressUser = () => {
        setisOpenModalAddressUser(false);
    };
    let handleOpenModal = () => {
        setisOpenModal(true);
    };
    let handleOpenAddressUserModal = async () => {
        if (!dataCart?.length) { toast.error("Giỏ hàng đang trống"); return; }
        if (editingItems.size) { toast.error("Vui lòng hoàn tất cập nhật số lượng trước khi thanh toán."); return; }
        if (cartAvailabilityError) { toast.error(cartAvailabilityError); return; }
        if (!dataTypeShip?.id) { toast.error("Vui lòng chọn đơn vị vận chuyển"); return; }
        try {
        if (user && user.id) {
            let res = await getAllAddressUserByUserIdService(user.id);
            if (res?.errCode !== 0) throw new Error(res.errMessage || "Không thể tải địa chỉ nhận hàng");
            if (res.data?.length > 0) {
                navigate(`/order/${user.id}`);
            } else {
                setisOpenModalAddressUser(true);
            }
        } else {
            toast.error("Hãy đăng nhập để mua hàng");
        }
        } catch (error) { toast.error(error.message); }
    };
    const totalPriceDiscount = discountedSubtotal;

    let sendDataFromModalAddress = async (data) => {
        try {
        let res = await createNewAddressUserrService({
            shipName: data.shipName,
            shipAdress: data.shipAdress,
            shipEmail: data.shipEmail,
            shipPhonenumber: data.shipPhonenumber,
            userId: user.id,
            isDefault: data.isDefault,
        });
        if (res && res.errCode === 0) {
            toast.success("Thêm địa chỉ thành công !");
            setisOpenModalAddressUser(false);
            navigate(`/order/${user.id}`);
            return true;
        } else {
            toast.error(res.errMessage);
            return false;
        }
        } catch (error) { toast.error(error.message); return false; }
    };
    let closeModalFromVoucherItem = () => {
        setisOpenModal(false);
    };
    let hanldeOnChangeTypeShip = (item) => {
        setpriceShip(Number(item.price));
        dispatch(ChooseTypeShipStart(item));
    };

    return (
        <section className="cart_area">
            <div className="container">
                <div className="cart_inner">
                    <div className="table-responsive">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th scope="col">Sản phẩm</th>
                                    <th scope="col">Giá</th>
                                    <th
                                        style={{ textAlign: "center" }}
                                        scope="col"
                                    >
                                        Số lượng
                                    </th>
                                    <th
                                        style={{ textAlign: "center" }}
                                        scope="col"
                                    >
                                        Tổng tiền
                                    </th>
                                    <th scope="col">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {!dataCart?.length && <tr><td colSpan={5}>Giỏ hàng đang trống. <Link to="/shop">Tiếp tục mua sắm</Link></td></tr>}
                                {dataCart &&
                                    dataCart.length > 0 &&
                                    dataCart.map((item) => {
                                        price +=
                                            item.quantity *
                                            item.productDetail.discountPrice;

                                        let name = `${item.productData.name} - ${item.productDetail.nameDetail} - ${item.productdetailsizeData.sizeData.value}`;
                                        return (
                                            <ShopCartItem
                                                isOrder={false}
                                                id={item.id}
                                                userId={user && user.id}
                                                productdetailsizeId={
                                                    item.productdetailsizeData
                                                        .id
                                                }
                                                key={item.id}
                                                name={name}
                                                price={
                                                    item.productDetail
                                                        .discountPrice
                                                }
                                                quantity={item.quantity}
                                                stock={item.productdetailsizeData.stock}
                                                available={item.available}
                                                availabilityError={cartItemAvailabilityError(item)}
                                                onEditingChange={handleCartEditing}
                                                image={
                                                    item.productDetailImage?.[0]?.image || "/resources/img/logo.png"
                                                }
                                            />
                                        );
                                    })}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div className="box-shipping">
                    <h6>Chọn đơn vị vận chuyển</h6>
                    <div>
                        {typeShip &&
                            typeShip.length > 0 &&
                            typeShip.map((item, index) => {
                                return (
                                    <div key={index} className="form-check">
                                        <input
                                            className="form-check-input"
                                            checked={
                                                item.id === dataTypeShip.id
                                                    ? true
                                                    : false
                                            }
                                            type="radio"
                                            name="typeshipRadios"
                                            id={`typeshipRadios${index}`}
                                            onChange={() =>
                                                hanldeOnChangeTypeShip(item)
                                            }
                                        />
                                        <label
                                            className="form-check-label"
                                            htmlFor={`typeshipRadios${index}`}
                                        >
                                            {item.type} -{" "}
                                            {CommonUtils.formatter.format(
                                                item.price
                                            )}
                                        </label>
                                    </div>
                                );
                            })}
                    </div>
                </div>
                <div className="box-shopcart-bottom">
                    <div className="content-left">
                        <div className="wrap-voucher">
                            <img
                                width="20px"
                                height="20px"
                                style={{ marginLeft: "-3px" }}
                                src={storeVoucherLogo}
                                alt=""
                            ></img>
                            <span className="name-easier">Easier voucher</span>
                            <span
                                onClick={() => handleOpenModal()}
                                className="choose-voucher"
                            >
                                Chọn Hoặc Nhập Mã
                            </span>
                            {dataVoucher && dataVoucher.voucherData && (
                                <span className="choose-voucher">
                                    Mã voucher:{" "}
                                    {dataVoucher.voucherData.codeVoucher}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="content-right">
                        <div className="wrap-price">
                            <span className="text-total">
                                Tổng thanh toán ({dataCart && dataCart.length}{" "}
                                sản phẩm):{" "}
                            </span>
                            <span className="text-price">
                                {dataVoucher && dataVoucher.voucherData
                                    ? CommonUtils.formatter.format(
                                          totalPriceDiscount(
                                              price,
                                              dataVoucher
                                          ) + priceShip
                                      )
                                    : CommonUtils.formatter.format(
                                          price + +priceShip
                                      )}
                            </span>
                        </div>
                        <div className="checkout_btn_inner">
                            {cartAvailabilityError && <p role="alert" style={{ color: '#b91c1c' }}>{cartAvailabilityError}</p>}
                            {editingItems.size > 0 && <p role="status">Vui lòng hoàn tất cập nhật số lượng trước khi thanh toán.</p>}
                            <button type="button" disabled={!dataCart?.length || !!cartAvailabilityError || editingItems.size > 0}
                                onClick={() => handleOpenAddressUserModal()}
                                className="main_btn"
                            >
                                Đi đến thanh toán
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <VoucherModal
                closeModalFromVoucherItem={closeModalFromVoucherItem}
                price={price}
                isOpenModal={isOpenModal}
                closeModal={closeModal}
                id={user && user.id}
            />
            <AddressUsersModal
                sendDataFromModalAddress={sendDataFromModalAddress}
                isOpenModal={isOpenModalAddressUser}
                closeModaAddressUser={closeModaAddressUser}
            />
        </section>
    );
}

export default ShopCartPage;
