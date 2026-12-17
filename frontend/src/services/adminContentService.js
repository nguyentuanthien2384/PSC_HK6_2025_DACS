import axios from '../axios';

export const getAdminContent = ({ signal, ...params } = {}) => axios.get('/api/admin/content', { params, signal });
export const updateAdminContentStatus = data => axios.post('/api/admin/content/status', data);
