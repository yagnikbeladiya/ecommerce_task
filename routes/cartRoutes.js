import express from "express";
import { protect } from "../middlewares/authMiddlewares.js";
import { getCart, addToCart, removeFromCart } from "../Controllers/cartController.js";

const router = express.Router();
router.get("/", protect, getCart);
router.post("/items", protect, addToCart);
router.delete("/items/:id", protect, removeFromCart);
export default router;
