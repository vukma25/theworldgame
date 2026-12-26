import { foldText } from '../../shared/userInput.js';

/**
 * Trường phục vụ tìm kiếm, tính từ username.
 * searchKeys chứa mọi đoạn đuôi của tên (" nguyen an", "nguyen an", "guyen an"...), nhờ vậy tìm ở giữa tên
 * vẫn là so khớp phần đầu một khóa, tức là dùng được index thay vì quét cả bảng.
 * Khóa mở đầu bằng dấu cách là chỗ bắt đầu một từ.
 */
export const searchFields = (username) => {
    const searchName = ` ${foldText(username)}`;
    return { searchName, searchKeys: Array.from(searchName, (_, index) => searchName.slice(index)) };
};
