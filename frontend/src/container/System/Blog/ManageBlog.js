import React from 'react';
import { deleteBlogService } from '../../../services/userService';
import ManageContent from '../Content/ManageContent';

const columns = [
    { title: 'Tên bài đăng', render: item => item.title },
    { title: 'Chủ đề', render: item => item.subjectData?.value || 'Chưa phân loại' },
    { title: 'Lượt xem', render: item => Number(item.view || 0).toLocaleString('vi-VN') },
];

const ManageBlog = () => <ManageContent type="blog" title="Quản lý bài đăng" label="bài đăng" searchTitle="tiêu đề"
    addPath="/system/home/add-blog" editPath="/system/home/edit-blog" columns={columns}
    deleteRequest={id => deleteBlogService({ data: { id } })} exportName="Danh sách bài viết" exportFile="ListBlog" />;
export default ManageBlog;
