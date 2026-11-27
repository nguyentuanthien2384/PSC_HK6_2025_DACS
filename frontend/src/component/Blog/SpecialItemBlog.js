import moment from 'moment';
import React from 'react';
import { Link } from 'react-router-dom';

function PopularItemBlog({ data }) {
    const published = data.createdAt ? moment(data.createdAt) : null;
    return (
        <div className="media post_item">
            {data.image && <img style={{ objectFit: 'cover', borderRadius: '5px' }} src={data.image} alt="" width="80" height="80" loading="lazy" decoding="async" />}
            <div className="media-body">
                <Link to={`/blog-detail/${data.id}`}>
                    <h3>{data.title}</h3>
                </Link>
                {published?.isValid() && <p><time dateTime={published.toISOString()}>{published.format('DD/MM/YYYY HH:mm')}</time></p>}
            </div>
        </div>
    );
}

export default PopularItemBlog;
