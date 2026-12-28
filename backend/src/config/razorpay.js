import Razorpay from "razorpay";


export const isRazorpayConfigured =
    Boolean(process.env.RAZORPAY_KEY_ID) &&
    Boolean(process.env.RAZORPAY_KEY_SECRET);

let razorpayInstance = null;

if (isRazorpayConfigured) {
    razorpayInstance = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
    });
}

export default razorpayInstance;
