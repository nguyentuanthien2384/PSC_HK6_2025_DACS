import moment from 'moment';
import React from 'react';
import { Link } from 'react-router-dom';

function ItemBlog({ data }) {
    const published = data.createdAt ? moment(data.createdAt) : null;
    const author = [data.userData?.firstName, data.userData?.lastName].filter(Boolean).join(' ');
    return (
        <article className="blog_item">
            {data.image && <div className="blog_item_img">
                <img className="blog-cover-image" src={data.image} alt="" loading="lazy" decoding="async" />
                {published?.isValid() && <time className="blog_item_date" dateTime={published.toISOString()}>
                    <strong>{published.format('DD/MM')}</strong>
                </time>}
            </div>}
            <div className="blog_details">
                <Link style={{ color: '#797979', fontSize: '18px' }} className="d-inline-block" to={`/blog-detail/${data.id}`}>
                    <h2>{data.title}</h2>
                    <p>{data.shortdescription}</p>
                    <ul className="blog-info-link">
                        {author && <li><i className="ti-user" aria-hidden="true" /> {author}</li>}
                        <li><i className="ti-comments" aria-hidden="true" /> {data.commentData?.length ?? 0} Bình luận</li>
                    </ul>
                </Link>
            </div>
        </article>
    );
}

export default ItemBlog;
