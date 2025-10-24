import mongoose from "mongoose";
import Cart from "../models/cartModels.js";
import Product from "../models/productModels.js";
import Order from "../models/orderModels.js";
import Payment from "../models/paymetModels.js";
import { queueEmailJob } from "../jobs/emailJob.js";

/*
 Utility: cancel unpaid orders after 15 minutes
*/
async function autoCancelOrder(orderId) {
    try {
        // Wait 15 minutes
        setTimeout(async () => {
            const order = await Order.findById(orderId);
            if (order && order.status === "PENDING_PAYMENT") {
                // revert stock
                for (let item of order.items) {
                    const product = await Product.findById(item.productId);
                    if (product) {
                        product.availableStock += item.quantity;
                        product.reservedStock -= item.quantity;
                        await product.save();
                    }
                }

                order.status = "CANCELLED";
                await order.save();
                console.log(`Order ${orderId} auto-cancelled after 15 minutes.`);
            }
        }, 15 * 60 * 1000); // 15 min in ms
    } catch (err) {
        console.error("Auto-cancel job error:", err);
    }
}

/*
 Checkout Controller
*/
export const checkout = async (req, res, next) => {
    const session = await mongoose.startSession();
    try {
        session.startTransaction();

        const cart = await Cart.findOne({ userId: req.user._id }).session(session);
        if (!cart || cart.items.length === 0) throw new Error("Cart is empty");

        let total = 0;
        const orderItems = [];

        for (let item of cart.items) {
            const product = await Product.findById(item.productId).session(session);
            if (!product) throw new Error("Product not found");
            if (product.availableStock < item.quantity)
                throw new Error(`Insufficient stock for ${product.name}`);

            // Reserve stock
            product.availableStock -= item.quantity;
            product.reservedStock += item.quantity;
            await product.save({ session });

            orderItems.push({
                productId: product._id,
                quantity: item.quantity,
                priceAtPurchase: product.price,
            });
            total += product.price * item.quantity;
        }

        const [order] = await Order.create(
            [{ userId: req.user._id, items: orderItems, totalAmount: total, status: "PENDING_PAYMENT" }],
            { session }
        );

        // Clear cart
        cart.items = [];
        await cart.save({ session });

        await session.commitTransaction();
        session.endSession();

        // Schedule auto cancel in 15 minutes
        autoCancelOrder(order._id);

        res.status(201).json({ message: "Order placed, waiting for payment", order });
    } catch (err) {
        await session.abortTransaction();
        session.endSession();
        next(err);
    }
};

/*
 Pay Order Controller
*/
export const payOrder = async (req, res, next) => {
    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        const order = await Order.findById(req.params.id).session(session);
        if (!order) throw new Error("Order not found");
        if (order.status !== "PENDING_PAYMENT") throw new Error("Cannot pay this order");

        const paymentSuccess = req.body.paymentStatus === "SUCCESS"; // simulate payment status

        const [payment] = await Payment.create(
            [
                {
                    orderId: order._id,
                    transactionId: `TXN-${Date.now()}`,
                    amount: order.totalAmount,
                    status: paymentSuccess ? "SUCCESS" : "FAILED",
                },
            ],
            { session }
        );

        if (paymentSuccess) {
            // Payment success
            order.status = "PAID";
            await order.save({ session });

            // Deduct reserved stock (final)
            for (let item of order.items) {
                const product = await Product.findById(item.productId).session(session);
                if (product) {
                    product.reservedStock -= item.quantity;
                    await product.save({ session });
                }
            }

            await session.commitTransaction();
            session.endSession();

            queueEmailJob(order);
            res.json({ message: "Payment successful", order, payment });
        } else {
            // Payment failed: revert stock + cancel order
            order.status = "CANCELLED";

            for (let item of order.items) {
                const product = await Product.findById(item.productId).session(session);
                if (product) {
                    product.availableStock += item.quantity;
                    product.reservedStock -= item.quantity;
                    await product.save({ session });
                }
            }

            await order.save({ session });
            await session.commitTransaction();
            session.endSession();

            res.status(400).json({ message: "Payment failed, order cancelled", order });
        }
    } catch (err) {
        await session.abortTransaction();
        session.endSession();
        next(err);
    }
};

/*
 Get Orders
*/
export const getOrders = async (req, res, next) => {
    try {
        const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
        res.json(orders);
    } catch (err) {
        next(err);
    }
};

/*
 Get Single Order
*/
export const getOrder = async (req, res, next) => {
    try {
        const order = await Order.findOne({ _id: req.params.id, userId: req.user._id });
        if (!order) return res.status(404).json({ message: "Order not found" });
        res.json(order);
    } catch (err) {
        next(err);
    }
};
