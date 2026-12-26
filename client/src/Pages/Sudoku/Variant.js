const SUDOKU_VARIANTS = {
    4: {
        name: "Sudoku nhỏ",
        regionSize: 2,
        difficulties: {
            1: {
                name: "Dễ",
                cellsToRemove: 4,
                description: "Hợp với người mới"
            },
            2: {
                name: "Vừa",
                cellsToRemove: 6,
                description: "Mức cơ bản"
            },
            3: {
                name: "Khó",
                cellsToRemove: 8,
                description: "Thử thách cho người đã quen"
            }
        },
        maxRemovable: 10,
        minClues: 6
    },

    9: {
        name: "Sudoku chuẩn",
        regionSize: 3,
        difficulties: {
            1: {
                name: "Dễ",
                cellsToRemove: 30,
                description: "Cơ bản, cho sẵn nhiều số"
            },
            2: {
                name: "Vừa",
                cellsToRemove: 45,
                description: "Khó hơn một chút"
            },
            3: {
                name: "Khó",
                cellsToRemove: 55,
                description: "Thử thách trí não"
            },
            4: {
                name: "Rất khó",
                cellsToRemove: 60,
                description: "Chỉ dành cho cao thủ"
            }
        },
        maxRemovable: 65,
        minClues: 16
    },

    16: {
        name: "Sudoku lớn",
        regionSize: 4,
        difficulties: {
            1: {
                name: "Dễ",
                cellsToRemove: 120,
                description: "Làm quen với bảng 16x16"
            },
            2: {
                name: "Vừa",
                cellsToRemove: 160,
                description: "Cần nhiều kiên nhẫn"
            },
            3: {
                name: "Khó",
                cellsToRemove: 190,
                description: "Thử thách khó nhất"
            }
        },
        maxRemovable: 200,
        minClues: 56
    },

};

export default SUDOKU_VARIANTS;