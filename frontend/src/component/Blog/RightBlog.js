import React from 'react';
import FormSearch from '../Search/FormSearch';
import ItemCategory from './ItemCategory';
import SpecialItemBlog from './SpecialItemBlog';

const allCategories = { value: 'Tất cả', code: '' };

function RightBlog({
    isPage, data = [], dataFeatureBlog = [], subjectId,
    handleOnchangeSearch, handleSearchBlog, handleClickCategory,
}) {
    return (
        <div className="col-lg-4">
            <div className="blog_right_sidebar">
                {isPage && <>
                    <aside className="single_sidebar_widget search_widget">
                        <FormSearch title="tiêu đề" handleOnchange={handleOnchangeSearch} handleSearch={handleSearchBlog} />
                    </aside>
                    <aside className="single_sidebar_widget post_category_widget">
                        <h4 className="widget_title">Danh mục</h4>
                        <ul className="list cat-list">
                            {[allCategories, ...data].map(item => (
                                <ItemCategory key={item.code} active={item.code === subjectId} onSelect={handleClickCategory} data={item} />
                            ))}
                        </ul>
                    </aside>
                </>}
                <aside className="single_sidebar_widget popular_post_widget">
                    <h3 className="widget_title">Bài viết nổi bật</h3>
                    {dataFeatureBlog.map(item => <SpecialItemBlog key={item.id} data={item} />)}
                </aside>
            </div>
        </div>
    );
}

export default RightBlog;
