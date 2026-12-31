import api from '../../lib/api'

const get = (path, params) => api.get(`/admin${path}`, { params }).then(({ data }) => data)
const post = (path, body = {}) => api.post(`/admin${path}`, body).then(({ data }) => data)

export const adminApi = {
    me: () => get('/me'),
    unlock: (code) => post('/unlock', { code }),
    lock: () => post('/lock'),
    users: (params) => get('/users', params),
    user: (id) => get(`/users/${id}`),
    sanction: (id, body) => post(`/users/${id}/sanction`, body),
    lift: (id, body) => post(`/users/${id}/lift`, body),
    revokeSessions: (id, body) => post(`/users/${id}/sessions/revoke`, body),
    changeRole: (id, body) => post(`/users/${id}/role`, body),
    boards: (id) => get(`/users/${id}/boards`),
    results: (id, params) => get(`/users/${id}/results`, params),
    voidResults: (id, body) => post(`/users/${id}/results/void`, body),
    restoreResults: (id, body) => post(`/users/${id}/results/restore`, body),
    resetRating: (id, body) => post(`/users/${id}/rating/reset`, body),
    reports: (params) => get('/reports', params),
    openReports: () => get('/reports/count').then(({ open }) => open),
    report: (id) => get(`/reports/${id}`),
    closeReport: (id, body) => post(`/reports/${id}/close`, body),
    overview: () => get('/overview'),
    site: () => get('/site'),
    announce: (body) => post('/site/announcements', body),
    endAnnouncement: (id) => post(`/site/announcements/${id}/end`),
    changeTheme: (theme) => post('/site/theme', { theme }),
    closeGame: (game, body) => post(`/site/games/${game}/close`, body),
    openGame: (game, body) => post(`/site/games/${game}/open`, body),
    articles: (params) => get('/articles', params),
    article: (id) => get(`/articles/${id}`),
    createArticle: (body) => post('/articles', body),
    saveArticle: (id, body) => post(`/articles/${id}`, body),
    publishArticle: (id, revision) => post(`/articles/${id}/publish`, { revision }),
    unpublishArticle: (id, revision) => post(`/articles/${id}/unpublish`, { revision }),
    deleteArticle: (id, revision) => post(`/articles/${id}/delete`, { revision }),
    uploadArticleImage: (file) => {
        const form = new FormData()
        form.append('file', file)
        return post('/articles/images', form)
    },
    audit: (params) => get('/audit', params),
}
