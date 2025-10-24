import User from "../models/userModels.js";
import jwt from "jsonwebtoken";
import Joi from "joi";

// JWT helper
const generateToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "1d" });

// Validation schemas
const registerSchema = Joi.object({
    name: Joi.string().required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required()
});

const loginSchema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
});

export const createDefaultAdmin = async () => {
    try {
        const email = "admin@ecommerce.com";
        const existing = await User.findOne({ email });
        if (existing) return console.log("Default admin already exists");

        const admin = new User({
            name: "Admin",
            email,
            password: "admin123",
            role: "ADMIN"
        });

        await admin.save();
        console.log(` Default admin created: ${admin.email} / password: admin123 / role: ${admin.role}`);
    } catch (err) {
        console.error("Error creating default admin:", err);
    }
};


export const register = async (req, res, next) => {
    try {
        const { error } = registerSchema.validate(req.body);
        if (error) return res.status(400).json({ message: error.details[0].message });

        const { name, email, password } = req.body;
        const exists = await User.findOne({ email });
        if (exists) return res.status(400).json({ message: "Email already registered" });

        const user = await User.create({ name, email, password });
        res.status(201).json({ user: { _id: user._id, name: user.name, email: user.email }, token: generateToken(user._id) });
    } catch (err) { next(err); }
};

export const login = async (req, res, next) => {
    try {
        const { error } = loginSchema.validate(req.body);
        if (error) return res.status(400).json({ message: error.details[0].message });

        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: "Invalid credentials" });

        const match = await user.comparePassword(password);
        if (!match) return res.status(400).json({ message: "Invalid credentials" });

        res.json({ user: { _id: user._id, name: user.name, email: user.email,role:user.role }, token: generateToken(user._id) });
    } catch (err) { next(err); }
};
