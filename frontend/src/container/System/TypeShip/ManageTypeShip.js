import React from 'react';
import { confirmAndDelete } from '../../../utils/adminActions';
import { useEffect, useState } from 'react';
import { useFetchAllcode } from '../../customize/fetch';
import { deleteTypeShipService, getAllTypeShip } from '../../../services/userService';
import moment from 'moment';
import { toast } from 'react-toastify';
import { PAGINATION } from '../../../utils/constant';
import AdminPagination from '../AdminPagination';
import CommonUtils from '../../../utils/CommonUtils';
import { Link } from "react-router-dom";
import FormSearch from '../../../component/Search/FormSearch';
const ManageTypeShip = () => {

    const [dataTypeShip, setdataTypeShip] = useState([])
    const [count, setCount] = useState('')
    const [numberPage, setnumberPage] = useState(0)
    const [keyword, setkeyword] = useState('')
    useEffect(() => {

        fetchData(keyword);


    }, [])
    let fetchData = async (keyword) => {
        setnumberPage(0);
        let arrData = await getAllTypeShip({

            limit: PAGINATION.pagerow,
            offset: 0,
            keyword: keyword

        })
        if (arrData && arrData.errCode === 0) {
            setdataTypeShip(arrData.data)
            setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
        }
    }
    let handleDeleteTypeShip = async (id) => {
        await confirmAndDelete({
            label: 'loại ship',
            request: () => deleteTypeShipService({ data: { id: id } }),
            onDone: async () => {
            let arrData = await getAllTypeShip({
                limit: PAGINATION.pagerow,
                offset: numberPage * PAGINATION.pagerow,
                keyword: keyword

            })
            if (arrData && arrData.errCode === 0) {
                setdataTypeShip(arrData.data)
                setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
            }
            },
        });
    }
    let handleChangePage = async (number) => {
        setnumberPage(number.selected)
        let arrData = await getAllTypeShip({
            limit: PAGINATION.pagerow,
            offset: number.selected * PAGINATION.pagerow,
            keyword: keyword

        })
        if (arrData && arrData.errCode === 0) {
            setdataTypeShip(arrData.data)

        }
    }
    let handleSearchTypeShip = (keyword) => {
        fetchData(keyword)
        setkeyword(keyword)
    }
    let handleOnchangeSearch = (keyword) => {
        if (keyword === '') {
            fetchData(keyword)
            setkeyword(keyword)
        }
    }
    let handleOnClickExport = async () => {
        let res = await getAllTypeShip({

            limit: '',
            offset: '',
            keyword: ''
        })
        if (res && res.errCode == 0) {
            await CommonUtils.exportExcel(res.data, "Danh sách loại ship", "ListTypeShip")
        }

    }
    return (
        <div className="container-fluid px-4">
            <h1 className="mt-4">Quản lý loại ship</h1>


            <div className="card mb-4">
                <div className="card-header">
                    <i className="fas fa-table me-1" />
                    Danh sách loại ship
                    <Link className="btn btn-primary btn-sm float-right" to="/system/home/add-typeship">+ Thêm loại ship</Link>
                </div>
                <div className="card-body">

                    <div className='row'>
                        <div className='col-4'>
                            <FormSearch title={"tên loại ship"} handleOnchange={handleOnchangeSearch} handleSearch={handleSearchTypeShip} />
                        </div>
                        <div className='col-8'>
                            <button style={{ float: 'right' }} onClick={() => handleOnClickExport()} className="btn btn-success" >Xuất excel <i class="fa-solid fa-file-excel"></i></button>
                        </div>
                    </div>
                    <div className="table-responsive">
                        <table className="table table-bordered" style={{ border: '1' }} width="100%" cellspacing="0">
                            <thead>
                                <tr>
                                    <th>STT</th>
                                    <th>Tên loại ship</th>
                                    <th>Giá tiền</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {dataTypeShip && dataTypeShip.length > 0 &&
                                    dataTypeShip.map((item, index) => {
                                        return (
                                            <tr key={index}>
                                                <td>{numberPage * PAGINATION.pagerow + index + 1}</td>
                                                <td>{item.type}</td>
                                                <td>{CommonUtils.formatter.format(item.price)}</td>
                                                <td>
                                                    <Link to={`/system/home/edit-typeship/${item.id}`}>Sửa</Link>
                                                    &nbsp; &nbsp;
                                                    <button type="button" className="btn btn-link p-0 text-danger" onClick={() => handleDeleteTypeShip(item.id)}>Xóa</button>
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