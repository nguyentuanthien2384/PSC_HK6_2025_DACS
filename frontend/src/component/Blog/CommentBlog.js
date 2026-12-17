import React, { useState } from 'react';

const authorName = user => [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Tài khoản đã xóa';

// A blog comment with its replies. Staff (R1/R4) can reply to or remove comments.
function CommentBlog({ id, img, name, content, date, replies = [], canModerate = false, onReply, onDelete, formatDate = value => value }) {
    const [replying, setReplying] = useState(false), [reply, setReply] = useState(''), [sending, setSending] = useState(false);
    const submit = async event => {
        event.preventDefault();
        if (sending || !reply.trim()) return;
        setSending(true);
        try { if (await onReply?.(id, reply.trim())) { setReply(''); setReplying(false); } }
        finally { setSending(false); }
    };
    return (
        <div className="comment-list">
            <div className="single-comment justify-content-between d-flex">
                <div className="user justify-content-between d-flex">
                    {img && <div className="thumb"><img src={img} alt="" /></div>}
                    <div className="desc">
                        <p className="comment">{content}</p>
                        <div className="d-flex justify-content-between">
                            <div className="d-flex align-items-center">
                                <h5>{name}</h5>
                                <p className="date">{date} </p>
                            </div>
                            {canModerate && <div>
                                <button type="button" className="btn btn-link btn-sm" onClick={() => setReplying(value => !value)}>Trả lời</button>
                                <button type="button" className="btn btn-link btn-sm text-danger" aria-label={`Xóa bình luận của ${name}`} onClick={() => onDelete?.(id)}>Xóa</button>
                            </div>}
                        </div>
                    </div>
                </div>
            </div>
            {replies.length > 0 && <ul className="list-unstyled ml-5" aria-label={`Phản hồi cho ${name}`}>
                {replies.map(item => <li key={item.id} className="mb-2">
                    <strong>{authorName(item.user)}</strong> <small className="text-muted">{formatDate(item.createdAt)}</small>
                    <p className="mb-1">{item.content}</p>
                    {canModerate && <button type="button" className="btn btn-link btn-sm text-danger p-0" aria-label={`Xóa phản hồi của ${authorName(item.user)}`} onClick={() => onDelete?.(item.id)}>Xóa phản hồi</button>}
                </li>)}
            </ul>}
            {canModerate && replying && <form className="ml-5 mb-3" onSubmit={submit}>
                <label htmlFor={`reply-${id}`} className="sr-only">Nội dung phản hồi</label>
                <textarea id={`reply-${id}`} className="form-control" rows={2} maxLength={10000} value={reply} placeholder="Nhập phản hồi" onChange={event => setReply(event.target.value)} />
                <button type="submit" className="btn btn-primary btn-sm mt-2" disabled={sending || !reply.trim()}>{sending ? 'Đang gửi…' : 'Gửi phản hồi'}</button>
            </form>}
        </div>
    );
}

export default CommentBlog;
