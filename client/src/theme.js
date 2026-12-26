import { alpha, createTheme } from '@mui/material/styles'

// MUI phải tính toán trên màu nên không đọc được biến CSS: đây là bản sao của các biến cùng tên trong index.css.
const GREEN = '#00CF6A'
const GREEN_HOVER = '#00BD61'
const ON_GREEN = '#00205C'
const BLUE = '#0033C9'
const BORDER = '#E2E8F0'

// `primary` của MUI tô cả chữ, tab, mục đang chọn và viền focus nên là xanh dương;
// riêng nút đặc và các phần báo tiến độ, đang bật thì đổi sang xanh lá.
const green = { color: GREEN }
export const theme = createTheme({
    palette: {
        primary: { main: BLUE, dark: '#0029A3', light: '#5B82F5', contrastText: '#FFFFFF' },
        secondary: { main: GREEN, dark: GREEN_HOVER, light: '#E6FAF0', contrastText: ON_GREEN },
        success: { main: '#007A3E', light: GREEN, contrastText: '#FFFFFF' },
        error: { main: '#DC2626' },
        warning: { main: '#92400E', light: '#F59E0B' },
        info: { main: BLUE },
        text: { primary: '#172033', secondary: '#64748B' },
        background: { default: '#F8FAFC' },
        divider: BORDER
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
                        style: { backgroundColor: GREEN, color: ON_GREEN, '&:hover': { backgroundColor: GREEN_HOVER } }
                    }]
                }
            }
        },
        MuiToggleButton: { styleOverrides: { root: { borderColor: BORDER, fontWeight: 500, textTransform: 'none' } } },
        MuiOutlinedInput: { styleOverrides: { notchedOutline: { borderColor: '#CBD5E1' } } },
        MuiCircularProgress: { styleOverrides: { colorPrimary: green } },
        MuiLinearProgress: { styleOverrides: { colorPrimary: { backgroundColor: alpha(GREEN, .2) }, bar: { backgroundColor: GREEN } } },
        MuiSlider: { styleOverrides: { root: green } },
        MuiCheckbox: { styleOverrides: { root: { '&.Mui-checked': green } } },
        MuiRadio: { styleOverrides: { root: { '&.Mui-checked': green } } },
        MuiSwitch: { styleOverrides: { switchBase: { '&.Mui-checked': { ...green, '& + .MuiSwitch-track': { backgroundColor: GREEN } } } } },
        MuiTooltip: { styleOverrides: { tooltip: { backgroundColor: '#172033', fontSize: 12, fontWeight: 500 } } }
    }
})
