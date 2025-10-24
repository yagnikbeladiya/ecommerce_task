export const queueEmailJob = async (order) => {
    setTimeout(() => {
        console.log(`Sending confirmation email for Order #${order._id} to User ${order.userId}`);
    }, 0);
};
