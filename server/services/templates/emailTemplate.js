const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' };
const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (character) => ENTITIES[character]);

export const emailTemplate = ({ appName, title, code, footer }) => `<!doctype html>
<html lang="vi">
    <body style="margin:0;background:#f4f6f8;font-family:Arial,sans-serif;color:#1f2933;">
        <div style="max-width:520px;margin:32px auto;padding:32px;background:#ffffff;border:1px solid #d9e1e8;">
            <h1 style="margin:0 0 16px;font-size:24px;">${escapeHtml(appName)}</h1>
            <p style="margin:0 0 24px;">${escapeHtml(title)}</p>
            ${code ? `<div style="padding:18px;text-align:center;background:#eef3f7;font-size:32px;font-weight:700;letter-spacing:8px;">${escapeHtml(code)}</div>` : ''}
            <p style="margin:24px 0 0;color:#52606d;font-size:14px;">${escapeHtml(footer)}</p>
        </div>
    </body>
</html>`;
