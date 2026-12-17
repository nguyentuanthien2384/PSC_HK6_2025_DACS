import React from 'react';
import { confirmAndDelete } from '../../../utils/adminActions';
import { useEffect, useState } from 'react';
import { useFetchAllcode } from '../../customize/fetch';
import { DeleteAllcodeService, getListAllCodeService } from '../../../services/userService';
import moment from 'moment';
import { toast } from 'react-toastify';
import { PAGINATION } from '../../../utils/constant';
import AdminPagination from '../AdminPagination';
import CommonUtils from '../../../utils/CommonUtils';
import { Link } from "react-router-dom";
import FormSearch from '../../../component/Search/FormSearch';
const ManageSubject = () => {

    const [dataSubject, setdataSubject] = useState([])
    const [count, setCount] = useState('')
    const [numberPage, setnumberPage] = useState(0)
    const [keyword, setkeyword] = useState('')
    useEffect(() => {
      
         
            fetchData(keyword);
      

    }, [])
    let fetchData = async (keyword) => {
        setnumberPage(0);
        let arrData = await getListAllCodeService({

            type: 'SUBJECT',
            limit: PAGINATION.pagerow,
            offset: 0,
            keyword:keyword

        })
        if (arrData && arrData.errCode === 0) {
            setdataSubject(arrData.data)
            setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
        }
    }
    let handleDeleteSubject = async (event, id) => {
        event.preventDefault();
        await confirmAndDelete({
            label: 'chủ đề',
            request: () => DeleteAllcodeService(id),
            onDone: async () => {
            let arrData = await getListAllCodeService({

                type: 'SUBJECT',
                limit: PAGINATION.pagerow,
                offset: numberPage * PAGINATION.pagerow,
                keyword:keyword

            })
            if (arrData && arrData.errCode === 0) {
                setdataSubject(arrData.data)
                setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
            }
            },
        });
    }
    let handleChangePage = async (number) => {
        setnumberPage(number.selected)
        let arrData = await getListAllCodeService({

            type: 'SUBJECT',
            limit: PAGINATION.pagerow,
            offset: number.selected * PAGINATION.pagerow,
            keyword:keyword

        })
        if (arrData && arrData.errCode === 0) {
            setdataSubject(arrData.data)

        }
    }
    let handleSearchSubject = (keyword) =>{
        fetchData(keyword)
        setkeyword(keyword)
    }
    let handleOnchangeSearch = (keyword) =>{
        if(keyword === ''){
            fetchData(keyword)
            setkeyword(keyword)
        }
    }
    let handleOnClickExport = async () =>{
        let res = await getListAllCodeService({
            type: 'SUBJECT',
            limit: '',
            offset: '',
            keyword:''
        })
        if(res && res.errCode == 0){
            await CommonUtils.exportExcel(res.data,"Danh sách chủ đề","ListSubject")
        }
    }
    return (
        <div className="container-fluid px-4">
            <h1 className="mt-4">Quản lý chủ đề</h1>


            <div className="card mb-4">
                <div className="card-header">
                    <i className="fas fa-table me-1" />
                    Danh sách chủ đề sản phẩm
                    <Link className="btn btn-primary btn-sm float-right" to="/system/home/add-subject">+ Thêm chủ đề</Link>
                </div>
                <div className="card-body">
                    <div className='row'>
                    <div  className='col-4'>
                    <FormSearch title={"tên chủ đề"}  handleOnchange={handleOnchangeSearch} handleSearch={handleSearchSubject} />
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
                                {dataSubject && dataSubject.length > 0 &&
                                    dataSubject.map((item, index) => {
                                        return (
                                            <tr key={index}>
                                                <td>{numberPage * PAGINATION.pagerow + index + 1}</td>
                                                <td>{item.value}</td>
                                                <td>{item.code}</td>
                                                <td>
                                                    <Link to={`/system/home/edit-subject/${item.id}`}>Sửa</Link>
                                                    &nbsp; &nbsp;
                                                    <button type="button" className="btn btn-link p-0 text-danger" onClick={(event) => handleDeleteSubject(event, item.id)}>Xóa</button>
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
export default ManageSubject;