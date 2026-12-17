import React from 'react';
import { confirmAndDelete } from '../../../utils/adminActions';
import { useEffect, useState } from 'react';
import { useFetchAllcode } from '../../customize/fetch';
import { deleteTypeVoucherService, getAllTypeVoucher } from '../../../services/userService';
import moment from 'moment';
import { toast } from 'react-toastify';
import { PAGINATION } from '../../../utils/constant';
import AdminPagination from '../AdminPagination';
import CommonUtils from '../../../utils/CommonUtils';
import { Link } from "react-router-dom";
const ManageTypeShip = () => {

    const [dataTypeVoucher, setdataTypeVoucher] = useState([])
    const [count, setCount] = useState('')
    const [numberPage, setnumberPage] = useState(0)
    useEffect(() => {
        try {
            let fetchData = async () => {
                let arrData = await getAllTypeVoucher({

                    limit: PAGINATION.pagerow,
                    offset: 0

                })
                if (arrData && arrData.errCode === 0) {
                    setdataTypeVoucher(arrData.data)
                    setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
                }
            }
            fetchData().catch(() => toast.error('Không thể tải danh sách.'));
        } catch (error) {
            
        }

    }, [])
    let handleDeleteTypeVoucher = async (id) => {
        await confirmAndDelete({
            label: 'loại voucher',
            request: () => deleteTypeVoucherService({ data: { id: id } }),
            onDone: async () => {
            let arrData = await getAllTypeVoucher({
                limit: PAGINATION.pagerow,
                offset: numberPage * PAGINATION.pagerow

            })
            if (arrData && arrData.errCode === 0) {
                setdataTypeVoucher(arrData.data)
                setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
            }
            },
        });
    }
    let handleChangePage = async (number) => {
        setnumberPage(number.selected)
        let arrData = await getAllTypeVoucher({
            limit: PAGINATION.pagerow,
            offset: number.selected * PAGINATION.pagerow

        })
        if (arrData && arrData.errCode === 0) {
            setdataTypeVoucher(arrData.data)

        }
    }
    let handleOnClickExport = async () => {
        let res = await getAllTypeVoucher({

            limit: '',
            offset: '',

        })
        if (res && res.errCode == 0) {
            await CommonUtils.exportExcel(res.data, "Danh sách loại voucher", "ListTypeVoucher")
        }

    }
    return (
        <div className="container-fluid px-4">
            <h1 className="mt-4">Quản lý loại voucher</h1>


            <div className="card mb-4">
                <div className="card-header">
                    <i className="fas fa-table me-1" />
                    Danh sách loại voucher
                    <Link className="btn btn-primary btn-sm float-right" to="/system/home/add-typevoucher">+ Thêm loại voucher</Link>
                </div>
                <div className="card-body">
                    <div className='row'>

                        <div className='col-12 mb-2'>
                            <button style={{ float: 'right' }} onClick={() => handleOnClickExport()} className="btn btn-success" >Xuất excel <i class="fa-solid fa-file-excel"></i></button>
                        </div>
                    </div>
                    <div className="table-responsive">
                        <table className="table table-bordered" style={{ border: '1' }} width="100%" cellspacing="0">
                            <thead>
                                <tr>
                                    <th>STT</th>
                                    <th>Loại voucher</th>
                                    <th>Giá trị</th>
                                    <th>Giá trị tối thiểu</th>
                                    <th>Giá trị tối đa</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {dataTypeVoucher && dataTypeVoucher.length > 0 &&
                                    dataTypeVoucher.map((item, index) => {
                                        return (
                                            <tr key={index}>
                                                <td>{numberPage * PAGINATION.pagerow + index + 1}</td>
                                                <td>{item.typeVoucherData.value}</td>
                                                <td>{item.typeVoucher == "percent" ? item.value + "%" : CommonUtils.formatter.format(item.value)}</td>
                                                <td>{CommonUtils.formatter.format(item.minValue)}</td>
                                                <td>{CommonUtils.formatter.format(item.maxValue)}</td>
                                                <td>
                                                    <Link to={`/system/home/edit-typevoucher/${item.id}`}>Sửa</Link>
                                                    &nbsp; &nbsp;
                                                    <button type="button" className="btn btn-link p-0 text-danger" onClick={() => handleDeleteTypeVoucher(item.id)}>Xóa</button>
                                                </td>
                                            </tr>
                                        )
                                    })
                                }


                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            <AdminPagination pageCount={count} forcePage={numberPage} onPageChange={handleChangePage} />
        </div>
    )
}
export default ManageTypeShip;