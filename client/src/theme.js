import { alpha, createTheme } from '@mui/material/styles'

// MUI phải tính toán trên màu nên không đọc được biến CSS: đây là bản sao của các biến cùng tên trong index.css.
export const DEFAULT_COLORS = {
    primary: '#00CF6A', primaryHover: '#00BD61', primarySoft: '#E6FAF0', onPrimary: '#00205C',
    secondary: '#0033C9', secondaryHover: '#0029A3', secondaryLight: '#5B82F5', border: '#E2E8F0', surface: '#F8FAFC'
}

// `primary` của MUI tô cả chữ, tab, mục đang chọn và viền focus nên là xanh dương;
// riêng nút đặc và các phần báo tiến độ, đang bật thì đổi sang xanh lá.
export const buildTheme = (colors) => createTheme({
    palette: {
        primary: { main: colors.secondary, dark: colors.secondaryHover, light: colors.secondaryLight, contrastText: '#FFFFFF' },
        secondary: { main: colors.primary, dark: colors.primaryHover, light: colors.primarySoft, contrastText: colors.onPrimary },
        success: { main: '#007A3E', light: '#00CF6A', contrastText: '#FFFFFF' },
        error: { main: '#DC2626' },
        warning: { main: '#92400E', light: '#F59E0B' },
        info: { main: colors.secondary },
        text: { primary: '#172033', secondary: '#64748B' },
        background: { default: colors.surface },
        divider: colors.border
    },
    // index.css đặt html ở 62.5% nên phải báo cho MUI, nếu không chữ mặc định chỉ còn 10px.
    typography: {
        htmlFontSize: 10, fontSize: 13, fontFamily: 'inherit', fontWeightBold: 600,
        h5: { fontSize: '1.8rem', fontWeight: 600 }, h6: { fontSize: '1.5rem', fontWeight: 600 },
        subtitle1: { fontSize: '1.3rem' }, subtitle2: { fontSize: '1.2rem', fontWeight: 500 },
        body1: { fontSize: '1.3rem' }, body2: { fontSize: '1.2rem' }, caption: { fontSize: '1.1rem' },
        button: { fontSize: '1.3rem', textTransform: 'none', fontWeight: 600 }
    },
    shape: { borderRadius: 8 },
    components: {
        MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
                root: {
                    variants: [{
                        props: { variant: 'contained', color: 'primary' },
                        style: { backgroundColor: colors.primary, color: colors.onPrimary, '&:hover': { backgroundColor: colors.primaryHover } }
                    }]
                }
            }
        },
        MuiToggleButton: { styleOverrides: { root: { borderColor: colors.border, fontWeight: 500, textTransform: 'none' } } },
        MuiOutlinedInput: { styleOverrides: { notchedOutline: { borderColor: '#CBD5E1' } } },
        MuiCircularProgress: { styleOverrides: { colorPrimary: { color: colors.primary } } },
        MuiLinearProgress: { styleOverrides: { colorPrimary: { backgroundColor: alpha(colors.primary, .2) }, bar: { backgroundColor: colors.primary } } },
        MuiSlider: { styleOverrides: { root: { color: colors.primary } } },
        MuiCheckbox: { styleOverrides: { root: { '&.Mui-checked': { color: colors.primary } } } },
        MuiRadio: { styleOverrides: { root: { '&.Mui-checked': { color: colors.primary } } } },
        MuiSwitch: { styleOverrides: { switchBase: { '&.Mui-checked': { color: colors.primary, '& + .MuiSwitch-track': { backgroundColor: colors.primary } } } } },
        MuiTooltip: { styleOverrides: { tooltip: { backgroundColor: '#172033', fontSize: 12, fontWeight: 500 } } }
    }
})
