import { getUser } from "../../../utils/token";
import React from "react";
import { submitAdminForm } from '../../../utils/adminActions';
import { useEffect, useState } from "react";
import {
  createNewBlogrService,
  getDetailBlogByIdService,
  updateBlogService,
} from "../../../services/userService";
import CommonUtils from "../../../utils/CommonUtils";
import Lightbox from "react-image-lightbox";
import "react-image-lightbox/style.css";
import { toast } from "react-toastify";
import { useParams } from "react-router-dom";
import "react-toastify/dist/ReactToastify.css";
import moment from "moment";
import { useFetchAllcode } from "../../customize/fetch";
import MarkdownIt from "markdown-it";
import MDEditor from "@uiw/react-md-editor";

const AddBlog = (props) => {
  const mdParser = new MarkdownIt();
  const { id } = useParams();
  const { data: dataSubject } = useFetchAllcode("SUBJECT");
  const [inputValues, setInputValues] = useState({
    title: "",
    shortdescription: "",
    image: "",
    isActionADD: true,
    imageReview: "",
    isOpen: false,
    contentMarkdown: "",
    contentHTML: "",
    subjectId: "",
  });
  if (dataSubject && dataSubject.length > 0 && inputValues.subjectId === "") {
    setInputValues({ ...inputValues, ["subjectId"]: dataSubject[0].code });
  }
  useEffect(() => {
    if (id) {
      let fetchBlog = async () => {
        let res = await getDetailBlogByIdService(id);
        if (res && res.errCode === 0) {
          setStateBlog(res.data);
        }
      };
      fetchBlog();
    }
  }, []);
  let setStateBlog = (data) => {
    setInputValues({
      ...inputValues,
      ["title"]: data.title,
      ["shortdescription"]: data.shortdescription,
      ["image"]: data.image,
      ["imageReview"]: data.image,
      ["isActionADD"]: false,
      ["contentMarkdown"]: data.contentMarkdown,
      ["contentHTML"]: data.contentHTML,
      ["subjectId"]: data.subjectId,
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
  let handleSaveBlog = async () => {
    if (inputValues.isActionADD === true) {
      await submitAdminForm({
        request: () => createNewBlogrService({
        shortdescription: inputValues.shortdescription,
        title: inputValues.title,
        subjectId: inputValues.subjectId,
        image: inputValues.image,
        contentMarkdown: inputValues.contentMarkdown,
        contentHTML: inputValues.contentHTML,
        userId: getUser().id,
      }),
        success: "Tạo mới bài đăng thành công !",
        failure: "Tạo mới bài đăng thất bại",
        onDone: () => {
        
        setInputValues({
          ...inputValues,
          ["shortdescription"]: "",
          ["title"]: "",
          ["subjectId"]: "",
          ["image"]: "",
          ["contentMarkdown"]: "",
          ["contentHTML"]: "",
          ["imageReview"]: "",
        });
      
        },
      });
    } else {
      await submitAdminForm({
        request: () => updateBlogService({
        shortdescription: inputValues.shortdescription,
        title: inputValues.title,
        subjectId: inputValues.subjectId,
        image: inputValues.image,
        contentMarkdown: inputValues.contentMarkdown,
        contentHTML: inputValues.contentHTML,
        id: id,
      }),
        success: "Cập nhật bài đăng thành công !",
        failure: "Cập nhật bài đăng thất bại",
      });
    }
  };
  let handleEditorChange = (item) => {
    setInputValues({
      ...inputValues,
      ["contentMarkdown"]: item,
      ["contentHTML"]: mdParser.render(item),
    });
  };
  return (
    <div className="container-fluid px-4">
      <h1 className="mt-4">Quản lý bài đăng</h1>

      <div className="card mb-4">
        <div className="card-header">
          <i className="fas fa-table me-1" />
          {inputValues.isActionADD === true
            ? "Tạo mới bài đăng"
            : "Cập nhật thông tin bài đăng"}
        </div>
        <div className="card-body">
          <form>
            <div className="form-row">
              <div className="form-group col-md-3">
                <label htmlFor="inputEmail4">Tên bài đăng</label>
                <input
                  type="text"
                  value={inputValues.title}
                  name="title"
                  onChange={(event) => handleOnChange(event)}
                  className="form-control"
                  id="inputEmail4"
                />
              </div>
              <div className="form-group col-md-3">
                <label htmlFor="inputEmail4">Chủ đề</label>
                <select
                  value={inputValues.subjectId}
                  name="subjectId"
                  onChange={(event) => handleOnChange(event)}
                  id="inputState"
                  className="form-control"
                >
                  {dataSubject &&
                    dataSubject.length > 0 &&
                    dataSubject.map((item, index) => {
                      return (
                        <option key={index} value={item.code}>
                          {item.value}
                        </option>
                      );
                    })}
                </select>
              </div>
              <div className="col-md-3 form-group">
                <label>Chọn hình ảnh</label>
                <input
                  accept=".jpg,.png"
                  onChange={(event) => handleOnChangeImage(event)}
                  type="file"
                  className="form-control form-file"
                />
              </div>
              <div className="form-group col-md-3">
                <label htmlFor="inputEmail4">Hình ảnh hiển thị</label>
                <div
                  style={{
                    backgroundImage: `url(${inputValues.imageReview})`,
                  }}
                  onClick={() => openPreviewImage()}
                  className="box-img-preview"
                ></div>
              </div>
              <div className="form-group col-md-12">
                <label htmlFor="inputAddress">Mô tả ngắn</label>
                <textarea
                  rows="4"
                  value={inputValues.shortdescription}
                  name="shortdescription"
                  onChange={(event) => handleOnChange(event)}
                  className="form-control"
                ></textarea>
              </div>
              <div className="form-group col-md-12">
                <label htmlFor="inputAddress">Nội dung bài đăng</label>
                <MDEditor
                  height={500}
                  value={inputValues.contentMarkdown}
                  onChange={handleEditorChange}
                  data-color-mode="light"
                />
              </div>
            </div>
            <button
              onClick={() => runSave(handleSaveBlog)} disabled={saving}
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
export default AddBlog;
