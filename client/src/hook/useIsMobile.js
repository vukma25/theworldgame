import { useMediaQuery } from '@mui/material'

/**
 * Điện thoại, và máy tính bảng không gắn chuột. Vài điện thoại có bút tự nhận là có con trỏ chính xác nên phải xét thêm
 * cỡ màn hình; laptop cảm ứng thì con trỏ chính vẫn là chuột nên không bị tính vào đây.
 */
const MOBILE = 'not all and (any-pointer: fine), (pointer: coarse) and (max-width: 900px), (pointer: coarse) and (max-height: 500px)'

export const useIsMobile = () => useMediaQuery(MOBILE, { noSsr: true })
