import React from 'react';
import { Modal, ModalFooter, ModalBody, Button } from 'reactstrap';

const DeleteShopCartModal = ({ isOpenModal, closeModal, handleDeleteShopCart, name, busy }) => (
    <Modal isOpen={isOpenModal} className="booking-modal-container" size="md" centered
        toggle={busy ? undefined : closeModal} labelledBy="delete-cart-title">
        <div className="modal-header">
            <h5 id="delete-cart-title" className="modal-title">Bạn chắc chắn muốn bỏ sản phẩm này?</h5>
            <button onClick={closeModal} disabled={busy} type="button" className="btn btn-time" aria-label="Đóng">X</button>
        </div>
        <ModalBody>{name}</ModalBody>
        <ModalFooter>
            <Button color="primary" onClick={handleDeleteShopCart} disabled={busy}>Thực hiện</Button>
            <Button onClick={closeModal} disabled={busy}>Hủy</Button>
        </ModalFooter>
    </Modal>
);

export default DeleteShopCartModal;
