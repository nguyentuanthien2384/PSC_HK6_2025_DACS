// Public catalog reads are the same for every anonymous visitor, so the Vercel CDN may keep them
// for a minute and keep serving the previous copy for 5 minutes while it refreshes in the background.
// Requests that carry a token (staff previews, admin reads after an edit) and application errors
// (including legacy HTTP 200 errors) always stay fresh.
const PUBLIC_CACHE = 'public, max-age=15, s-maxage=60, stale-while-revalidate=300';

function sendPublicCollection(req, res, result) {
    res.vary('Authorization');
    const cacheable = result?.errCode === 0 && !req.get('Authorization');
    res.set('Cache-Control', cacheable ? PUBLIC_CACHE : 'private, no-store');
    return res.status(200).json(result);
}

module.exports = { sendPublicCollection, PUBLIC_CACHE };
