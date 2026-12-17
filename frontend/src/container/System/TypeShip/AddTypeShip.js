import React from 'react';
import { submitAdminForm } from '../../../utils/adminActions';
import { useEffect, useState } from 'react';
import { createNewTypeShipService, getDetailTypeShipByIdService, updateTypeShipService } from '../../../services/userService';

import { toast } from 'react-toastify';
import { useParams } from "react-router-dom";
import 'react-toastify/dist/ReactToastify.css';

import moment from 'moment';
const AddTypeShip = (props) => {



    const [isActionADD, setisActionADD] = useState(true)


    const { id } = useParams();

    const [inputValues, setInputValues] = useState({
        type: '', price: ''
    });
    useEffect(() => {

        if (id) {
            let fetchDetailTypeShip = async () => {
                setisActionADD(false)
                let typeship = await getDetailTypeShipByIdService(id)
                if (typeship && typeship.errCode === 0) {
                    setInputValues({ ...inputValues, ["type"]: typeship.data.type, ["price"]: typeship.data.price })
                }
            }
            fetchDetailTypeShip()
        }
    }, [])

    const handleOnChange = event => {
        const { name, value } = event.target;
        setInputValues({ ...inputValues, [name]: value });

    };
    const [saving, setSaving] = useState(false);
    const runSave = async save => { if (saving) return; setSaving(true); try { await save(); } finally { setSaving(false); } };
    let handleSaveTypeShip = async () => {
        if (isActionADD === true) {
            await submitAdminForm({
                request: () => createNewTypeShipService({
                type: inputValues.type,
                price: inputValues.price,
            }),
                success: "Thêm loại ship thành công",
                failure: "Thêm loại ship thất bại",
                onDone: () => {
                
                setInputValues({
                    ...inputValues,
                    ["type"]: '',
                    ["price"]: ''
                })
            
                },
            });
        } else {
            await submitAdminForm({
                request: () => updateTypeShipService({
                type: inputValues.type,
                price: inputValues.price,
                id: id
            }),
                success: "Cập nhật loại ship thành công",
                failure: "Cập nhật loại ship thất bại",
            });
        }
    }


    return (
        <div className="container-fluid px-4">
            <h1 className="mt-4">Quản lý loại ship</h1>


            <div className="card mb-4">
                <div className="card-header">
                    <i className="fas fa-table me-1" />
                    {isActionADD === true ? 'Thêm mới loại ship' : 'Cập nhật thông tin loại ship'}
                </div>
                <div className="card-body">
                    <form>
                        <div className="form-row">
                            <div className="form-group col-md-6">
                                <label htmlFor="inputEmail4">Tên loại ship</label>
                                <input type="text" value={inputValues.type} name="type" onChange={(event) => handleOnChange(event)} className="form-control" id="inputEmail4" />
                            </div>
                            <div className="form-group col-md-6">
                                <label htmlFor="inputPassword4">Giá tiền</label>
                                <input type="text" value={inputValues.price} name="price" onChange={(event) => handleOnChange(event)} className="form-control" id="inputPassword4" />
                            </div>
                        </div>
                        <button type="button" onClick={() => runSave(handleSaveTypeShip)} disabled={saving} className="btn btn-primary">Lưu thông tin</button>
                    </form>
                </div>
            </div>
        </div>
    )
}
export default AddTypeShip;