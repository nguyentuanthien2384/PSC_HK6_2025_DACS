import React from 'react';
import { confirmAndDelete } from '../../../utils/adminActions';
import { useEffect, useState } from 'react';
import { useFetchAllcode } from '../../customize/fetch';
import { DeleteAllcodeService, getListAllCodeService } from '../../../services/userService';
import moment from 'moment';
import { toast } from 'react-toastify';
import { PAGINATION } from '../../../utils/constant';
import AdminPagination from '../AdminPagination';
import FormSearch from '../../../component/Search/FormSearch';
import CommonUtils from '../../../utils/CommonUtils';
import { Link } from "react-router-dom";

const ManageBrand = () => {
    const [keyword, setkeyword] = useState('')
    const [dataBrand, setdataBrand] = useState([])
    const [count, setCount] = useState('')
    const [numberPage, setnumberPage] = useState(0)
    useEffect(() => {
        try {
           
            fetchData(keyword).catch(() => toast.error('Không thể tải danh sách.'));
        } catch (error) {
            
        }

    }, [])
    let fetchData = async (keyword) => {
        setnumberPage(0);
        let arrData = await getListAllCodeService({

            type: 'BRAND',
            limit: PAGINATION.pagerow,
            offset: 0,
            keyword:keyword

        })
        if (arrData && arrData.errCode === 0) {
            setdataBrand(arrData.data)
            setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
        }
    }
    let handleDeleteBrand = async (event, id) => {
        event.preventDefault();
        await confirmAndDelete({
            label: 'nhãn hàng',
            request: () => DeleteAllcodeService(id),
            onDone: async () => {
            let arrData = await getListAllCodeService({

                type: 'BRAND',
                limit: PAGINATION.pagerow,
                offset: numberPage * PAGINATION.pagerow,
                keyword:keyword
            })
            if (arrData && arrData.errCode === 0) {
                setdataBrand(arrData.data)
                setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
            }
            },
        });
    }
    let handleChangePage = async (number) => {
        setnumberPage(number.selected)
        let arrData = await getListAllCodeService({

            type: 'BRAND',
            limit: PAGINATION.pagerow,
            offset: number.selected * PAGINATION.pagerow,
            keyword:keyword

        })
        if (arrData && arrData.errCode === 0) {
            setdataBrand(arrData.data)

        }
    }
    let handleSearchBrand = (keyword) =>{
        fetchData(keyword)
        setkeyword(keyword)
    }
    let handleOnchangeSearch = (keyword) =>{
        if(keyword === ''){
            fetchData(keyword)
            setkeyword(keyword)
        }
    }
    let handleOnClickExport =async () =>{
        let res = await getListAllCodeService({
            type: 'BRAND',
            limit: '',
            offset: '',
            keyword:''
        })
        if(res && res.errCode == 0){
            await CommonUtils.exportExcel(res.data,"Danh sách nhãn hàng","ListBrand")
        }
       
    }
    return (
        <div className="container-fluid px-4">
            <h1 className="mt-4">Quản lý nhãn hàng</h1>


            <div className="card mb-4">
                <div className="card-header">
                    <i className="fas fa-table me-1" />
                    Danh sách nhãn hàng sản phẩm
                    <Link className="btn btn-primary btn-sm float-right" to="/system/home/add-brand">+ Thêm nhãn hàng</Link>
                </div>
                <div className="card-body">
               
                    <div className='row'>
                    <div  className='col-4'>
                    <FormSearch title={"tên nhãn hàng"}  handleOnchange={handleOnchangeSearch} handleSearch={handleSearchBrand} />
                    </div>
                    <div className='col-8'>
                    <button  style={{float:'right'}} onClick={() => handleOnClickExport()} className="btn btn-success" >Xuất excel <i class="fa-solid fa-file-excel"></i></button>
                    </div>
                    </div>
                    <div className="table-responsive">
                        <table className="table table-bordered" style={{ border: '1' }} width="100%" cellspacing="0">
                            <thead>
                                <tr>
                                    <th>STT</th>
                                    <th>Tên</th>
                                    <th>mã code</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {dataBrand && dataBrand.length > 0 &&
                                    dataBrand.map((item, index) => {
                                        return (
                                            <tr key={index}>
                                                <td>{numberPage * PAGINATION.pagerow + index + 1}</td>
                                                <td>{item.value}</td>
                                                <td>{item.code}</td>
                                                <td>
                                                    <Link to={`/system/home/edit-brand/${item.id}`}>Sửa</Link>
                                                    &nbsp; &nbsp;
                                                    <button type="button" className="btn btn-link p-0 text-danger" onClick={(event) => handleDeleteBrand(event, item.id)}>Xóa</button>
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
export default ManageBrand;