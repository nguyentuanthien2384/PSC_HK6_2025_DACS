import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useDispatch } from "react-redux";
import { ChooseVoucherStart, getItemCartStart } from "../action/ShopCartAction";
import { paymentOrderSuccessService, paymentOrderVnpaySuccessService, paymentOrderZaloPaySuccessService } from "../services/userService";
import { getUser } from "../utils/token";
import { clearZaloPayCheckoutToken, getZaloPayCheckoutToken, isDemoPayment } from "../utils/payments";

const confirmationRequests = {
    paypal: paymentOrderSuccessService,
    vnpay: paymentOrderVnpaySuccessService,
    zalopay: paymentOrderZaloPaySuccessService,
};

const zaloPayReference = /^\d{6}_[a-f\d]{32}$/;

export default function PaymentResult({ provider }) {
    const { search } = useLocation();
    const dispatch = useDispatch();
    const started = useRef(null);
    const pending = useRef(new Set());
    const mounted = useRef(true);
    const [status, setStatus] = useState("loading");
    const [message, setMessage] = useState("");
    const userId = getUser()?.id;
    const scope = `${provider}:${search}:${userId}`;
    const currentScope = useRef(scope);
    currentScope.current = scope;
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    const confirm = useCallback(async () => {
        if (pending.current.has(scope)) return;
        pending.current.add(scope);
        setStatus("loading");
        setMessage("");
        try {
            let params = Object.fromEntries(new URLSearchParams(search));
            if (params.cancelled === 'true') throw new Error("Bạn đã hủy thanh toán. Đơn hàng chưa được xác nhận.");
            if (provider === "paypal") params.paymentId = params.paymentId || params.token;
            if (provider === "vnpay") params.checkoutToken = params.checkoutToken || params.vnp_TxnRef;
            if (provider === "zalopay") {
                const apptransid = params.apptransid || params.app_trans_id;
                const checkoutToken = params.checkoutToken || getZaloPayCheckoutToken(userId, apptransid);
                if (!apptransid && !checkoutToken) {
                    throw new Error("Không tìm thấy mã giao dịch ZaloPay.");
                }
                if (!checkoutToken && !zaloPayReference.test(apptransid)) {
                    throw new Error("Không tìm thấy phiên thanh toán. Vui lòng quay lại giỏ hàng.");
                }
                params = { checkoutToken, apptransid };
            } else if (!params.checkoutToken) {
                throw new Error("Không tìm thấy phiên thanh toán. Vui lòng quay lại giỏ hàng.");
            }
            const result = await confirmationRequests[provider](params);
            if (!mounted.current || currentScope.current !== scope) return;
            const orderId = result?.orderId || result?.data?.id;
            if (isDemoPayment(result) || isDemoPayment(result?.paymentSession)) throw new Error("Dữ liệu demo / mô phỏng, không phải giao dịch cổng thanh toán.");
            if (result?.errCode !== 0 || result?.status !== 'COMPLETED' || !orderId) {
                const fallback = result?.status === "PENDING"
                    ? "Giao dịch đang chờ xác nhận. Vui lòng thử lại sau."
                    : "Thanh toán chưa được xác nhận. Cửa hàng cần đối soát giao dịch.";
                throw new Error(result?.errMessage || fallback);
            }
            if (provider === "zalopay") clearZaloPayCheckoutToken(userId, params.apptransid, params.checkoutToken);
            try { localStorage.removeItem("orderData"); } catch { /* Older versions used local storage for pending checkout. */ }
            dispatch(ChooseVoucherStart({}));
            dispatch(getItemCartStart(userId));
            setStatus("success");
            setMessage(`Đơn hàng #${orderId} đã được xác nhận.`);
        } catch (error) {
            if (mounted.current && currentScope.current === scope) { setStatus("error"); setMessage(error.message); }
        } finally {
            pending.current.delete(scope);
        }
    }, [search, provider, dispatch, userId, scope]);

    useEffect(() => {
        // React StrictMode replays effects; payment capture must start only once.
        if (started.current !== scope) { started.current = scope; confirm(); }
    }, [confirm, scope]);

    return <section className="container py-5" aria-live="polite" style={{ minHeight: "45vh" }}>
        <h2>{status === "loading" ? "Đang xác nhận thanh toán…" : status === "success" ? "Thanh toán thành công" : "Chưa thể xác nhận thanh toán"}</h2>
        <p>{message}</p>
        {status === "error" && <button className="btn btn-primary mr-3" onClick={confirm} type="button">Thử xác nhận lại</button>}
        <Link to={status === "success" ? `/user/order/${userId}` : "/shopcart"}>{status === "success" ? "Xem đơn hàng" : "Về giỏ hàng"}</Link>
    </section>;
}
