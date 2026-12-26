import Game from "../models/game.js"
import { inVietnamese } from "../shared/gameText.js"

const gameController = {
    updateNewGame: async (req, res) => {
        try {
            return res.status(200).json({ message: "ok" });
        } catch (error) {
            console.error('[game]', error.message);
            return res.status(500).json({ message: "Không cập nhật được game" });
        }
    },

    loadGame: async (req, res) => {
        try {
            const games = (await Game.find().lean()).map(inVietnamese);

            return res.status(200).json({ message: "Đã tải danh sách game", games });
        } catch (error) {
            console.error('[game]', error.message);
            return res.status(500).json({ message: "Không tải được danh sách game" });
        }
    },
    //not use
    upload: async (req, res) => {
        try {
            const { games } = req.body;
            if (!games) return res.status(400).json({ message: "Thiếu dữ liệu" });

            for (let i = 0; i < games.length; i++) {
                const { name, description, source, category, tags, route } = games[i];
                await Game.create({ name, description, source, category, tags, route });
            }

            return res.status(200).json({ message: "Đã cập nhật" });
        } catch (error) {
            console.error('[game]', error.message);
            return res.status(500).json({ message: "Không cập nhật được" });
        }
    }
}

export default gameController