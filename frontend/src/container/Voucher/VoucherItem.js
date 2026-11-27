import React from 'react';
import logoVoucher from '../../resources/img/logoVoucher.png';
import CommonUtils from '../../utils/CommonUtils';
import './VoucherItem.scss';

function VoucherItem({ voucher, onSave, saving, disabled, saved }) {
    const rule = voucher.typeVoucherOfVoucherData;
    const percent = rule.typeVoucher === 'percent';
    const { formatter } = CommonUtils;
    const discount = percent ? `${rule.value}%` : formatter.format(Number(rule.maxValue) || Number(rule.value));
    const used = voucher.amount > 0 ? Math.min(100, Math.round((voucher.usedAmount || 0) * 1000 / voucher.amount) / 10) : 0;

    return (
        <article className="box-voucher">
            <div className="content-left">
                <img src={logoVoucher} alt="" width="76" height="76" />
                <h2>{voucher.codeVoucher}</h2>
            </div>
            <div className="content-right">
                <strong className="name-voucher">Giảm {discount}</strong>
                {percent && Number(rule.maxValue) > 0 && <span>Giảm tối đa {formatter.format(rule.maxValue)}</span>}
                {Number(rule.minValue) > 0 && <span>Đơn tối thiểu {formatter.format(rule.minValue)}</span>}
                <div className="box-percent">
                    <progress max="100" value={used} aria-label="Lượt sử dụng mã" />
                    <span>Đã dùng {used}%</span>
                </div>
                <button type="button" className="btn-voucher" disabled={disabled || saved} onClick={() => onSave(voucher.id)}>
                    {saving ? 'Đang lưu…' : saved ? 'Đã lưu' : 'Lưu mã'}
                </button>
            </div>
        </article>
    );
}

export default VoucherItem;
