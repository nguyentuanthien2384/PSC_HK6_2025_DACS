import React, { useEffect, useRef, useState } from 'react';
import moment from 'moment';
import { getUser } from '../../utils/token';
import { loadMessage, sendMessage } from '../../services/userService';

function Conversation({ roomId, userId, latestMessageId, member, onSent, onRead }) {
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const [readError, setReadError] = useState('');
    const [sendError, setSendError] = useState('');
    const [retry, setRetry] = useState(0);
    const list = useRef(null);
    const pendingSend = useRef(null);
    const user = getUser();

    useEffect(() => () => { pendingSend.current = null; }, []);

    useEffect(() => {
        const controller = new AbortController();
        async function read() {
            try {
                const result = await loadMessage(roomId, userId, controller.signal);
                if (controller.signal.aborted) return;
                if (result?.errCode !== 0) throw new Error(result?.errMessage || 'Không thể tải tin nhắn.');
                setMessages(result.data);
                setReadError('');
                onRead?.(roomId, result.data[result.data.length - 1]?.id);
            } catch (failure) {
                if (!controller.signal.aborted) setReadError(failure.message || 'Không thể tải tin nhắn.');
            }
        }
        read();
        return () => controller.abort();
    }, [roomId, userId, latestMessageId, retry, onRead]);

    const lastId = messages[messages.length - 1]?.id;
    useEffect(() => {
        if (list.current) list.current.scrollTop = list.current.scrollHeight;
    }, [lastId]);

    async function send() {
        const text = draft.trim();
        if (!text || pendingSend.current) return;
        const request = sendMessage({ roomId, text });
        pendingSend.current = request;
        setSending(true);
        setSendError('');
        try {
            const result = await request;
            if (pendingSend.current !== request) return;
            if (result?.errCode !== 0) throw new Error(result?.errMessage || 'Chưa gửi được tin nhắn. Vui lòng thử lại.');
            setDraft(current => current.trim() === text ? '' : current);
            // Read back the persisted message even if the inbox refresh is delayed.
            setRetry(value => value + 1);
            onSent?.();
        } catch (failure) {
            if (pendingSend.current === request) setSendError(failure.message || 'Chưa gửi được tin nhắn. Vui lòng thử lại.');
        } finally {
            if (pendingSend.current === request) {
                pendingSend.current = null;
                setSending(false);
            }
        }
    }

    return <div className="ks-messages ks-messenger__messages">
        <div className="ks-header">
            <div className="ks-description">
                <div className="ks-name">{[member?.firstName, member?.lastName].filter(Boolean).join(' ') || 'Cuộc trò chuyện'}</div>
                <div className="ks-amount">{member?.roleId === 'R2' ? 'Khách hàng' : 'Hỗ trợ cửa hàng'}</div>
            </div>
        </div>
        {readError && <div role="alert">{readError} <button type="button" onClick={() => setRetry(value => value + 1)}>Thử lại</button></div>}
        <div className="ks-body ks-scrollable" style={{ height: '480px', overflow: 'hidden' }}>
            <ul id="box-chat" ref={list} className="ks-items" style={{ overflowY: 'auto' }}>
                {messages.map(item => {
                    const sender = item.userData;
                    const name = [sender?.firstName, sender?.lastName].filter(Boolean).join(' ') || 'Người dùng';
                    const outgoing = String(item.userId ?? sender?.id) === String(userId) ||
                        (['R1', 'R4'].includes(user?.roleId) && ['R1', 'R4'].includes(sender?.roleId));
                    return <li key={item.id} className={outgoing ? 'ks-item ks-from' : 'ks-item ks-self'}>
                        <span className="ks-avatar ks-offline">
                            {sender?.image && <img src={sender.image} alt="" width={36} height={36} className="rounded-circle"
                                onError={event => {
                                    event.currentTarget.style.display = 'none';
                                    event.currentTarget.nextElementSibling.style.display = 'inline';
                                }} />}
                            <span style={{ display: sender?.image ? 'none' : 'inline' }}>
                                {name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()}
                            </span>
                        </span>
                        <div className="ks-body">
                            <div className="ks-header">
                                <span className="ks-name">{name}</span>
                                <span className="ks-datetime">{moment(item.createdAt).fromNow()}</span>
                            </div>
                            <div className="ks-message">{item.text}</div>
                        </div>
                    </li>;
                })}
            </ul>
        </div>
        {sendError && <div role="alert">{sendError}</div>}
        <div className="ks-footer">
            <textarea value={draft} onChange={event => setDraft(event.target.value)} className="form-control"
                aria-label="Nội dung tin nhắn" placeholder="Nhập tin nhắn…" maxLength={4000} />
            <div className="ks-controls">
                <button type="button" disabled={sending || !draft.trim()} onClick={send} className="btn btn-primary">
                    {sending ? 'Đang gửi…' : 'Gửi'}
                </button>
            </div>
        </div>
    </div>;
}

export default function ChatWindow(props) {
    return <Conversation key={`${props.userId}-${props.roomId}`} {...props} />;
}
