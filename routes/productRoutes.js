import express from "express";
import { protect, admin } from "../middlewares/authMiddlewares.js";
import { addProduct, getProducts, updateProduct, deleteProduct } from "../Controllers/productController.js";

const router = express.Router();
router.get("/", getProducts);
router.post("/", protect, admin, addProduct);
router.put("/:id", protect, admin, updateProduct);
router.delete("/:id", protect, admin, deleteProduct);

export default router;
