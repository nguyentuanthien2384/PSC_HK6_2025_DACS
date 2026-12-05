// Homepage collections contain public summaries. Admin reads after an edit
// and application errors (including legacy HTTP 200 errors) must stay fresh.
function sendPublicCollection(req, res, result) {
    res.vary('Authorization');
    const cacheable = result?.errCode === 0 && !req.get('Authorization');
    res.set('Cache-Control', cacheable ? 'public, max-age=15, s-maxage=30' : 'private, no-store');
    return res.status(200).json(result);
}

module.exports = { sendPublicCollection };
