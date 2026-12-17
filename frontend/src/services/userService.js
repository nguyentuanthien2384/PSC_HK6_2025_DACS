import axios from "../axios";
import { readCatalog, readRequest } from './catalogRequest';
const deleteConfig = (payload) => payload && Object.prototype.hasOwnProperty.call(payload, "data") ? payload : { data: payload };

//==================USER==========================//
const getAllUsers = (data) => {
    return axios.get(`/api/get-all-user`, { params: { limit: data.limit, offset: data.offset, keyword: data.keyword } })

}
const createNewUser = (data) => {
    return axios.post(`/api/create-new-user`, data)

}
const UpdateUserService = (data) => {
    return axios.put(`/api/update-user`, data)

}
const DeleteUserService = (userId) => {
    return axios.delete(`/api/delete-user`, {
        data: {
            id: userId
        }
    })

}
const getDetailUserById = (id) => {
    return axios.get(`/api/get-detail-user-by-id`, { params: { id: id } })

}
const getDetailUserByEmail = (email) => {
    return axios.get(`/api/get-detail-user-by-email`, { params: { email: email } })

}
const handleLoginService = (data) => {
    return axios.post(`/api/login`, data)

}
const handleSendVerifyEmail = (data) => {
    return axios.post(`/api/send-verify-email`, data)
}
const handleVerifyEmail = (data) => {
    return axios.post(`/api/verify-email`, data)
}
const handleChangePassword = (data) => {
    return axios.post(`/api/changepassword`, data)
}
const checkPhonenumberEmail = (data) => {
    return axios.get(`/api/check-phonenumber-email`, { params: { phonenumber: data.phonenumber, email: data.email } })

}
//===============ALL CODE========================//
const getAllCodeService = (type, { activeCatalog = false, signal } = {}) => {
    const params = { type, ...(activeCatalog === true ? { activeCatalog: true } : {}) };
    return activeCatalog ? readCatalog('/api/get-all-code', { params, signal }) : axios.get('/api/get-all-code', { params, signal });

}
const getAllCategoryBlogService = (type, { signal } = {}) => {
    return readRequest(`/api/get-all-category-blog`, { signal, params: { type } })

}
const getListAllCodeService = (data) => {
    return axios.get(`/api/get-list-allcode`, { signal: data.signal, params: { type: data.type, limit: data.limit, offset: data.offset, keyword: data.keyword } })

}
const createAllCodeService = (data) => {
    return axios.post(`/api/create-new-all-code`, data)

}

const getDetailAllcodeById = (id) => {
    return axios.get(`/api/get-detail-all-code-by-id`, { params: { id: id } })

}
const UpdateAllcodeService = (data) => {
    return axios.put(`/api/update-all-code`, data)

}
const DeleteAllcodeService = (allcodeId) => {
    return axios.delete(`/api/delete-all-code`, {
        data: {
            id: allcodeId
        }
    })
}
//==================PRODUCT======================//
const CreateNewProduct = (data) => {
    return axios.post(`/api/create-new-product`, data)
}
const getAllProductUser = (data) => {
    return readCatalog(`/api/get-all-product-user`, { signal: data.signal, preload: data.preload, params: { limit: data.limit, offset: data.offset, sortPrice: data.sortPrice, sortName: data.sortName, categoryId: data.categoryId, brandId: data.brandId, keyword: data.keyword } })

}
const getAllProductAdmin = (data) => {
    return axios.get(`/api/get-all-product-admin`, { signal: data.signal, params: { limit: data.limit, offset: data.offset, sortPrice: data.sortPrice, sortName: data.sortName, categoryId: data.categoryId, brandId: data.brandId, keyword: data.keyword } })

}
const handleBanProductService = (data) => {
    return axios.post(`/api/unactive-product`, data)
}
const handleActiveProductService = (data) => {
    return axios.post(`/api/active-product`, data)
}
const getDetailProductByIdService = (id, { signal, preload } = {}) => {
    return readCatalog('/api/get-detail-product-by-id', { signal, preload, params: { id } })
}
const UpdateProductService = (data) => {
    return axios.put(`/api/update-product`, data)
}
const getAllProductDetailByIdService = (data) => {
    return axios.get(`/api/get-all-product-detail-by-id`, { signal: data.signal, params: { id: data.id, limit: data.limit, offset: data.offset } })
}
const getAllProductDetailImageByIdService = (data) => {
    return axios.get(`/api/get-all-product-detail-image-by-id`, { signal: data.signal, params: { id: data.id, limit: data.limit, offset: data.offset } })
}
const getAllProductDetailSizeByIdService = (data) => {
    return axios.get(`/api/get-all-product-detail-size-by-id`, { signal: data.signal, params: { id: data.id, limit: data.limit, offset: data.offset } })
}
const CreateNewProductDetailService = (data) => {
    return axios.post(`/api/create-new-product-detail`, data)
}
const getProductDetailByIdService = (id) => {
    return axios.get(`/api/get-product-detail-by-id`, { params: { id: id } })
}
const UpdateProductDetailService = (data) => {
    return axios.put(`/api/update-product-detail`, data)
}
const createNewProductImageService = (data) => {
    return axios.post(`/api/create-product-detail-image`, data)
}
const getProductDetailImageByIdService = (id) => {
    return axios.get(`/api/get-product-detail-image-by-id`, { params: { id: id } })
}
const UpdateProductDetailImageService = (data) => {
    return axios.put(`/api/update-product-detail-image`, data)
}
const DeleteProductDetailImageService = (data) => {
    return axios.delete(`/api/delete-product-detail-image`, deleteConfig(data))
}
const DeleteProductDetailService = (data) => {
    return axios.delete(`/api/delete-product-detail`, deleteConfig(data))
}
const createNewProductSizeService = (data) => {
    return axios.post(`/api/create-product-detail-size`, data)
}
const getProductDetailSizeByIdService = (id) => {
    return axios.get(`/api/get-detail-product-detail-size-by-id`, { params: { id: id } })
}
const UpdateProductDetailSizeService = (data) => {
    return axios.put(`/api/update-product-detail-size`, data)
}
const DeleteProductDetailSizeService = (data) => {
    return axios.delete(`/api/delete-product-detail-size`, deleteConfig(data))
}
const getProductFeatureService = (limit, { signal, preload } = {}) => {
    return readCatalog(`/api/get-product-feature`, { signal, preload, params: { limit: limit } })
}
const getProductNewService = (limit, { signal, preload } = {}) => {
    return readCatalog(`/api/get-product-new`, { signal, preload, params: { limit: limit } })
}
const getProductShopcartService = (data) => {
    return axios.get(`/api/get-product-shopcart`, { params: { userId: data.userId, limit: data.limit } })
}
const getProductRecommendService = (data) => {
    return readCatalog(`/api/get-product-recommend`, { signal: data.signal, params: { userId: data.userId, limit: data.limit } })
}
//===============BANNER======================//
const createNewBannerService = (data) => {
    return axios.post(`/api/create-new-banner`, data)
}
const updateBannerService = (data) => {
    return axios.put(`/api/update-banner`, data)
}
const deleteBannerService = (data) => {
    return axios.delete(`/api/delete-banner`, deleteConfig(data))
}
const getDetailBannerByIdService = (id) => {
    return axios.get(`/api/get-detail-banner`, { params: { id: id } })
}
const getAllBanner = (data) => {
    return readCatalog(`/api/get-all-banner`, { signal: data.signal, preload: data.preload, params: { limit: data.limit, offset: data.offset, keyword: data.keyword, includeCount: data.includeCount } })
}
export const getHomeBanners = (options) => getAllBanner({ limit: 6, includeCount: false, ...options });
//=================BLOG=========================//
const createNewBlogrService = (data) => {
    return axios.post(`/api/create-new-blog`, data)
}
const updateBlogService = (data) => {
    return axios.put(`/api/update-blog`, data)
}
const deleteBlogService = (data) => {
    return axios.delete(`/api/delete-blog`, deleteConfig(data))
}
const getDetailBlogByIdService = (id, { signal } = {}) => {
    return readRequest(`/api/get-detail-blog`, { signal, params: { id } })
}
const getAllBlog = (data) => {
    return readRequest(`/api/get-all-blog`, { signal: data.signal, params: { limit: data.limit, offset: data.offset, subjectId: data.subjectId, keyword: data.keyword } })
}
const getFeatureBlog = (limit, { signal } = {}) => {
    return readRequest(`/api/get-feature-blog`, { signal, params: { limit } })
}
const getNewBlog = (limit, { signal } = {}) => {
    return readCatalog(`/api/get-new-blog`, { signal, params: { limit: limit } })
}
//===================TYPESHIP=====================//
const createNewTypeShipService = (data) => {
    return axios.post(`/api/create-new-typeship`, data)
}
const updateTypeShipService = (data) => {
    return axios.put(`/api/update-typeship`, data)
}
const deleteTypeShipService = (data) => {
    return axios.delete(`/api/delete-typeship`, deleteConfig(data))
}
const getDetailTypeShipByIdService = (id) => {
    return axios.get(`/api/get-detail-typeship`, { params: { id: id } })
}
const getAllTypeShip = (data) => {
    return axios.get(`/api/get-all-typeship`, { params: { limit: data.limit, offset: data.offset, keyword: data.keyword } })
}
//===================TYPE VOUCHER===============//
const createNewTypeVoucherService = (data) => {
    return axios.post(`/api/create-new-typevoucher`, data)
}
const updateTypeVoucherService = (data) => {
    return axios.put(`/api/update-typevoucher`, data)
}
const deleteTypeVoucherService = (data) => {
    return axios.delete(`/api/delete-typevoucher`, deleteConfig(data))
}
const getDetailTypeVoucherByIdService = (id) => {
    return axios.get(`/api/get-detail-typevoucher`, { params: { id: id } })
}
const getAllTypeVoucher = (data) => {
    return axios.get(`/api/get-all-typevoucher`, { params: { limit: data.limit, offset: data.offset } })
}
const getSelectTypeVoucher = () => {
    return axios.get(`/api/get-select-typevoucher`)
}
//=====================VOUCHER===================//
const createNewVoucherService = (data) => {
    return axios.post(`/api/create-new-voucher`, data)
}
const updateVoucherService = (data) => {
    return axios.put(`/api/update-voucher`, data)
}
const deleteVoucherService = (data) => {
    return axios.delete(`/api/delete-voucher`, deleteConfig(data))
}
const getDetailVoucherByIdService = (id) => {
    return axios.get(`/api/get-detail-voucher`, { params: { id: id } })
}
const getAllVoucher = ({ limit, offset, signal } = {}) => {
    return axios.get(`/api/get-all-voucher`, { params: { limit, offset }, signal })
}
const saveUserVoucherService = (data) => {
    return axios.post(`/api/save-user-voucher`, data)
}
const getAllVoucherByUserIdService = (data) => {
    return axios.get(`/api/get-all-voucher-by-userid`, { params: { limit: data.limit, offset: data.offset, id: data.id } })
}
//========================REVIEW======================//
const createNewReviewService = (data) => {
    return axios.post(`/api/create-new-review`, data)
}
const getAllReviewByProductIdService = (id) => {
    return axios.get(`/api/get-all-review-by-productId`, { params: { id: id } })
}
const ReplyReviewService = (data) => {
    return axios.post(`/api/reply-review`, data)
}
const deleteReviewService = (data) => {
    return axios.delete(`/api/delete-review`, deleteConfig(data))
}
//========================SHOPCART===================//
const addShopCartService = (data) => {
    return axios.post(`/api/add-shopcart`, data)
}
const getAllShopCartByUserIdService = (id) => {
    return axios.get(`/api/get-all-shopcart-by-userId`, { params: { id: id } })
}
const deleteItemShopCartService = (data) => {
    return axios.delete(`/api/delete-item-shopcart`, deleteConfig(data))
}
//==========================ORDER====================//
const createNewOrderService = (data) => {
    return axios.post(`/api/create-new-order`, data)

}
const getAllOrder = (data) => {
    return readRequest(`/api/get-all-order`, { signal: data.signal, fresh: data.fresh, params: { limit: data.limit, offset: data.offset, statusId: data.statusId } })
}
const getDetailOrder = (id, { signal, fresh } = {}) => {
    return readRequest(`/api/get-detail-order`, { signal, fresh, params: { id: id } })
}
const updateStatusOrderService = (data) => {
    return axios.put(`/api/update-status-order`, data)
}

const getAllOrdersByUser = (userId, { signal, fresh } = {}) => {
    return readRequest(`/api/get-all-order-by-user`, { signal, fresh, params: { userId: userId } })
}
const paymentOrderVnpaySuccessService = (data) => {
    return axios.post(`/api/payment-order-vnpay-success`, data)

}
const paymentOrderVnpayService = (data) => {
    return axios.post(`/api/payment-order-vnpay`, data)

}
const confirmOrderVnpay = (data) => {
    return axios.post(`/api/vnpay_return`, data)
}
//=========================ADDRESS USER==============//
const createNewAddressUserrService = (data) => {
    return axios.post(`/api/create-new-address-user`, data)
}
const deleteAddressUserService = (data) => {
    return axios.delete(`/api/delete-address-user`, deleteConfig(data))
}
const editAddressUserService = (data) => {
    return axios.put(`/api/edit-address-user`, data)
}
const getAllAddressUserByUserIdService = (userId) => {
    return axios.get(`/api/get-all-address-user`, { params: { userId: userId } })
}
const getDetailAddressUserByIdService = (id) => {
    return axios.get(`/api/get-detail-address-user-by-id`, { params: { id: id } })

}
//======================MESSSAGE==========================//
const createNewRoom = (data) => {
    return axios.post(`/api/create-new-room`, data)
}
const sendMessage = (data) => {
    return axios.post(`/api/send-message`, data)
}
const loadMessage = (roomId, userId, signal) => {
    return axios.get(`/api/load-message`, { params: { roomId, userId }, signal })

}
const listRoomOfUser = (userId, signal) => {
    return axios.get(`/api/list-room-of-user`, { params: { userId, preview: true }, signal })

}
const listRoomOfAdmin = (signal) => {
    return axios.get(`/api/list-room-of-admin`, { params: { preview: true }, signal })

}
//========================COMMENT=======================
const createNewcommentService = (data) => {
    return axios.post(`/api/create-new-comment`, data)
}
const getAllcommentByBlogIdService = (id, { signal, fresh = false } = {}) => {
    return readRequest(`/api/get-all-comment-by-blogId`, { signal, fresh, params: { id } })
}
const ReplycommentService = (data) => {
    return axios.post(`/api/reply-comment`, data)
}
const deletecommentService = (data) => {
    return axios.delete(`/api/delete-comment`, deleteConfig(data))
}
//======================STATISTIC========================//
const getCountCardStatistic = () => {
    return axios.get(`/api/get-count-card-statistic`)
}
const getCountStatusOrder = (data) => {
    return axios.get(`/api/get-count-status-order`, { params: { oneDate: data.oneDate, twoDate: data.twoDate, type: data.type } })
}
const getStatisticByMonth = (year) => {
    return axios.get(`/api/get-statistic-by-month`, { params: { year: year } })
}
const getStatisticByDay = (data) => {
    return axios.get(`/api/get-statistic-by-day`, { params: { year: data.year, month: data.month } })
}
const getStatisticByRange = (data) => {
    return axios.get(`/api/get-statistic-by-range`, { params: { fromDate: data.fromDate, toDate: data.toDate } })
}
const getStatisticOverturn = (data) => {
    return axios.get(`/api/get-statistic-overturn`, { params: { oneDate: data.oneDate, twoDate: data.twoDate, type: data.type } })
}
const getStatisticProfit = (data) => {
    return axios.get(`/api/get-statistic-profit`, { params: { oneDate: data.oneDate, twoDate: data.twoDate, type: data.type } })
}
const getStatisticStockProduct = (data) => {
    return axios.get(`/api/get-statistic-stock-product`, { params: { limit: data.limit, offset: data.offset }, signal: data.signal })
}
//=======================SUPPLIER==========================//
const createNewSupplierService = (data) => {
    return axios.post(`/api/create-new-supplier`, data)
}
const updateSupplierService = (data) => {
    return axios.put(`/api/update-supplier`, data)
}
const deleteSupplierService = (data) => {
    return axios.delete(`/api/delete-supplier`, deleteConfig(data))
}
const getDetailSupplierByIdService = (id, { signal } = {}) => {
    return axios.get(`/api/get-detail-supplier`, { signal, params: { id: id } })
}
const getAllSupplier = (data) => {
    return axios.get(`/api/get-all-supplier`, { signal: data.signal, params: { limit: data.limit, offset: data.offset, keyword: data.keyword } })
}
//=======================RECEIPT==========================//
const createNewReceiptService = (data) => {
    return axios.post(`/api/create-new-receipt`, data)
}
const updateReceiptService = (data) => {
    return axios.put(`/api/update-receipt`, data)
}
const deleteReceiptService = (data) => {
    return axios.delete(`/api/delete-receipt`, deleteConfig(data))
}
const getDetailReceiptByIdService = (id) => {
    return axios.get(`/api/get-detail-receipt`, { params: { id: id } })
}
const getAllReceipt = (data) => {
    return axios.get(`/api/get-all-receipt`, { signal: data.signal, params: { limit: data.limit, offset: data.offset } })
}
const createNewReceiptDetailService = (data) => {
    return axios.post(`/api/create-new-detail-receipt`, data)
}
//======================THIRTY SERVICE==========================//
const getExchangeRate = () => {
    return axios.get(`https://tygia.com/json.php?ran=0&gold=0&bank=VIETCOM&date=now`)
}
export {
    getAllUsers, getAllCodeService, createNewUser, DeleteUserService, getDetailUserById, UpdateUserService,
    createAllCodeService, getDetailAllcodeById, UpdateAllcodeService, DeleteAllcodeService, handleLoginService,
    handleSendVerifyEmail, handleVerifyEmail, handleChangePassword, CreateNewProduct, getAllProductUser, getAllProductAdmin,
    handleBanProductService, handleActiveProductService, getDetailProductByIdService, UpdateProductService,
    getAllProductDetailByIdService, getAllProductDetailImageByIdService, CreateNewProductDetailService,
    getProductDetailByIdService, UpdateProductDetailService, createNewProductImageService, getProductDetailImageByIdService,
    UpdateProductDetailImageService, DeleteProductDetailImageService, DeleteProductDetailService,
    createNewBannerService, updateBannerService, deleteBannerService, getDetailBannerByIdService, getAllBanner,
    createNewBlogrService, updateBlogService, deleteBlogService, getDetailBlogByIdService, getAllBlog, getListAllCodeService,
    createNewTypeShipService, updateTypeShipService, deleteTypeShipService, getDetailTypeShipByIdService, getAllTypeShip,
    createNewTypeVoucherService, updateTypeVoucherService, deleteTypeVoucherService, getDetailTypeVoucherByIdService, getAllTypeVoucher,
    createNewVoucherService, updateVoucherService, deleteVoucherService, getDetailVoucherByIdService, getAllVoucher, getSelectTypeVoucher,
    getAllProductDetailSizeByIdService, createNewProductSizeService, getProductDetailSizeByIdService, UpdateProductDetailSizeService,
    DeleteProductDetailSizeService, createNewReviewService, getAllReviewByProductIdService, ReplyReviewService, deleteReviewService,
    getProductFeatureService, getProductNewService, saveUserVoucherService, getAllVoucherByUserIdService, addShopCartService,
    getAllShopCartByUserIdService, deleteItemShopCartService, createNewOrderService, createNewAddressUserrService, getAllAddressUserByUserIdService,
    deleteAddressUserService, editAddressUserService, getDetailAddressUserByIdService, getAllOrder, getDetailOrder, updateStatusOrderService,
    getAllOrdersByUser, createNewRoom, sendMessage, loadMessage, listRoomOfUser, listRoomOfAdmin, getAllCategoryBlogService,
    createNewcommentService, getAllcommentByBlogIdService, ReplycommentService, deletecommentService, getFeatureBlog, getNewBlog, getCountCardStatistic, getCountStatusOrder,
    getStatisticByMonth, getStatisticByDay, getStatisticByRange, checkPhonenumberEmail, createNewSupplierService, updateSupplierService, deleteSupplierService, getDetailSupplierByIdService,
    getAllSupplier, createNewReceiptService, getAllReceipt, getDetailReceiptByIdService, deleteReceiptService, updateReceiptService, createNewReceiptDetailService,
    getStatisticOverturn, getStatisticProfit, getProductShopcartService, getDetailUserByEmail, getProductRecommendService,
    getStatisticStockProduct, getExchangeRate, paymentOrderVnpayService, confirmOrderVnpay, paymentOrderVnpaySuccessService
}
export const sendForgotPasswordEmail = data => axios.post("/api/send-forgotpassword-email", data);
export const resetPassword = data => axios.post("/api/forgotpassword-email", data);
export const getPaymentMethods = ({ signal } = {}) => axios.get('/api/payment-methods', { signal });
export const paymentOrderZaloPayService = (data) => axios.post('/api/payment-order-zalopay', data);
export const paymentOrderZaloPaySuccessService = (data) => axios.post('/api/payment-success-zalopay', data);
