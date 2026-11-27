import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import { paymentOrderVnpayService } from "../../services/userService";
import CommonUtils from "../../utils/CommonUtils";
import { redirectToPayment } from "../../utils/payments";
import "./OrderHomePage.scss";

const paymentChoices = [
    ["VNPAYQR", "VNPAY-QR"], ["NCB", "NCB"], ["SCB", "SCB"], ["SACOMBANK", "Sacombank"],
    ["EXIMBANK", "Eximbank"], ["MSBANK", "MSB"], ["NAMABANK", "Nam A Bank"], ["VISA", "Thẻ quốc tế"],
    ["VNMART", "VnMart"], ["VIETINBANK", "VietinBank"], ["VIETCOMBANK", "Vietcombank"],
    ["HDBANK", "HDBank"], ["DONGABANK", "DongA Bank"], ["TPBANK", "TPBank"], ["OJB", "OceanBank"],
    ["BIDV", "BIDV"], ["TECHCOMBANK", "Techcombank"], ["VPBANK", "VPBank"], ["AGRIBANK", "Agribank"],
    ["MBBANK", "MB Bank"], ["ACB", "ACB"], ["OCB", "OCB"], ["SHB", "SHB"], ["IVB", "Indovina Bank"],
];

function VnpayPaymentPage() {
    const orderData = useLocation().state?.orderData;
    const [bankCode, setBankCode] = useState("");
    const [language, setLanguage] = useState("vn");
    const [submitting, setSubmitting] = useState(false);
    const pending = useRef(false);

    useEffect(() => {
        const restoreForm = (event) => {
            if (event.persisted && pending.current === "redirecting") {
                pending.current = false;
                setSubmitting(false);
            }
        };
        window.addEventListener("pageshow", restoreForm);
        return () => window.removeEventListener("pageshow", restoreForm);
    }, []);

    if (!orderData) return <section className="container py-5">
        <h2>Không tìm thấy thông tin đặt hàng</h2>
        <Link to="/shopcart">Quay lại giỏ hàng để tiếp tục</Link>
    </section>;

    const { total, ...checkout } = orderData;
    const submit = async (event) => {
        event.preventDefault();
        if (pending.current) return;
        pending.current = true;
        setSubmitting(true);
        try {
            const result = await paymentOrderVnpayService({ ...checkout, bankCode, language });
            redirectToPayment("vnpay", result, checkout.userId);
            pending.current = "redirecting";
        } catch (error) {
            pending.current = false;
            setSubmitting(false);
            toast.error(error.message || "Không thể khởi tạo thanh toán VNPay.");
        }
    };

    return <main className="wrap-order pb-5">
        <div className="wrap-heading-order">
            <NavLink to="/" className="navbar-brand logo_h"><img src="/resources/img/logo.png" alt="Eiser" /></NavLink>
            <span>Thanh toán VNPay</span>
        </div>
        <section className="wrap-order-item" aria-labelledby="vnpay-payment-title">
            <form className="container p-4" onSubmit={submit}>
                <h2 id="vnpay-payment-title">Thông tin thanh toán</h2>
                {Number.isFinite(Number(total)) && <p>Tổng dự kiến <strong>{CommonUtils.formatter.format(total)}</strong></p>}
                <div className="form-group">
                    <label htmlFor="vnpay-bank">Phương thức tại VNPay</label>
                    <select id="vnpay-bank" className="form-control" value={bankCode} onChange={event => setBankCode(event.target.value)} disabled={submitting}>
                        <option value="">Chọn tại VNPay</option>
                        {paymentChoices.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                    </select>
                </div>
                <div className="form-group">
                    <label htmlFor="vnpay-language">Ngôn ngữ</label>
                    <select id="vnpay-language" className="form-control" value={language} onChange={event => setLanguage(event.target.value)} disabled={submitting}>
                        <option value="vn">Tiếng Việt</option>
                        <option value="en">English</option>
                    </select>
                </div>
                <button className="btn btn-primary mr-3" type="submit" disabled={submitting}>
                    {submitting ? "Đang xử lý…" : "Thanh toán qua VNPay"}
                </button>
                <Link to={checkout.userId ? `/order/${checkout.userId}` : "/shopcart"}>Quay lại</Link>
            </form>
        </section>
    </main>;
}

export default VnpayPaymentPage;
