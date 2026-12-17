import React from 'react';
import { deleteBannerService } from '../../../services/userService';
import ManageContent from '../Content/ManageContent';

const columns = [{ title: 'Tên băng rôn', render: item => item.name }, { title: 'Mô tả', render: item => item.description }];

const ManageBanner = () => <ManageContent type="banner" title="Quản lý băng rôn" label="băng rôn" searchTitle="tên băng rôn"
    addPath="/system/home/add-banner" editPath="/system/home/edit-banner" columns={columns}
    deleteRequest={id => deleteBannerService({ data: { id } })} exportName="Danh sách băng rôn" exportFile="ListBanner" />;
export default ManageBanner;
