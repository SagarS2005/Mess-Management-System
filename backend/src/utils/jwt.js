import jwt from "jsonwebtoken";

// Fail at startup instead of silently signing tokens with a guessable fallback secret.
const ACCESS_SECRET = process.env.JWT_SECRET;
if (!ACCESS_SECRET || ACCESS_SECRET.length < 16) {
    throw new Error("JWT_SECRET is missing or shorter than 16 characters. Set it in .env");
}
// QR passes use their own secret and their own `typ`, so a QR token can never act as a login token.
const QR_SECRET = process.env.QR_JWT_SECRET || `${ACCESS_SECRET}::meal-qr`;

const ISSUER = "smart-mess";
const ALGORITHMS = ["HS256"];

export const signAccessToken = (user) =>
    jwt.sign({ id: user.id, typ: "access" }, ACCESS_SECRET, {
        expiresIn: process.env.JWT_EXPIRY || "7d",
        issuer: ISSUER,
        algorithm: "HS256"
    });

export const verifyAccessToken = (token) => {
    const payload = jwt.verify(token, ACCESS_SECRET, { issuer: ISSUER, algorithms: ALGORITHMS });
    if (payload.typ !== "access" || payload.id === undefined || payload.id === null) {
        throw new jwt.JsonWebTokenError("invalid token type");
    }
    return payload;
};

export const signQrToken = (payload) =>
    jwt.sign({ ...payload, typ: "meal-qr" }, QR_SECRET, {
        expiresIn: "30m",
        issuer: ISSUER,
        algorithm: "HS256"
    });

export const verifyQrToken = (token) => {
    const payload = jwt.verify(token, QR_SECRET, { issuer: ISSUER, algorithms: ALGORITHMS });
    if (payload.typ !== "meal-qr") {
        throw new jwt.JsonWebTokenError("invalid token type");
    }
    return payload;
};
