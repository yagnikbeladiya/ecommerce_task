import express from "express";
import { protect, admin } from "../middlewares/authMiddlewares.js";
import { getAllOrders, updateOrderStatus } from "../Controllers/adminController.js";

const router = express.Router();
router.get("/orders", protect, admin, getAllOrders);
router.patch("/orders/:id/status", protect, admin, updateOrderStatus);

export default router;
