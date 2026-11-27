import MarkdownIt from 'markdown-it';

const markdown = new MarkdownIt({ html: false, linkify: false, breaks: true });
const allowedTags = new Set(['P', 'BR', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'STRONG', 'EM', 'B', 'I', 'U', 'S', 'BLOCKQUOTE', 'HR', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'A', 'CODE', 'PRE']);
const articleTags = new Set([...allowedTags, 'H1', 'IMG', 'FIGURE', 'FIGCAPTION']);
const blockedTags = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'INPUT', 'BUTTON', 'TEMPLATE', 'NOSCRIPT']);
const absoluteWebUrl = /^https?:\/\//i;
const localPath = /^\/(?![\\/])/;
const embeddedImage = /^data:image\/(gif|png|jpeg|webp);base64,[a-z0-9+/=]+$/i;

function sanitizeHtml(value, tags) {
    const document = new DOMParser().parseFromString(String(value || ''), 'text/html');
    const clean = (parent) => {
        Array.from(parent.childNodes).forEach((node) => {
            if (node.nodeType === 8) { node.remove(); return; }
            if (node.nodeType !== 1) return;
            const tagName = node.tagName.toUpperCase();
            if (blockedTags.has(tagName)) { node.remove(); return; }
            clean(node);
            if (!tags.has(tagName)) {
                node.replaceWith(...Array.from(node.childNodes));
                return;
            }
            const href = tagName === 'A' ? node.getAttribute('href')?.trim() : null;
            const src = tagName === 'IMG' ? node.getAttribute('src')?.trim() : null;
            const alt = tagName === 'IMG' ? node.getAttribute('alt') || '' : null;
            Array.from(node.attributes).forEach((attribute) => node.removeAttribute(attribute.name));
            if (href && (absoluteWebUrl.test(href) || href.startsWith('#') || (tags === articleTags && localPath.test(href)))) {
                node.setAttribute('href', href);
                if (absoluteWebUrl.test(href)) {
                    node.setAttribute('target', '_blank');
                    node.setAttribute('rel', 'noopener noreferrer');
                }
            }
            if (tagName === 'IMG') {
                if (!src || !(absoluteWebUrl.test(src) || localPath.test(src) || embeddedImage.test(src))) {
                    node.remove();
                    return;
                }
                node.setAttribute('src', src);
                node.setAttribute('alt', alt);
                node.setAttribute('loading', 'lazy');
            }
        });
    };
    clean(document.body);
    return document.body.innerHTML;
}

export function sanitizeProductHtml(value) {
    return sanitizeHtml(value, allowedTags);
}

export function sanitizeBlogHtml(value) {
    return sanitizeHtml(value, articleTags);
}

export function renderProductDescription({ markdown: contentMarkdown, html } = {}) {
    return sanitizeProductHtml(contentMarkdown?.trim() ? markdown.render(contentMarkdown) : html);
}
