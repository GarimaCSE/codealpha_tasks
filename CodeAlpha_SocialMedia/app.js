
// ===============================
//Gossip  AUTHENTICATION
// ===============================

// Registration Form
const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const username = document.getElementById("username").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        const message = document.getElementById("registerMessage");
        const button = registerForm.querySelector("button");

        message.textContent = "";
        message.classList.remove("success");
        button.disabled = true;
        button.textContent = "Creating Account...";

        try {
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username,
                    email,
                    password
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Registration failed.");
            }

            message.textContent = "Account created successfully! Redirecting...";
            message.classList.add("success");

            registerForm.reset();

            setTimeout(() => {
                window.location.href = "index.html";
            }, 1200);

        } catch (error) {
            message.textContent = error.message;
        } finally {
            button.disabled = false;
            button.textContent = "Create Account";
        }
    });
}


// Login Form
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const identifier = document.getElementById("identifier").value.trim();
        const password = document.getElementById("loginPassword").value;

        const message = document.getElementById("loginMessage");
        const button = loginForm.querySelector("button");

        message.textContent = "";
        message.classList.remove("success");
        button.disabled = true;
        button.textContent = "Logging in...";

        try {
            const response = await fetch("/api/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    identifier,
                    password
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Login failed.");
            }

            message.textContent = "Login successful! Redirecting...";
            message.classList.add("success");

            loginForm.reset();

            setTimeout(() => {
                window.location.href = "index.html";
            }, 1000);

        } catch (error) {
            message.textContent = error.message;
        } finally {
            button.disabled = false;
            button.textContent = "Login";
        }
    });
}

/* ===============================
   Gossip  POSTS SYSTEM
================================ */

// Load community posts
async function loadPosts() {
    const feed = document.getElementById("postsFeed");

    if (!feed) return;

    try {
        const response = await fetch("/api/posts");
        const result = await response.json();

        if (response.status === 401) {
            window.location.href = "login.html";
            return;
        }

        if (!response.ok) {
            throw new Error(result.message || "Could not load posts.");
        }

        feed.replaceChildren();

        if (result.posts.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.textContent = "No posts yet. Be the first to share!";
            feed.appendChild(emptyMessage);
            return;
        }


result.posts.forEach(post => {
    const card = document.createElement("article");
    card.className = "post-card";

    const heading = document.createElement("h3");
    heading.textContent = "👤 " + post.username;

    const date = document.createElement("small");
    date.textContent = new Date(post.created_at).toLocaleString();

    const content = document.createElement("p");
    content.textContent = post.content;

    card.append(heading, date, content);

    if (post.image) {
        const image = document.createElement("img");
        image.src = post.image;
        image.alt = "Post image";
        image.className = "post-image";
        card.appendChild(image);
    }

    // Post statistics
    const stats = document.createElement("p");
    stats.className = "post-stats";

    const likeCount = document.createElement("span");
    likeCount.textContent = post.like_count + " Likes";

    const commentCount = document.createElement("span");
    commentCount.textContent = post.comment_count + " Comments";

    stats.append(likeCount, document.createTextNode(" | "), commentCount);
    card.appendChild(stats);

// Delete post button
const deleteButton = document.createElement("button");
deleteButton.textContent = "🗑️ Delete Post";
deleteButton.className = "delete-post-btn";

deleteButton.addEventListener("click", async () => {
    const confirmed = confirm("Are you sure you want to delete this post?");

    if (!confirmed) return;

    try {
        const response = await fetch(`/api/posts/${post.id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Could not delete post.");
        }

        await loadPosts();

    } catch (error) {
        alert(error.message);
    }
});

card.appendChild(deleteButton);


    // Like / Unlike button
    const likeButton = document.createElement("button");
    likeButton.className = "like-btn";
    likeButton.textContent = post.liked_by_me ? "Unlike ❤️" : "Like 🤍";

    likeButton.addEventListener("click", async () => {
        likeButton.disabled = true;

        try {
            const response = await fetch(`/api/posts/${post.id}/like`, {
                method: "POST"
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Could not update like.");
            }

            likeCount.textContent = result.likeCount + " Likes";
            likeButton.textContent = result.liked ? "Unlike ❤️" : "Like 🤍";

        } catch (error) {
            alert(error.message);
        } finally {
            likeButton.disabled = false;
        }
    });

    card.appendChild(likeButton);

    // Comments section
    const commentsSection = document.createElement("div");
    commentsSection.className = "comments-section";

    const commentsHeading = document.createElement("h4");
    commentsHeading.textContent = "Comments";
    commentsSection.appendChild(commentsHeading);

    const commentsList = document.createElement("div");
    commentsList.className = "comments-list";
    commentsSection.appendChild(commentsList);

    // Load existing comments
    async function loadComments() {
        try {
            const response = await fetch(`/api/posts/${post.id}/comments`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Could not load comments.");
            }

            commentsList.replaceChildren();

            if (data.comments.length === 0) {
                const empty = document.createElement("p");
                empty.textContent = "No comments yet.";
                commentsList.appendChild(empty);
            }

            data.comments.forEach(comment => {
                const item = document.createElement("p");
                item.className = "comment-item";

                const username = document.createElement("strong");
                username.textContent = comment.username + ": ";

                const message = document.createElement("span");
                message.textContent = comment.content;

                item.append(username, message);
                commentsList.appendChild(item);
            });

        } catch (error) {
            commentsList.textContent = error.message;
        }
    }

    // Comment form
    const commentForm = document.createElement("form");
    commentForm.className = "comment-form";

    const commentInput = document.createElement("input");
    commentInput.type = "text";
    commentInput.placeholder = "Write a comment...";
    commentInput.maxLength = 1000;
    commentInput.required = true;

    const commentButton = document.createElement("button");
    commentButton.type = "submit";
    commentButton.textContent = "Comment";

    commentForm.append(commentInput, commentButton);

    commentForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const commentText = commentInput.value.trim();

        if (!commentText) return;

        commentButton.disabled = true;

        try {
            const response = await fetch(`/api/posts/${post.id}/comments`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ content: commentText })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Could not add comment.");
            }

            commentInput.value = "";
            await loadComments();

        } catch (error) {
            alert(error.message);
        } finally {
            commentButton.disabled = false;
        }
    });

    commentsSection.appendChild(commentForm);
    card.appendChild(commentsSection);

    loadComments();

    feed.appendChild(card);
});


    } catch (error) {
        feed.textContent = error.message;
    }
}


// Publish a new post
const postForm = document.getElementById("postForm");

if (postForm) {
    postForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const content = document.getElementById("postContent").value.trim();
        const imageFile = document.getElementById("postImage").files[0];
        const button = postForm.querySelector("button");

        if (!content && !imageFile) {
            alert("Please write something or select an image.");
            return;
        }

        if (imageFile && !imageFile.type.startsWith("image/")) {
            alert("Please select a valid image.");
            return;
        }

        const formData = new FormData();
        formData.append("content", content);

        if (imageFile) {
            formData.append("image", imageFile);
        }

        button.disabled = true;
        button.textContent = "Publishing...";

        try {
            const response = await fetch("/api/posts", {
                method: "POST",
                body: formData
            });

            const result = await response.json();

            if (response.status === 401) {
                window.location.href = "login.html";
                return;
            }

            if (!response.ok) {
                throw new Error(result.message || "Post failed.");
            }

            postForm.reset();
            await loadPosts();
            alert("Post published successfully!");

        } catch (error) {
            alert(error.message);
        } finally {
            button.disabled = false;
            button.textContent = "Publish Post";
        }
    });

    loadPosts();
}

// Load logged-in user's profile
async function loadProfile() {
    const usernameElement = document.getElementById("profileUsername");

    // Run only on profile.html
    if (!usernameElement) return;

    try {
        const response = await fetch("/api/profile");
        const result = await response.json();

        if (response.status === 401) {
            window.location.href = "login.html";
            return;
        }

        if (!response.ok) {
            throw new Error(result.message || "Could not load profile.");
        }

        const user = result.user;
        const avatar = document.getElementById("profileAvatar");

if (user.profile_image) {
    avatar.src = user.profile_image;
} else {
    avatar.src = "https://placehold.co/150x150?text=User";
}

        usernameElement.textContent = user.username;
        document.getElementById("profileEmail").textContent = user.email;
        document.getElementById("profileBio").textContent =
            user.bio || "No bio added yet.";
            document.getElementById("editBio").value = user.bio || "";

        document.getElementById("followersCount").textContent =
            result.followers;

        document.getElementById("followingCount").textContent =
            result.following;

    } catch (error) {
        usernameElement.textContent = error.message;
    }
}

loadProfile();

// Load community members
async function loadCommunityMembers() {
    const container = document.getElementById("communityMembers");

    if (!container) return;

    try {
        const response = await fetch("/api/users");
        const result = await response.json();

        if (response.status === 401) {
            window.location.href = "login.html";
            return;
        }

        if (!response.ok) {
            throw new Error(result.message || "Could not load members.");
        }

        container.replaceChildren();

        if (result.users.length === 0) {
            container.textContent = "No other members registered yet.";
            return;
        }

        result.users.forEach(user => {
            const member = document.createElement("div");
            member.className = "member-card";

            const name = document.createElement("h3");
            name.textContent = "👤 " + user.username;

            const bio = document.createElement("p");
            bio.textContent = user.bio || "No bio available.";

            const count = document.createElement("p");
            count.textContent = user.followers_count + " Followers";

            const button = document.createElement("button");
            button.textContent = user.is_following ? "Unfollow" : "Follow";

            button.addEventListener("click", async () => {
                button.disabled = true;

                try {
                    const followResponse = await fetch(
                        `/api/users/${user.id}/follow`,
                        { method: "POST" }
                    );

                    const data = await followResponse.json();

                    if (!followResponse.ok) {
                        throw new Error(data.message || "Follow action failed.");
                    }

                    await loadCommunityMembers();

                } catch (error) {
                    alert(error.message);
                } finally {
                    button.disabled = false;
                }
            });

            member.append(name, bio, count, button);
            container.appendChild(member);
        });

    } catch (error) {
        container.textContent = error.message;
    }
}

loadCommunityMembers();

// Update profile form
const editProfileForm = document.getElementById("editProfileForm");

if (editProfileForm) {
    editProfileForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const message = document.getElementById("profileMessage");
        const formData = new FormData();

        formData.append(
            "bio",
            document.getElementById("editBio").value
        );

        const imageFile = document.getElementById("profileImage").files[0];

        if (imageFile) {
            formData.append("profileImage", imageFile);
        }

        try {
            const response = await fetch("/api/profile", {
                method: "PUT",
                body: formData
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Profile update failed.");
            }

            message.textContent = "Profile updated successfully!";
            message.style.color = "green";

            await loadProfile();

        } catch (error) {
            message.textContent = error.message;
            message.style.color = "red";
        }
    });
}

// Load profile picture in Home navbar
async function loadNavbarProfile() {
    const profileImage = document.getElementById("navProfileImage");

    if (!profileImage) return;

    try {
        const response = await fetch("/api/profile");
        const result = await response.json();

        if (!response.ok) return;

        profileImage.src = result.user.profile_image ||
            "https://placehold.co/100x100?text=User";

    } catch (error) {
        console.error("Navbar profile image error:", error);
    }
}

loadNavbarProfile();

/* ===============================
   LOGOUT FUNCTIONALITY
================================ */

const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
        logoutBtn.disabled = true;
        logoutBtn.textContent = "Logging out...";

        try {
            const response = await fetch("/api/auth/logout", {
                method: "POST"
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Logout failed.");
            }

            window.location.replace("login.html");

        } catch (error) {
            alert(error.message);
            logoutBtn.disabled = false;
            logoutBtn.textContent = "Logout";
        }
    });
}
