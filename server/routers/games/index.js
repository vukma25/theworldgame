import express from "express";
import gameController from "../../controllers/gameController.js";

const router = express.Router();
const { loadGame } = gameController

router.get("/info", loadGame);

export default router;