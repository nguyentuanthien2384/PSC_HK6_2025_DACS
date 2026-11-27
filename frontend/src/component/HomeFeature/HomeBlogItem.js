import React from 'react';
import { Link } from 'react-router-dom';

function HomeBlogItem({ data }) {
    const author = [data.userData?.firstName, data.userData?.lastName].filter(Boolean).join(' ');
    return (
        <div className="col-lg-4 col-md-6">
            <div className="single-blog">
                {data.image && <Link className="thumb d-block" to={`/blog-detail/${data.id}`} aria-label={data.title}>
                    <img style={{ width: '100%', height: 'auto', aspectRatio: '350 / 243', objectFit: 'cover' }} className="img-fluid" src={data.image} alt="" loading="lazy" decoding="async" width="350" height="243" />
                </Link>}
                <div className="short_details">
                    <div className="meta-top d-flex">
                        {author && <span>{author}</span>}
                        <span><i className="ti-comments-smiley" aria-hidden="true" />{data.commentData?.length ?? 0} Bình luận</span>
                    </div>
                    <Link className="d-block" to={`/blog-detail/${data.id}`}>
                        <h4>{data.title}</h4>
                    </Link>
                    <div className="text-wrap">
                        <p>
                            {data.shortdescription}
                        </p>
                    </div>
                    <Link to={`/blog-detail/${data.id}`} className="blog_btn">Xem thêm<span className="ml-2 ti-arrow-right" aria-hidden="true" /></Link>
                </div>
            </div>
        </div>
    );
}

export default HomeBlogItem;
