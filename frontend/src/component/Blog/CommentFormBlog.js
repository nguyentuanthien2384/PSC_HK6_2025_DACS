import React, { useRef, useState } from "react";

function CommentFormBlog({ handleAddComment }) {
    const [content, setContent] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const sending = useRef(false);

    const submit = async (event) => {
        event.preventDefault();
        const text = content.trim();
        if (!text || sending.current) return;
        sending.current = true;
        setSubmitting(true);
        try {
            if (await handleAddComment(text)) setContent("");
        } finally {
            sending.current = false;
            setSubmitting(false);
        }
    };
    return (
        <div className="comment-form">
            <h4>Hãy để lại lời bình luận của bạn</h4>
            <form
                className="form-contact comment_form"
                id="commentForm"
                onSubmit={submit}
            >
                <div className="row">
                    <div className="col-12">
                        <div className="form-group">
                            <label className="sr-only" htmlFor="comment">Lời bình luận</label>
                            <textarea
                                value={content}
                                onChange={(e) => setContent(e.target.value)}
                                className="form-control w-100"
                                name="comment"
                                id="comment"
                                cols={30}
                                rows={9}
                                placeholder="Lời bình luận"
                                maxLength={10000}
                                required
                                disabled={submitting}
                            />
                        </div>
                    </div>
                </div>
                <div className="form-group">
                    <button
                        type="submit"
                        disabled={!content.trim() || submitting}
                        className="main_btn"
                    >
                        {submitting ? 'Đang gửi…' : 'Gửi lời bình luận'}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default CommentFormBlog;
