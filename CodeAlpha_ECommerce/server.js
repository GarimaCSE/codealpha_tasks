
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

require("dotenv").config({
    path: path.join(__dirname, ".env")
});

const app = express();

app.use(cors());
app.use(express.json());

const ordersFile = path.join(__dirname, "orders.json");
// Customer database
const customersFile = path.join(__dirname, "customers.json");

if (!fs.existsSync(customersFile)) {
    fs.writeFileSync(customersFile, JSON.stringify([], null, 2));
}

// Temporary OTP storage for demo
const customerOtps = new Map();
// Temporary OTP storage for password reset
const customerResetOtps = new Map();
if (!fs.existsSync(ordersFile)) {
    fs.writeFileSync(ordersFile, JSON.stringify([]));
}

// Admin authentication settings
const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
console.log("Admin username loaded:", Boolean(ADMIN_USERNAME));
console.log("Admin password loaded:", Boolean(ADMIN_PASSWORD));
console.log("Session secret loaded:", Boolean(SESSION_SECRET));

if (!ADMIN_USERNAME || !ADMIN_PASSWORD || !SESSION_SECRET) {
    throw new Error("Please configure ADMIN_USERNAME, ADMIN_PASSWORD and SESSION_SECRET in .env");
}

// Create signed login token
function createToken(role, customerId = "") {
    const timestamp = Date.now().toString();
    const payload = role + "." + timestamp + "." + customerId;

    const signature = crypto
        .createHmac("sha256", SESSION_SECRET)
        .update(payload)
        .digest("hex");

    return payload + "." + signature;
}

// Verify login token
function verifyToken(token, role) {
    if (!token) return false;

    const parts = token.split(".");
    if (parts.length !== 4) return false;

    const [tokenRole, timestamp, customerId, signature] = parts;

    if (
        tokenRole !== role ||
        !/^\d+$/.test(timestamp) ||
        (role === "customer" && !customerId)
    ) {
        return false;
    }

    const age = Date.now() - Number(timestamp);

    if (age < 0 || age > 8 * 60 * 60 * 1000) {
        return false;
    }

    const payload = tokenRole + "." + timestamp + "." + customerId;

    const expected = crypto
        .createHmac("sha256", SESSION_SECRET)
        .update(payload)
        .digest("hex");

    const actualBuffer = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expected, "hex");

    return actualBuffer.length === expectedBuffer.length &&
        crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

// Read admin cookie
function getAdminToken(req) {
    const cookies = req.headers.cookie || "";

    const adminCookie = cookies
        .split(";")
        .map(item => item.trim())
        .find(item => item.startsWith("admin_token="));

    return adminCookie
        ? decodeURIComponent(adminCookie.substring("admin_token=".length))
        : null;
}

// Protect admin routes and APIs
function requireAdmin(req, res, next) {
    if (verifyToken(getAdminToken(req), "admin")) {
        return next();
    }

    if (req.path.startsWith("/api/")) {
        return res.status(401).json({
            message: "Please login as admin first."
        });
    }

    res.redirect("/login.html");
}
// Read a specific cookie
function getCookie(req, cookieName) {
    const cookies = req.headers.cookie || "";

    const cookie = cookies
        .split(";")
        .map(item => item.trim())
        .find(item => item.startsWith(cookieName + "="));

    return cookie
        ? decodeURIComponent(cookie.substring(cookieName.length + 1))
        : null;
}

// Save customer password securely
function hashCustomerPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");

    const hash = crypto.scryptSync(password, salt, 64).toString("hex");

    return { salt, hash };
}

// Verify customer password
function verifyCustomerPassword(password, salt, storedHash) {
    const hash = crypto.scryptSync(password, salt, 64);
    const storedBuffer = Buffer.from(storedHash, "hex");

    return storedBuffer.length === hash.length &&
        crypto.timingSafeEqual(hash, storedBuffer);
}

// Create customer login session
function createCustomerSession(res, customerId) {
    const token = createToken("customer", customerId);

    res.append(
        "Set-Cookie",
        `customer_token=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`
    );
}

// Protect customer pages and APIs
function requireCustomer(req, res, next) {
    const token = getCookie(req, "customer_token");

    if (verifyToken(token, "customer")) {
        return next();
    }

    if (req.path.startsWith("/api/")) {
        return res.status(401).json({
            message: "Please login as a customer first."
        });
    }

    res.redirect("/customer-login.html");
}

// Admin login API
app.post("/api/admin/login", (req, res) => {
const { username, password } = req.body;

console.log("Username matches:", username === ADMIN_USERNAME);
console.log("Password matches:", password === ADMIN_PASSWORD);
console.log("Username length:", username?.length);
console.log("Configured username length:", ADMIN_USERNAME.length);
console.log("Password length:", password?.length);
console.log("Configured password length:", ADMIN_PASSWORD.length);

if (
    username !== ADMIN_USERNAME ||
    password !== ADMIN_PASSWORD
) 
    {
        return res.status(401).json({
            message: "Invalid username or password."
        });
    }

    const token = createToken("admin");

    res.append(
        "Set-Cookie",
        `admin_token=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`
    );

    res.json({
        message: "Login successful!"
    });
});

// Admin logout API

app.post("/api/admin/logout", (req, res) => {
    res.clearCookie("admin_token", {
        httpOnly: true,
        sameSite: "strict",
        path: "/"
    });

    res.json({
        message: "Logged out successfully."
    });
});


// Protect admin dashboard
app.get("/admin.html", requireAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, "public", "admin.html"));
});
// Customer registration
app.post("/api/customer/register", (req, res) => {
    const { name, phone, password } = req.body;

    if (!name || !phone || !password) {
        return res.status(400).json({
            message: "Please fill all required fields."
        });
    }

    if (!/^[0-9]{10}$/.test(phone)) {
        return res.status(400).json({
            message: "Enter a valid 10-digit mobile number."
        });
    }

    if (password.length < 8) {
        return res.status(400).json({
            message: "Password must be at least 8 characters."
        });
    }

    const customers = JSON.parse(
        fs.readFileSync(customersFile, "utf8")
    );

    const existingCustomer = customers.find(
        customer => customer.phone === phone
    );

    if (existingCustomer) {
        return res.status(409).json({
            message: "This mobile number is already registered."
        });
    }

    const passwordData = hashCustomerPassword(password);

    const newCustomer = {
        customerId: "CUS" + Date.now(),
        name,
        phone,
        passwordSalt: passwordData.salt,
        passwordHash: passwordData.hash,
        createdAt: new Date().toISOString()
    };

    customers.push(newCustomer);

    fs.writeFileSync(
        customersFile,
        JSON.stringify(customers, null, 2)
    );

    res.status(201).json({
        message: "Registration successful. Please login."
    });
});

// Customer login with mobile number and password
app.post("/api/customer/login/password", (req, res) => {
    const { phone, password } = req.body;

    if (!phone || !password) {
        return res.status(400).json({
            message: "Enter mobile number and password."
        });
    }

    const customers = JSON.parse(
        fs.readFileSync(customersFile, "utf8")
    );

    const customer = customers.find(
        item => item.phone === phone
    );

    if (
        !customer ||
        !verifyCustomerPassword(
            password,
            customer.passwordSalt,
            customer.passwordHash
        )
    ) {
        return res.status(401).json({
            message: "Invalid mobile number or password."
        });
    }

    createCustomerSession(res, customer.customerId);

    res.json({
        message: "Customer login successful."
    });
});

// Request demo OTP
app.post("/api/customer/login/otp/request", (req, res) => {
    const { phone } = req.body;

    if (!/^[0-9]{10}$/.test(phone || "")) {
        return res.status(400).json({
            message: "Enter a valid 10-digit mobile number."
        });
    }

    const customers = JSON.parse(
        fs.readFileSync(customersFile, "utf8")
    );

    const customer = customers.find(
        item => item.phone === phone
    );

    if (!customer) {
        return res.status(404).json({
            message: "Mobile number is not registered."
        });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    customerOtps.set(phone, {
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000
    });

    // Demo only: OTP appears in the server terminal
    console.log(`Demo OTP for ${phone}: ${otp}`);

    res.json({
        message: "Demo OTP generated. Check the server terminal."
    });
});

// Verify demo OTP
app.post("/api/customer/login/otp/verify", (req, res) => {
    const { phone, otp } = req.body;

    const savedOtp = customerOtps.get(phone);

    if (
        !savedOtp ||
        savedOtp.expiresAt < Date.now() ||
        savedOtp.otp !== String(otp)
    ) {
        return res.status(400).json({
            message: "Invalid or expired OTP."
        });
    }

customerOtps.delete(phone);

const customers = JSON.parse(
    fs.readFileSync(customersFile, "utf8")
);

const customer = customers.find(
    item => item.phone === phone
);

if (!customer) {
    return res.status(404).json({
        message: "Customer account not found."
    });
}

createCustomerSession(res, customer.customerId);

    res.json({
        message: "OTP verified. Login successful."
    });
});
// Request OTP for password reset
app.post("/api/customer/password/reset/request", (req, res) => {
    const { phone } = req.body;

    if (!/^[0-9]{10}$/.test(phone || "")) {
        return res.status(400).json({
            message: "Enter a valid 10-digit mobile number."
        });
    }

    const customers = JSON.parse(
        fs.readFileSync(customersFile, "utf8")
    );

    const customer = customers.find(
        item => item.phone === phone
    );

    if (!customer) {
        return res.status(404).json({
            message: "Mobile number is not registered."
        });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    customerResetOtps.set(phone, {
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000
    });

    console.log(`Password Reset Demo OTP for ${phone}: ${otp}`);

    res.json({
        message: "Reset OTP generated. Check the server terminal."
    });
});


// Verify OTP and reset customer password
app.post("/api/customer/password/reset", (req, res) => {
    const { phone, otp, newPassword } = req.body;

    if (!/^[0-9]{10}$/.test(phone || "")) {
        return res.status(400).json({
            message: "Enter a valid mobile number."
        });
    }

    if (!/^[0-9]{6}$/.test(String(otp || ""))) {
        return res.status(400).json({
            message: "Enter a valid 6-digit OTP."
        });
    }

    if (typeof newPassword !== "string" || newPassword.length < 8) {
        return res.status(400).json({
            message: "Password must be at least 8 characters."
        });
    }

    const savedOtp = customerResetOtps.get(phone);

    if (
        !savedOtp ||
        savedOtp.expiresAt < Date.now() ||
        savedOtp.otp !== String(otp)
    ) {
        return res.status(400).json({
            message: "Invalid or expired OTP."
        });
    }

    const customers = JSON.parse(
        fs.readFileSync(customersFile, "utf8")
    );

    const customer = customers.find(
        item => item.phone === phone
    );

    if (!customer) {
        customerResetOtps.delete(phone);

        return res.status(404).json({
            message: "Customer account not found."
        });
    }

    const passwordData = hashCustomerPassword(newPassword);

    customer.passwordSalt = passwordData.salt;
    customer.passwordHash = passwordData.hash;

    fs.writeFileSync(
        customersFile,
        JSON.stringify(customers, null, 2)
    );

    customerResetOtps.delete(phone);

    res.json({
        message: "Password reset successful. Please login with your new password."
    });
});
// Check customer session
// Get logged-in customer profile
app.get("/api/customer/me", requireCustomer, (req, res) => {
    const token = getCookie(req, "customer_token");
    const parts = token.split(".");
    const customerId = parts[2];

    const customers = JSON.parse(
        fs.readFileSync(customersFile, "utf8")
    );

    const customer = customers.find(
        item => item.customerId === customerId
    );

    if (!customer) {
        return res.status(404).json({
            message: "Customer account not found."
        });
    }

    res.json({
        loggedIn: true,
        customer: {
            customerId: customer.customerId,
            name: customer.name,
            phone: customer.phone
        }
    });
});

// Customer logout
app.post("/api/customer/logout", (req, res) => {
    res.clearCookie("customer_token", {
        httpOnly: true,
        sameSite: "strict",
        path: "/"
    });

    res.json({
        message: "Customer logged out successfully."
    });
});
// Create customer order
app.post("/api/orders", requireCustomer, (req, res) => {
    const {
    name,
    email,
    phone,
    address,
    items,
    total,
    paymentMethod,
    paymentStatus
} = req.body;
    const customerToken = getCookie(req, "customer_token");
const customerId = customerToken.split(".")[2];

    if (
    !name || !email || !phone || !address ||
    !Array.isArray(items) || items.length === 0 ||
    !["COD", "DEMO_UPI"].includes(paymentMethod) ||
    (paymentMethod === "COD" && paymentStatus !== "Pending") ||
    (paymentMethod === "DEMO_UPI" && paymentStatus !== "Demo Paid")
) {
    return res.status(400).json({
        message: "Please provide valid order and payment details."
    });
}

    const orders = JSON.parse(fs.readFileSync(ordersFile, "utf8"));

    const newOrder = {
        orderId: "FS" + Date.now(),
        customerId,
        name,
        email,
        phone,
        address,
        items,
        total,
        paymentMethod,
        paymentStatus,
        date: new Date().toISOString(),
        status: "Pending"
    };

    orders.push(newOrder);

    fs.writeFileSync(
        ordersFile,
        JSON.stringify(orders, null, 2)
    );

    res.status(201).json({
        message: "Order saved successfully!",
        orderId: newOrder.orderId
    });
});
// Get orders of logged-in customer only
app.get("/api/customer/orders", requireCustomer, (req, res) => {
    const token = getCookie(req, "customer_token");
    const customerId = token.split(".")[2];

    const orders = JSON.parse(
        fs.readFileSync(ordersFile, "utf8")
    );

    const customerOrders = orders.filter(
        order => order.customerId === customerId
    );

    res.json(customerOrders);
});
// Get all orders - Admin only
app.get("/api/orders", requireAdmin, (req, res) => {
    const orders = JSON.parse(fs.readFileSync(ordersFile, "utf8"));
    res.json(orders);
});

// Update order status - Admin only
app.put("/api/orders/:orderId", requireAdmin, (req, res) => {
    const { status } = req.body;

    const allowedStatuses = [
        "Pending",
        "Processing",
        "Delivered",
        "Cancelled"
    ];

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            message: "Invalid order status"
        });
    }

    const orders = JSON.parse(fs.readFileSync(ordersFile, "utf8"));

    const order = orders.find(
        item => item.orderId === req.params.orderId
    );

    if (!order) {
        return res.status(404).json({
            message: "Order not found"
        });
    }

    order.status = status;

    fs.writeFileSync(
        ordersFile,
        JSON.stringify(orders, null, 2)
    );

    res.json({
        message: "Order status updated successfully!"
    });
});
// Protect customer store pages
app.get("/", requireCustomer, (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/index.html", requireCustomer, (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/checkout.html", requireCustomer, (req, res) => {
    res.sendFile(path.join(__dirname, "public", "checkout.html"));
});
app.get("/orders.html", requireCustomer, (req, res) => {
    res.sendFile(path.join(__dirname, "public", "orders.html"));
});
// Serve frontend files AFTER protected routes
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
