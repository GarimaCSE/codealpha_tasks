
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const path = require("path");
const multer = require("multer");
const fs = require("fs");

const db = require("./database/db");

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
    session({
        secret: process.env.SESSION_SECRET || "gossip-local-demo-secret",
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: "lax",
            secure: false,
            maxAge: 24 * 60 * 60 * 1000
        }
    })
);

// Static frontend files
app.use(express.static(path.join(__dirname, "public")));

// Uploaded images
const uploadFolder = path.join(__dirname, "public", "uploads");

if (!fs.existsSync(uploadFolder)) {
    fs.mkdirSync(uploadFolder, { recursive: true });
}

app.use("/uploads", express.static(uploadFolder));

// Image upload configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadFolder);
    },
    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        cb(null, Date.now() + "-" + Math.round(Math.random() * 1e9) + extension);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!file.mimetype.startsWith("image/")) {
            return cb(new Error("Only image files are allowed."));
        }
        cb(null, true);
    }
});

// ===============================
// USER AUTHENTICATION ROUTES
// ===============================

// Register new user
app.post("/api/auth/register", async (req, res) => {
    try {
        const { username, email, password } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
            return res.status(400).json({
                message: "Username must be 3-20 characters (letters, numbers, underscore)."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Enter a valid email address."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters."
            });
        }

        const existingUser = db.prepare(
            "SELECT id FROM users WHERE username = ? OR email = ?"
        ).get(username, email);

        if (existingUser) {
            return res.status(409).json({
                message: "Username or email already exists."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = db.prepare(`
            INSERT INTO users (username, email, password_hash)
            VALUES (?, ?, ?)
        `).run(username, email, passwordHash);

        req.session.userId = result.lastInsertRowid;

        res.status(201).json({
            success: true,
            message: "Account created successfully!",
            user: {
                id: result.lastInsertRowid,
                username,
                email
            }
        });

    } catch (error) {
        console.error("Registration error:", error);
        res.status(500).json({
            message: "Registration failed."
        });
    }
});


// Login user
app.post("/api/auth/login", async (req, res) => {
    try {
        const { identifier, password } = req.body;

        if (!identifier || !password) {
            return res.status(400).json({
                message: "Username/email and password are required."
            });
        }

        const user = db.prepare(`
            SELECT * FROM users
            WHERE username = ? OR email = ?
        `).get(identifier, identifier);

        if (!user) {
            return res.status(401).json({
                message: "Invalid username/email or password."
            });
        }

        const validPassword = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!validPassword) {
            return res.status(401).json({
                message: "Invalid username/email or password."
            });
        }

        req.session.userId = user.id;

        res.json({
            success: true,
            message: "Login successful!",
            user: {
                id: user.id,
                username: user.username,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({
            message: "Login failed."
        });
    }
});


// Check logged-in user
app.get("/api/auth/me", (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    const user = db.prepare(`
        SELECT id, username, email, bio, profile_image
        FROM users WHERE id = ?
    `).get(req.session.userId);

    if (!user) {
        return res.status(401).json({
            message: "User not found."
        });
    }

    res.json({
        success: true,
        user
    });
});


// Logout user
app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                message: "Logout failed."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            success: true,
            message: "Logged out successfully."
        });
    });
});

/* ===============================
   POST AUTHENTICATION MIDDLEWARE
================================ */

function requireLogin(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    next();
}


/* ===============================
   CREATE A POST
================================ */

app.post(
    "/api/posts",
    requireLogin,
    upload.single("image"),
    (req, res) => {
        try {
            const content = (req.body.content || "").trim();
            const image = req.file
                ? "/uploads/" + req.file.filename
                : "";

            if (!content && !image) {
                return res.status(400).json({
                    message: "Write something or select an image."
                });
            }

            if (content.length > 2000) {
                return res.status(400).json({
                    message: "Post must be under 2000 characters."
                });
            }

            const result = db.prepare(`
                INSERT INTO posts (user_id, content, image)
                VALUES (?, ?, ?)
            `).run(req.session.userId, content, image);

            res.status(201).json({
                success: true,
                message: "Post published successfully!",
                postId: result.lastInsertRowid
            });

        } catch (error) {
            console.error("Create post error:", error);
            res.status(500).json({
                message: "Could not publish post."
            });
        }
    }
);


/* ===============================
   GET COMMUNITY FEED
================================ */

app.get("/api/posts", requireLogin, (req, res) => {
    try {
        const posts = db.prepare(`
            SELECT
                posts.id,
                posts.content,
                posts.image,
                posts.created_at,
                users.id AS user_id,
                users.username,
                users.profile_image,
                (SELECT COUNT(*) FROM likes
                    WHERE likes.post_id = posts.id) AS like_count,
                (SELECT COUNT(*) FROM comments
                    WHERE comments.post_id = posts.id) AS comment_count,
                EXISTS(
                    SELECT 1 FROM likes
                    WHERE likes.post_id = posts.id
                    AND likes.user_id = ?
                ) AS liked_by_me
            FROM posts
            JOIN users ON users.id = posts.user_id
            ORDER BY posts.created_at DESC
        `).all(req.session.userId);

        res.json({
            success: true,
            posts
        });

    } catch (error) {
        console.error("Feed error:", error);
        res.status(500).json({
            message: "Could not load community feed."
        });
    }
});

/* ===============================
   DELETE OWN POST
================================ */

app.delete("/api/posts/:id", requireLogin, (req, res) => {
    try {
        const postId = Number(req.params.id);

        if (!Number.isSafeInteger(postId) || postId <= 0) {
            return res.status(400).json({
                message: "Invalid post ID."
            });
        }

        // Check that the post belongs to the logged-in user
        const post = db.prepare(`
            SELECT id FROM posts
            WHERE id = ? AND user_id = ?
        `).get(postId, req.session.userId);

        if (!post) {
            return res.status(404).json({
                message: "Post not found or you cannot delete this post."
            });
        }

        // Delete related records and post together
        const deletePost = db.transaction(() => {
            db.prepare("DELETE FROM comments WHERE post_id = ?").run(postId);
            db.prepare("DELETE FROM likes WHERE post_id = ?").run(postId);
            db.prepare("DELETE FROM posts WHERE id = ? AND user_id = ?")
                .run(postId, req.session.userId);
        });

        deletePost();

        res.json({
            success: true,
            message: "Post deleted successfully!"
        });

    } catch (error) {
        console.error("Delete post error:", error);
        res.status(500).json({
            message: "Could not delete post."
        });
    }
});

/* ===============================
   LIKE / UNLIKE POSTS
================================ */

app.post("/api/posts/:id/like", requireLogin, (req, res) => {
    try {
        const postId = Number(req.params.id);

        if (!Number.isSafeInteger(postId) || postId <= 0) {
            return res.status(400).json({
                message: "Invalid post ID."
            });
        }

        const post = db.prepare(
            "SELECT id FROM posts WHERE id = ?"
        ).get(postId);

        if (!post) {
            return res.status(404).json({
                message: "Post not found."
            });
        }

        const existingLike = db.prepare(`
            SELECT user_id FROM likes
            WHERE user_id = ? AND post_id = ?
        `).get(req.session.userId, postId);

        let liked;

        if (existingLike) {
            db.prepare(`
                DELETE FROM likes
                WHERE user_id = ? AND post_id = ?
            `).run(req.session.userId, postId);

            liked = false;
        } else {
            db.prepare(`
                INSERT INTO likes (user_id, post_id)
                VALUES (?, ?)
            `).run(req.session.userId, postId);

            liked = true;
        }

        const likeCount = db.prepare(`
            SELECT COUNT(*) AS total
            FROM likes WHERE post_id = ?
        `).get(postId).total;

        res.json({
            success: true,
            liked,
            likeCount
        });

    } catch (error) {
        console.error("Like error:", error);
        res.status(500).json({
            message: "Could not update like."
        });
    }
});

/* ===============================
   ADD COMMENT TO POST
================================ */

app.post("/api/posts/:id/comments", requireLogin, (req, res) => {
    try {
        const postId = Number(req.params.id);
        const content = String(req.body.content || "").trim();

        if (!Number.isSafeInteger(postId) || postId <= 0) {
            return res.status(400).json({ message: "Invalid post ID." });
        }

        if (!content || content.length > 1000) {
            return res.status(400).json({
                message: "Comment must be between 1 and 1000 characters."
            });
        }

        const post = db.prepare(
            "SELECT id FROM posts WHERE id = ?"
        ).get(postId);

        if (!post) {
            return res.status(404).json({ message: "Post not found." });
        }

        const result = db.prepare(`
            INSERT INTO comments (post_id, user_id, content)
            VALUES (?, ?, ?)
        `).run(postId, req.session.userId, content);

        res.status(201).json({
            success: true,
            message: "Comment added successfully!",
            commentId: result.lastInsertRowid
        });

    } catch (error) {
        console.error("Comment error:", error);
        res.status(500).json({ message: "Could not add comment." });
    }
});

/* ===============================
   GET COMMENTS FOR A POST
================================ */

app.get("/api/posts/:id/comments", requireLogin, (req, res) => {
    try {
        const postId = Number(req.params.id);

        if (!Number.isSafeInteger(postId) || postId <= 0) {
            return res.status(400).json({ message: "Invalid post ID." });
        }

        const comments = db.prepare(`
            SELECT comments.id, comments.content, comments.created_at,
                   users.username
            FROM comments
            JOIN users ON comments.user_id = users.id
            WHERE comments.post_id = ?
            ORDER BY comments.created_at ASC
        `).all(postId);

        res.json({ success: true, comments });

    } catch (error) {
        console.error("Get comments error:", error);
        res.status(500).json({ message: "Could not load comments." });
    }
});

/* ===============================
   FOLLOW / UNFOLLOW USERS
================================ */

app.post("/api/users/:id/follow", requireLogin, (req, res) => {
    try {
        const targetId = Number(req.params.id);
        const currentUserId = req.session.userId;

        if (!Number.isSafeInteger(targetId) || targetId <= 0) {
            return res.status(400).json({ message: "Invalid user ID." });
        }

        if (targetId === currentUserId) {
            return res.status(400).json({
                message: "You cannot follow yourself."
            });
        }

        const user = db.prepare(
            "SELECT id FROM users WHERE id = ?"
        ).get(targetId);

        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        const existing = db.prepare(`
            SELECT follower_id FROM followers
            WHERE follower_id = ? AND following_id = ?
        `).get(currentUserId, targetId);

        let following;

        if (existing) {
            db.prepare(`
                DELETE FROM followers
                WHERE follower_id = ? AND following_id = ?
            `).run(currentUserId, targetId);

            following = false;
        } else {
            db.prepare(`
                INSERT INTO followers (follower_id, following_id)
                VALUES (?, ?)
            `).run(currentUserId, targetId);

            following = true;
        }

        res.json({
            success: true,
            following,
            message: following ? "User followed." : "User unfollowed."
        });

    } catch (error) {
        console.error("Follow error:", error);
        res.status(500).json({ message: "Could not update follow." });
    }
});

/* ===============================
   GET LOGGED-IN USER PROFILE
================================ */

app.get("/api/profile", requireLogin, (req, res) => {
    try {
        const userId = req.session.userId;

        const user = db.prepare(`
            SELECT id, username, email, bio, profile_image, created_at
            FROM users
            WHERE id = ?
        `).get(userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        const followers = db.prepare(`
            SELECT COUNT(*) AS total
            FROM followers
            WHERE following_id = ?
        `).get(userId).total;

        const following = db.prepare(`
            SELECT COUNT(*) AS total
            FROM followers
            WHERE follower_id = ?
        `).get(userId).total;

        res.json({
            success: true,
            user,
            followers,
            following
        });

    } catch (error) {
        console.error("Profile error:", error);
        res.status(500).json({
            message: "Could not load profile."
        });
    }
});

/* ===============================
   GET COMMUNITY MEMBERS
================================ */

app.get("/api/users", requireLogin, (req, res) => {
    try {
        const currentUserId = req.session.userId;

        const users = db.prepare(`
            SELECT
                users.id,
                users.username,
                users.bio,
                (
                    SELECT COUNT(*)
                    FROM followers
                    WHERE following_id = users.id
                ) AS followers_count,
                EXISTS (
                    SELECT 1
                    FROM followers
                    WHERE follower_id = ?
                    AND following_id = users.id
                ) AS is_following
            FROM users
            WHERE users.id != ?
            ORDER BY users.username ASC
        `).all(currentUserId, currentUserId);

        res.json({
            success: true,
            users
        });

    } catch (error) {
        console.error("Users list error:", error);
        res.status(500).json({
            message: "Could not load community members."
        });
    }
});

/* ===============================
   UPDATE USER PROFILE
================================ */

app.put("/api/profile", requireLogin, upload.single("profileImage"), (req, res) => {
    try {
        const bio = String(req.body.bio || "").trim();

        if (bio.length > 250) {
            return res.status(400).json({
                message: "Bio cannot exceed 250 characters."
            });
        }

        const profileImage = req.file
            ? "/uploads/" + req.file.filename
            : null;

        if (profileImage) {
            db.prepare(`
                UPDATE users
                SET bio = ?, profile_image = ?
                WHERE id = ?
            `).run(bio, profileImage, req.session.userId);
        } else {
            db.prepare(`
                UPDATE users
                SET bio = ?
                WHERE id = ?
            `).run(bio, req.session.userId);
        }

        res.json({
            success: true,
            message: "Profile updated successfully!"
        });

    } catch (error) {
        console.error("Update profile error:", error);
        res.status(500).json({
            message: "Could not update profile."
        });
    }
});

// Test route
app.get("/api/status", (req, res) => {
    res.json({
        success: true,
        message: "Gossip server is running!",
        database: "SQLite connected"
    });
});

// Start server
app.listen(PORT, () => {
    console.log("--------------------------------");
    console.log("GOSSIP SOCIAL MEDIA PLATFORM");
    console.log("--------------------------------");
    console.log(`Server running at http://localhost:${PORT}`);
    console.log("Database connected successfully!");
});
