import { games } from '../Components/Navbar/Static/Links'

/** Đường dẫn trang chơi. Tên và route trong database có thể viết khác nhau: "Fast Finger", "/fastfinger", "memory game". */
export const gamePath = ({ route, name }) => {
    const slug = `/${(route || name).toLowerCase().replace(/[^a-z0-9-]/g, '')}`
    return games.find(({ path }) => slug.startsWith(path))?.path ?? slug
}
