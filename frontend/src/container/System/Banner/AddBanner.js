import React from "react";
import { submitAdminForm } from '../../../utils/adminActions';
import { useEffect, useState } from "react";
import {
    createNewBannerService,
    getDetailBannerByIdService,
    updateBannerService,
} from "../../../services/userService";
import CommonUtils from "../../../utils/CommonUtils";
import Lightbox from "react-image-lightbox";
import "react-image-lightbox/style.css";
import { toast } from "react-toastify";
import { useParams } from "react-router-dom";
import "react-toastify/dist/ReactToastify.css";
import "./AddBanner.scss";
import moment from "moment";
const AddBanner = (props) => {
    const { id } = useParams();

    const [inputValues, setInputValues] = useState({
        name: "",
        description: "",
        image: "",
        isActionADD: true,
        imageReview: "",
        isOpen: false,
    });
    useEffect(() => {
        if (id) {
            let fetchBanner = async () => {
                let res = await getDetailBannerByIdService(id);
                if (res && res.errCode === 0) {
                    setStateBanner(res.data);
                }
            };
            fetchBanner();
        }
    }, []);
    let setStateBanner = (data) => {
        setInputValues({
            ...inputValues,
            ["name"]: data.name,
            ["description"]: data.description,
            ["image"]: data.image,
            ["imageReview"]: data.image,
            ["isActionADD"]: false,
        });
    };
    const handleOnChange = (event) => {
        const { name, value } = event.target;
        setInputValues({ ...inputValues, [name]: value });
    };
    let handleOnChangeImage = async (event) => {
        let data = event.target.files;
        let file = data[0];
        if (file?.size > 31312281) {
            toast.error("Dung lượng file bé hơn 30mb");
        } else {
            let base64 = await CommonUtils.getBase64(file);
            let objectUrl = URL.createObjectURL(file);
            console.log(base64);
            setInputValues({
                ...inputValues,
                ["image"]: base64,
                ["imageReview"]: objectUrl,
            });
        }
    };
    let openPreviewImage = () => {
        if (!inputValues.imageReview) return;

        setInputValues({ ...inputValues, ["isOpen"]: true });
    };
    const [saving, setSaving] = useState(false);
    const runSave = async save => { if (saving) return; setSaving(true); try { await save(); } finally { setSaving(false); } };
    let handleSaveBanner = async () => {
        if (inputValues.isActionADD === true) {
            await submitAdminForm({
              request: () => createNewBannerService({
                name: inputValues.name,
                description: inputValues.description,
                image: inputValues.image,
            }),
              success: "Tạo mới băng rôn thành công !",
              failure: "Không thể lưu thông tin.",
              onDone: () => {
                
                setInputValues({
                    ...inputValues,
                    ["name"]: "",
                    ["image"]: "",
                    ["description"]: "",
                    ["imageReview"]: "",
                });
            
              },
            });
        } else {
            await submitAdminForm({
              request: () => updateBannerService({
                name: inputValues.name,
                description: inputValues.description,
                image: inputValues.image,
                id: id,
            }),
              success: "Cập nhật băng rôn thành công !",
              failure: "Không thể lưu thông tin.",
            });
        }
    };
    return (
        <div className="container-fluid px-4">
            <h1 className="mt-4">Quản lý băng rôn</h1>

            <div className="card mb-4">
                <div className="card-header">
                    <i className="fas fa-table me-1" />
                    {inputValues.isActionADD === true
                        ? "Thêm mới băng rôn"
                        : "Cập nhật thông tin băng rôn"}
                </div>
                <div className="card-body">
                    <form>
                        <div className="form-row">
                            <div className="form-group col-md-4">
                                <label htmlFor="inputEmail4">
                                    Tên băng rôn
                                </label>
                                <input
                                    type="text"
                                    value={inputValues.name}
                                    name="name"
                                    onChange={(event) => handleOnChange(event)}
                                    className="form-control"
                                    id="inputEmail4"
                                />
                            </div>
                            <div className="col-md-4 form-group">
                                <label>Chọn hình ảnh</label>
                                <input
                                    accept=".jpg,.png"
                                    onChange={(event) =>
                                        handleOnChangeImage(event)
                                    }
                                    type="file"
                                    className="form-control form-file"
                                />
                            </div>
                            <div className="form-group col-md-4">
                                <label htmlFor="inputEmail4">
                                    Hình ảnh hiển thị
                                </label>
                                <div
                                    style={{
                                        backgroundImage: `url(${inputValues.imageReview})`,
                                    }}
                                    onClick={() => openPreviewImage()}
                                    className="box-img-preview"
                                ></div>
                            </div>
                            <div className="form-group col-md-12">
                                <label htmlFor="inputAddress">
                                    Mô tả chi tiết
                                </label>
                                <textarea
                                    rows="4"
                                    value={inputValues.description}
                                    name="description"
                                    onChange={(event) => handleOnChange(event)}
                                    className="form-control"
                                ></textarea>
                            </div>
                        </div>
                        <button
                            onClick={() => runSave(handleSaveBanner)} disabled={saving}
                            type="button"
                            className="btn btn-primary"
                        >
                            Lưu thông tin
                        </button>
                    </form>
                </div>
            </div>
            {inputValues.isOpen === true && (
                <Lightbox
                    mainSrc={inputValues.imageReview}
                    onCloseRequest={() =>
                        setInputValues({ ...inputValues, ["isOpen"]: false })
                    }
                />
            )}
        </div>
    );
};
export default AddBanner;
