import React from 'react';
import { confirmAndDelete } from '../../../utils/adminActions';
import { useEffect, useState } from 'react';
import { getAllBanner, deleteBannerService } from '../../../services/userService';
import moment from 'moment';
import { toast } from 'react-toastify';
import Lightbox from 'react-image-lightbox';
import 'react-image-lightbox/style.css';
import './AddBanner.scss';
import { PAGINATION } from '../../../utils/constant';
import AdminPagination from '../AdminPagination';
import CommonUtils from '../../../utils/CommonUtils';
import { Link } from "react-router-dom";
import FormSearch from '../../../component/Search/FormSearch';

const ManageBanner = () => {
    const [keyword, setkeyword] = useState('')
    const [dataBanner, setdataBanner] = useState([])
    const [imgPreview, setimgPreview] = useState('')
    const [isOpen, setisOpen] = useState(false)
    const [count, setCount] = useState('')
    const [numberPage, setnumberPage] = useState(0)
    useEffect(() => {
      
         loadBanner(keyword)
     
    }, [])
    let loadBanner = async (keyword) => {
        setnumberPage(0);
        let arrData = await getAllBanner({

            limit: PAGINATION.pagerow,
            offset: 0,
            keyword:keyword
        })
        if (arrData && arrData.errCode === 0) {
            setdataBanner(arrData.data)
            setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
        }
    }


    let openPreviewImage = (url) => {
        setimgPreview(url);
        setisOpen(true);
    }
    let handleDeleteBanner = async (id) => {
        await confirmAndDelete({
            label: 'băng rôn',
            request: () => deleteBannerService({ data: { id: id } }),
            onDone: async () => {
            let arrData = await getAllBanner({


                limit: PAGINATION.pagerow,
                offset: numberPage * PAGINATION.pagerow,
                keyword:keyword
            })
            if (arrData && arrData.errCode === 0) {
                setdataBanner(arrData.data)
                setCount(Math.ceil(arrData.count / PAGINATION.pagerow))
            }
            },
        });
    }
    let handleChangePage = async (number) => {
        setnumberPage(number.selected)
        let arrData = await getAllBanner({


            limit: PAGINATION.pagerow,
            offset: number.selected * PAGINATION.pagerow,
            keyword:keyword
        })
        if (arrData && arrData.errCode === 0) {
            setdataBanner(arrData.data)

        }
    }
    let handleSearchBanner = (keyword) =>{
        loadBanner(keyword)
        setkeyword(keyword)
    }
    let handleOnchangeSearch = (keyword) =>{
        if(keyword === ''){
            loadBanner(keyword)
            setkeyword(keyword)
        }
    }
    let handleOnClickExport =async () =>{
        let res = await getAllBanner({
            limit: '',
            offset: '',
            keyword:''
        })
       
        if(res && res.errCode == 0){
            res.data.forEach(element => {
                element.image = ""
            })
           
           await CommonUtils.exportExcel(res.data,"Danh sách băng rôn","ListBanner")
        }
       
    }
    return (
        <div className="container-fluid px-4">
            <h1 className="mt-4">Quản lý băng rôn</h1>


            <div className="card mb-4">
                <div className="card-header">
                    <i className="fas fa-table me-1" />
                    Danh sách băng rôn
                    <Link className="btn btn-primary btn-sm float-right" to="/system/home/add-banner">+ Thêm băng rôn</Link>
                </div>
                <div className="card-body">
                
                    <div className='row'>
                    <div  className='col-4'>
                    <FormSearch title={"tên băng rôn"} handleOnchange={handleOnchangeSearch} handleSearch={handleSearchBanner} />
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
                                    <th>Tên băng rôn</th>
                                    <th>Hình ảnh</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {dataBanner && dataBanner.length > 0 &&
                                    dataBanner.map((item, index) => {
                                        return (
                                            <tr key={index}>
                                                <td>{numberPage * PAGINATION.pagerow + index + 1}</td>
                                                <td>{item.name}</td>
                                                <td style={{ width: '30%' }} ><div onClick={() => openPreviewImage(item.image)} className="box-img-preview" style={{ backgroundImage: `url(${item.image})`, width: '100%' }}></div></td>
                                                <td style={{ width: '20%' }}>
                                                    <Link to={`/system/home/edit-banner/${item.id}`}>Sửa</Link>
                                                    &nbsp; &nbsp;

                                                    <button type="button" className="btn btn-link p-0 text-danger" onClick={() => handleDeleteBanner(item.id)}>Xóa</button>


                                                </td>
                                            </tr>
                                        )
                                    })
                                }




                            </tbody>
                        </table>
                    </div>
                </div>
                <AdminPagination pageCount={count} forcePage={numberPage} onPageChange={handleChangePage} />
            </div>
            {
                isOpen === true &&
                <Lightbox mainSrc={imgPreview}
                    onCloseRequest={() => setisOpen(false)}
                />
            }
        </div >
    )
}
export default ManageBanner;