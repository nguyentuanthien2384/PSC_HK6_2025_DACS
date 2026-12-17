import { getUser } from "../../utils/token";
import React, { useEffect, useRef, useState } from 'react';
import CommentBlog from '../../component/Blog/CommentBlog';
import CommentFormBlog from '../../component/Blog/CommentFormBlog';
import RightBlog from '../../component/Blog/RightBlog';
import {
  getDetailBlogByIdService, createNewcommentService,
  getAllcommentByBlogIdService, getFeatureBlog, ReplycommentService, deletecommentService
} from '../../services/userService'
import { confirmAndDelete } from '../../utils/adminActions';
import { Link, useParams } from "react-router-dom";
import { toast } from 'react-toastify';
import moment from 'moment';
import { sanitizeBlogHtml } from '../../utils/productDescription';
import './BlogPage.scss';
function DetailBlog(props) {
  const [dataComment, setdataComment] = useState([])
  const [dataBlog, setdataBlog] = useState(null)
  const { id } = useParams();
  const [dataFeatureBlog, setdataFeatureBlog] = useState([])
  const [loadError, setLoadError] = useState('')
  const [commentError, setCommentError] = useState('')
  const [retry, setRetry] = useState(0)
  const [commentRevision, setCommentRevision] = useState(0)
  const commentBlogId = useRef(null)
  const scope = useRef(null)
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    getFeatureBlog(6, { signal: controller.signal })
      .then(response => { if (active && response?.errCode === 0) setdataFeatureBlog(response.data || []); })
      .catch(() => {});
    return () => { active = false; controller.abort(); };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const currentScope = {};
    scope.current = currentScope;
    setdataBlog(null);
    setLoadError('');
    getDetailBlogByIdService(id, { signal: controller.signal })
      .then(response => {
        if (!active) return;
        if (response?.errCode !== 0 || !response.data) throw new Error(response?.errMessage || 'Không thể tải bài viết.');
        setdataBlog({ ...response.data, contentHTML: sanitizeBlogHtml(response.data.contentHTML) });
      })
      .catch(error => { if (active) setLoadError(error.message); });
    return () => { active = false; controller.abort(); if (scope.current === currentScope) scope.current = null; };
  }, [id, retry]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    if (commentBlogId.current !== id) {
      commentBlogId.current = id;
      setdataComment([]);
    }
    setCommentError('');
    getAllcommentByBlogIdService(id, { signal: controller.signal, fresh: commentRevision > 0 })
      .then(response => {
        if (!active) return;
        if (response?.errCode !== 0) throw new Error(response?.errMessage || 'Không thể tải bình luận.');
        setdataComment(Array.isArray(response.data) ? response.data : []);
      })
      .catch(error => { if (active) setCommentError(error.message); });
    return () => { active = false; controller.abort(); };
  }, [id, commentRevision]);

  const author = [dataBlog?.userData?.firstName, dataBlog?.userData?.lastName].filter(Boolean).join(' ');
  const handleAddComment = async (content) => {
    const user = getUser();
    if (!user?.id) {
      toast.error('Hãy đăng nhập để bình luận');
      return false;
    }
    const currentScope = scope.current;
    try {
      const res = await createNewcommentService({ content, blogId: id, userId: user.id });
      if (scope.current !== currentScope) return false;
      if (res?.errCode !== 0) throw new Error(res?.errMessage || 'Không thể đăng bình luận.');
      toast.success('Đăng bình luận thành công');
      setCommentRevision(value => value + 1);
      return true;
    } catch (error) {
      if (scope.current === currentScope) toast.error(error.message || 'Không thể đăng bình luận.');
      return false;
    }
  };
  const canModerate = ['R1', 'R4'].includes(getUser()?.roleId);
  const handleReply = async (parentId, content) => {
    try {
      const res = await ReplycommentService({ content, blogId: id, parentId, userId: getUser()?.id });
      if (res?.errCode !== 0) throw new Error(res?.errMessage || 'Không thể gửi phản hồi.');
      toast.success('Đã gửi phản hồi');
      setCommentRevision(value => value + 1);
      return true;
    } catch (error) {
      toast.error(error.message || 'Không thể gửi phản hồi.');
      return false;
    }
  };
  const handleDeleteComment = commentId => confirmAndDelete({
    label: 'bình luận', request: () => deletecommentService({ data: { id: commentId } }), onDone: () => setCommentRevision(value => value + 1),
  });
  return (
    <>
      <section className="banner_area">
        <div className="banner_inner d-flex align-items-center">
          <div className="container">
            <div className="banner_content d-md-flex justify-content-between align-items-center">
              <div className="mb-3 mb-md-0">
                <h2>Chi tiết bài đăng</h2>
                <p>Theo dõi bài đăng để nhận thông tin mới nhất</p>
              </div>
              <div className="page_link">
                <Link to={"/"}>Trang chủ</Link>
                <Link to={"/blog"}>Tin tức</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="blog_area single-post-area section_gap">
        <div className="container">
          <div className="row">
            <div className="col-lg-8 posts-list">
              {loadError ? <p role="alert">{loadError} <button type="button" onClick={() => setRetry(value => value + 1)}>Thử lại</button></p> :
                !dataBlog ? <p role="status">Đang tải bài viết…</p> : <>
              <div className="single-post">
                {dataBlog.image && <div className="feature-img">
                  <img className="blog-cover-image" src={dataBlog.image} alt="" />
                </div>}
                <div className="blog_details">
                  <h2>{dataBlog.title}</h2>
                  <ul className="blog-info-link mt-3 mb-4">
                    {author && <li><i className="ti-user" aria-hidden="true" /> {author}</li>}
                    <li><a href="#blog-comments"><i className="ti-comments" aria-hidden="true" /> {dataComment.length} Bình luận</a></li>
                  </ul>
                  <div className="quote-wrapper">
                    <div className="quotes">
                      {dataBlog.shortdescription}
                    </div>
                  </div>
                  <div dangerouslySetInnerHTML={{ __html: dataBlog.contentHTML }} className="excert" />

                </div>
              </div>

              <div id="blog-comments" className="comments-area">
                {commentError && <p role="alert">{commentError} <button type="button" onClick={() => setCommentRevision(value => value + 1)}>Thử lại bình luận</button></p>}
                <h4>{dataComment.length} Bình luận</h4>
                {dataComment && dataComment.length > 0 &&
                  dataComment.map((item) => {
                    if (item.user) {
                      let name = item.user.firstName + " " + item.user.lastName
                      return (
                        <CommentBlog id={item.id} img={item.user.image} name={name} content={item.content} key={item.id}
                          date={moment(item.createdAt).fromNow()} replies={item.childComment || []}
                          formatDate={value => moment(value).fromNow()} canModerate={canModerate}
                          onReply={handleReply} onDelete={handleDeleteComment}
                        />
                      )
                    }

                  })
                }


              </div>
              <CommentFormBlog key={id} handleAddComment={handleAddComment} />
              </>}
            </div>
            <RightBlog dataFeatureBlog={dataFeatureBlog} />
          </div>
        </div>
      </section>
    </>


  );
}

export default DetailBlog;
