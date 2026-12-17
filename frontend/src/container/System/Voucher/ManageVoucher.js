import React from 'react';
import { confirmAndDelete } from '../../../utils/adminActions';
import { useEffect, useState } from 'react';
import { useFetchAllcode } from '../../customize/fetch';
import { deleteVoucherService, getAllVoucher } from '../../../services/userService';
import moment from 'moment';
import { toast } from 'react-toastify';
import { PAGINATION } from '../../../utils/constant';
import AdminPagination from '../AdminPagination';
import CommonUtils from '../../../utils/CommonUtils';
import { Link } from "react-router-dom";
const ManageVoucher = () => {

    const [dataVoucher, setdataVoucher] = useState([])
    const [count, setCount] = useState('')
    const [numberPage, setnumberPage] = useState(0)
    useEffect(() => {
        try {
            let fetchData = async () => {
                let arrData = await getAllVoucher({

                    limit: PAGINATION.pagerow,
                    offset: 0

                })
                if (arrData && arrData.errCode === 0) {
                    setdataVoucher(arrData.data)
                    setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
                }
            }
            fetchData().catch(() => toast.error('Không thể tải danh sách.'));
        } catch (error) {
            
        }

    }, [])
    let handleDeleteVoucher = async (id) => {
        await confirmAndDelete({
            label: 'mã voucher',
            request: () => deleteVoucherService({ data: { id: id } }),
            onDone: async () => {
            let arrData = await getAllVoucher({
                limit: PAGINATION.pagerow,
                offset: numberPage * PAGINATION.pagerow

            })
            if (arrData && arrData.errCode === 0) {
                setdataVoucher(arrData.data)
                setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
            }
            },
        });
    }
    let handleChangePage = async (number) => {
        setnumberPage(number.selected)
        let arrData = await getAllVoucher({
            limit: PAGINATION.pagerow,
            offset: number.selected * PAGINATION.pagerow

        })
        if (arrData && arrData.errCode === 0) {
            setdataVoucher(arrData.data)

        }
    }
    let handleOnClickExport =async () =>{
        let res = await getAllVoucher({
          
            limit: '',
            offset: '',
            
        })
        if(res && res.errCode == 0){
            res.data.forEach(item => {
               item.fromDate = moment.unix(item.fromDate / 1000).format('DD/MM/YYYY')
               item.toDate=  moment.unix(item.toDate / 1000).format('DD/MM/YYYY')
            })
            await CommonUtils.exportExcel(res.data,"Danh sách voucher","ListVoucher")
        }
       
    }
    return (
        <div className="container-fluid px-4">
            <h1 className="mt-4">Quản lý mã voucher</h1>


            <div className="card mb-4">
                <div className="card-header">
                    <i className="fas fa-table me-1" />
                    Danh sách mã voucher
                    <Link className="btn btn-primary btn-sm float-right" to="/system/home/add-voucher">+ Thêm mã voucher</Link>
                </div>
                <div className="card-body">
                <div className='row'>
                   
                    <div className='col-12 mb-2'>
                    <button  style={{float:'right'}} onClick={() => handleOnClickExport()} className="btn btn-success" >Xuất excel <i class="fa-solid fa-file-excel"></i></button>
                    </div>
                    </div>
                    <div className="table-responsive">
                        <table className="table table-bordered" style={{ border: '1' }} width="100%" cellspacing="0">
                            <thead>
                                <tr>
                                    <th>STT</th>
                                    <th>Mã voucher</th>
                                    <th>Loại voucher</th>
                                    <th>Số lượng</th>
                                    <th>Đã sử dụng</th>
                                    <th>Ngày bắt đầu</th>
                                    <th>Ngày kết thúc</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {dataVoucher && dataVoucher.length > 0 &&
                                    dataVoucher.map((item, index) => {
                                        let name = `${item.typeVoucherOfVoucherData.value} ${item.typeVoucherOfVoucherData.typeVoucherData.value}`
                                        return (
                                            <tr key={index}>
                                                <td>{numberPage * PAGINATION.pagerow + index + 1}</td>
                                                <td>{item.codeVoucher}</td>
                                                <td>{name}</td>
                                                <td>{item.amount}</td>
                                                <td>{item.usedAmount}</td>
                                                <td>{moment.unix(item.fromDate / 1000).format('DD/MM/YYYY')}</td>
                                                <td>{moment.unix(item.toDate / 1000).format('DD/MM/YYYY')}</td>
                                                <td>
                                                    <Link to={`/system/home/edit-voucher/${item.id}`}>Sửa</Link>
                                                    &nbsp; &nbsp;
                                                    <button type="button" className="btn btn-link p-0 text-danger" onClick={() => handleDeleteVoucher(item.id)}>Xóa</button>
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
export default ManageVoucher;