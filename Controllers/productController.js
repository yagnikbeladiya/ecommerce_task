import Product from "../models/productModels.js";
import Joi from "joi";

const productSchema = Joi.object({
    name: Joi.string().required(),
    price: Joi.number().positive().required(),
    description: Joi.string().allow(""),
    availableStock: Joi.number().integer().min(0).required()
});

const productUpdateSchema = Joi.object({
    name: Joi.string(),
    price: Joi.number().positive(),
    description: Joi.string().allow(""),
    availableStock: Joi.number().integer().min(0)
}).min(1); // At least 1 field required


export const addProduct = async (req, res, next) => {
    try {
        const { error } = productSchema.validate(req.body);
        if (error) return res.status(400).json({ message: error.details[0].message });

        const product = await Product.create(req.body);
        res.status(201).json(product);
    } catch (err) { next(err); }
};

export const updateProduct = async (req, res, next) => {
    try {
       
      const product = await Product.findByIdAndUpdate(
            req.params.id,
            { $set: req.body },       
            { new: true, runValidators: true }
        );

        if (!product) return res.status(404).json({ message: "Product not found" });

        res.json(product);
    } catch (err) {
        console.error(err);  
        next(err);
    }
};


export const deleteProduct = async (req, res, next) => {
    try {
        const product = await Product.findByIdAndDelete(req.params.id);
        if (!product) return res.status(404).json({ message: "Product not found" });
        res.json({ message: "Product deleted" });
    } catch (err) { next(err); }
};

export const getProducts = async (req, res, next) => {
    try {
        let { page = 1, limit = 10, sortBy = "name", order = "asc", name, minPrice, maxPrice } = req.query;
        page = parseInt(page); limit = parseInt(limit);

        // Build filter
        const filter = {};
        if (name) filter.name = new RegExp(name, "i");
        if (minPrice) filter.price = { ...filter.price, $gte: parseFloat(minPrice) };
        if (maxPrice) filter.price = { ...filter.price, $lte: parseFloat(maxPrice) };

        const products = await Product.find(filter)
            .sort({ [sortBy]: order === "asc" ? 1 : -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const total = await Product.countDocuments(filter);
        res.json({ page, limit, total, products });
    } catch (err) { next(err); }
};