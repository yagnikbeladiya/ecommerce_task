import Order from "../models/orderModels.js";

export const getAllOrders = async (req, res, next) => {
    try {
        let { page = 1, limit = 10, status } = req.query;
        page = parseInt(page); limit = parseInt(limit);

        const filter = status ? { status } : {};
        const orders = await Order.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const total = await Order.countDocuments(filter);
        res.json({ page, limit, total, orders });
    } catch (err) { next(err); }
};

export const updateOrderStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        if (!["SHIPPED","DELIVERED","CANCELLED"].includes(status))
            return res.status(400).json({ message: "Invalid status" });

        const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
        if (!order) return res.status(404).json({ message: "Order not found" });

        res.json(order);
    } catch (err) { next(err); }
};
