import Cart from "../models/cartModels.js";
import Product from "../models/productModels.js";
import Joi from "joi";

const cartItemSchema = Joi.object({
    productId: Joi.string().required(),
    quantity: Joi.number().integer().min(1).required()
});

export const getCart = async (req, res, next) => {
    try {
        const cart = await Cart.findOne({ userId: req.user._id }).populate("items.productId");
        res.json(cart || { items: [] });
    } catch (err) { next(err); }
};


export const addToCart = async (req, res, next) => {
    try {
        const { error } = cartItemSchema.validate(req.body);
        if (error) return res.status(400).json({ message: error.details[0].message });

        const { productId, quantity } = req.body;
        const product = await Product.findById(productId);
        if (!product) return res.status(404).json({ message: "Product not found" });

        // ✅ Stock validation
        if (quantity > product.availableStock) {
            return res.status(400).json({ message: `Only ${product.availableStock} items in stock` });
        }

        let cart = await Cart.findOne({ userId: req.user._id });
        if (!cart) cart = await Cart.create({ userId: req.user._id, items: [] });

        const itemIndex = cart.items.findIndex(i => i.productId.toString() === productId);
        const totalQty = itemIndex > -1 ? cart.items[itemIndex].quantity + quantity : quantity;

        // ✅ Check combined quantity doesn’t exceed stock
        if (totalQty > product.availableStock) {
            return res.status(400).json({ message: `Not enough stock. Only ${product.availableStock} available.` });
        }

        if (itemIndex > -1) cart.items[itemIndex].quantity += quantity;
        else cart.items.push({ productId, quantity });

        await cart.save();
        await cart.populate("items.productId", "name price availableStock"); // optional: return product info

        res.json(cart);
    } catch (err) { next(err); }
};


export const removeFromCart = async (req, res, next) => {
    try {
        const { id } = req.params; // this is cart item _id
        const cart = await Cart.findOne({ userId: req.user._id });
        if (!cart) return res.status(404).json({ message: "Cart not found" });

        const beforeCount = cart.items.length;

        cart.items = cart.items.filter(i => i._id.toString() !== id);

        const afterCount = cart.items.length;
        if (beforeCount === afterCount) {
            return res.status(404).json({ message: "Cart item not found" });
        }

        await cart.save();

        await cart.populate("items.productId");

        res.json(cart);
    } catch (err) { next(err); }
};
