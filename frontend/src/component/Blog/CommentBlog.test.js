import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CommentBlog from './CommentBlog';

const replies = [{ id: 9, content: 'Cảm ơn bạn đã góp ý', createdAt: '2026-12-01', user: { firstName: 'Admin', lastName: 'DACS' } }];

test('customers see the comment and its replies without moderation buttons', () => {
    render(<CommentBlog id={1} name="Lan" content="Bài viết hay" replies={replies} />);
    expect(screen.getByText('Bài viết hay')).toBeInTheDocument();
    expect(screen.getByText('Cảm ơn bạn đã góp ý')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Trả lời' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xóa/ })).not.toBeInTheDocument();
});

test('staff can reply once per submission and the form closes after a successful reply', async () => {
    const onReply = jest.fn().mockResolvedValue(true);
    render(<CommentBlog id={1} name="Lan" content="Bài viết hay" canModerate onReply={onReply} />);
    fireEvent.click(screen.getByRole('button', { name: 'Trả lời' }));
    const send = screen.getByRole('button', { name: 'Gửi phản hồi' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nội dung phản hồi'), { target: { value: '  Cảm ơn bạn  ' } });
    fireEvent.click(send);
    await waitFor(() => expect(onReply).toHaveBeenCalledWith(1, 'Cảm ơn bạn'));
    await waitFor(() => expect(screen.queryByLabelText('Nội dung phản hồi')).not.toBeInTheDocument());
});

test('staff can delete a comment or a single reply', () => {
    const onDelete = jest.fn();
    render(<CommentBlog id={1} name="Lan" content="Spam" replies={replies} canModerate onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: 'Xóa bình luận của Lan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xóa phản hồi của Admin DACS' }));
    expect(onDelete.mock.calls).toEqual([[1], [9]]);
});
