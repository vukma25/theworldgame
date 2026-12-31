import { DEFAULT_COLORS, buildTheme } from '../theme'

// MUI phải tính toán trên màu nên cần bản sao của các biến trong Festival.css, đổi ở đó thì đổi cả ở đây.
// Hình trang trí cũng khai báo bên đó. Mã trùng với server/modules/site/themes.js
const FESTIVALS = {
    christmas: {
        greeting: 'Giáng sinh an lành',
        colors: { primary: '#0B7D40', primaryHover: '#096A36', primarySoft: '#E4F5EB', onPrimary: '#FFFFFF', secondary: '#B4232F', secondaryHover: '#8F1822', secondaryLight: '#D9606B', border: '#DCE6EC', surface: '#F4F9FD' },
    },
    tet: {
        greeting: 'Chúc mừng năm mới',
        colors: { primary: '#FFC52E', primaryHover: '#F5B40A', primarySoft: '#FFF6DC', onPrimary: '#5C0A0A', secondary: '#B5121B', secondaryHover: '#8E0C14', secondaryLight: '#DB5A50', border: '#F0E2D3', surface: '#FFFAF2' },
    },
    midautumn: {
        greeting: 'Trung thu đoàn viên',
        colors: { primary: '#FFB330', primaryHover: '#F59F0A', primarySoft: '#FFF3DD', onPrimary: '#2A1B66', secondary: '#4B2FA8', secondaryHover: '#3A2388', secondaryLight: '#8468E0', border: '#E4E0F2', surface: '#F9F8FE' },
    },
}
const muiThemes = Object.fromEntries(Object.entries(FESTIVALS).map(([id, { colors }]) => [id, buildTheme(colors)]))
const defaultTheme = buildTheme(DEFAULT_COLORS)

/** Mã lạ (server mới hơn trang đang mở) thì dùng giao diện thường. */
export const festivalOf = (id) => (Object.hasOwn(FESTIVALS, id ?? '') ? FESTIVALS[id] : null)
export const muiThemeOf = (id) => muiThemes[id] ?? defaultTheme
