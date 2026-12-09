const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");
require("dotenv").config();

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection
const client = new MongoClient(process.env.MONGODB_URI);

let postsCollection;

// Test route
app.get("/", (req, res) => {
    res.send("Welcome to Panchayat Backend!");
});

// Get all posts
app.get("/api/posts", async (req, res) => {
    try {
        const posts = await postsCollection
            .find()
            .sort({ _id: -1 })
            .toArray();

        res.json(posts);
    } catch (error) {
        res.status(500).json({
            message: "Error fetching posts"
        });
    }
});

// Create a new post
app.post("/api/posts", async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || text.trim() === "") {
            return res.status(400).json({
                message: "Post cannot be empty"
            });
        }

        const newPost = {
            text: text.trim(),
            likes: 0,
            comments: [],
            createdAt: new Date()
        };

        const result = await postsCollection.insertOne(newPost);

        res.status(201).json({
            message: "Post created successfully",
            post: {
                ...newPost,
                _id: result.insertedId
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Error creating post"
        });
    }
});

// Connect database and start server
async function startServer() {
    try {
        await client.connect();

        const database = client.db("panchayat");
        postsCollection = database.collection("posts");
        const count = await postsCollection.countDocuments();
console.log("Total posts in MongoDB:", count);
        console.log("MongoDB connected successfully!");
        console.log("Database name:", database.databaseName);

        app.listen(PORT, () => {
            console.log(`Panchayat server is running on port ${PORT}`);
        });

    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
    }
}

startServer();
