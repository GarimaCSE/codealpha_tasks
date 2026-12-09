// Get HTML elements
const postInput = document.getElementById("postInput");
const shareButton = document.getElementById("shareButton");
const postsContainer = document.getElementById("postsContainer");
const postCount = document.getElementById("postCount");
// Get Profile Elements
const memberName = document.getElementById("memberName");
const memberBio = document.getElementById("memberBio");
const editProfile = document.getElementById("editProfile");


// Edit Profile Button
editProfile.addEventListener("click", function() {

    // Ask for new name
    const newName = prompt("Enter your new name:");

    // Ask for new bio
    const newBio = prompt("Enter your new bio:");

    // Update profile
    if (newName !== null && newName.trim() !== "") {
        memberName.textContent = newName.trim();
    }

    if (newBio !== null && newBio.trim() !== "") {
        memberBio.textContent = newBio.trim();
    }

});


// When Share Post button is clicked
shareButton.addEventListener("click", async function() {

    // Get the text written by the member
    const postText = postInput.value.trim();

    // Check if the post is empty
    if (postText === "") {
        alert("Please write something first!");
        return;
    }

    // Send post to backend
try {
    const response = await fetch("http://localhost:5000/api/posts", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ text: postText })
    });

    if (!response.ok) {
        throw new Error("Failed to create post");
    }

    const data = await response.json();
    console.log("Post saved in backend:", data);

} catch (error) {
    console.error("Backend Error:", error);
    alert("Could not connect to backend!");
    return;
}

    // Create a new post
    const newPost = document.createElement("div");

    newPost.className = "post";

    
// Create post text
const postContent = document.createElement("p");
postContent.textContent = postText;

// Create Like button
const likeButton = document.createElement("button");
likeButton.textContent = "♡ Like";

// Create Like counter
const likeCount = document.createElement("span");
likeCount.textContent = "0 likes";

// Track like status
let liked = false;

// Like button functionality
likeButton.addEventListener("click", function() {

    if (liked === false) {
        liked = true;
        likeCount.textContent = "1 like";
        likeButton.textContent = "♥ Liked";
    } 
    else {
        liked = false;
        likeCount.textContent = "0 likes";
        likeButton.textContent = "♡ Like";
    }

});

// Add everything to the post
// Create comment input
const commentInput = document.createElement("input");
commentInput.placeholder = "Write a comment...";

// Create comment button
const commentButton = document.createElement("button");
commentButton.textContent = "Comment";

// Create comment section
const commentSection = document.createElement("div");

// Add comment functionality
commentButton.addEventListener("click", function() {

    const commentText = commentInput.value.trim();

    if (commentText === "") {
        alert("Please write a comment!");
        return;
    }

    const newComment = document.createElement("p");
    newComment.textContent = "💬 " + commentText;

    commentSection.append(newComment);

    commentInput.value = "";

});

// Add everything to the post
newPost.append(
    postContent,
    likeButton,
    likeCount,
    commentInput,
    commentButton,
    commentSection
);


    // Add post to Sabha Feed
    postsContainer.prepend(newPost);
    postCount.textContent = Number(postCount.textContent) + 1;

    // Clear the text box
    postInput.value = "";

});


// Get Profile Picture Elements
const profilePicture = document.getElementById("profilePicture");
const profileImageInput = document.getElementById("profileImageInput");
const changePhotoButton = document.getElementById("changePhotoButton");

// Open image selector
changePhotoButton.addEventListener("click", function() {
    profileImageInput.click();
});

// Display selected image
profileImageInput.addEventListener("change", function() {

    const selectedFile = profileImageInput.files[0];

    if (selectedFile) {

        const imageURL = URL.createObjectURL(selectedFile);

        const image = document.createElement("img");

        image.src = imageURL;
        image.alt = "Profile Picture";

        image.style.width = "100%";
        image.style.height = "100%";
        image.style.objectFit = "cover";
        image.style.borderRadius = "50%";

        profilePicture.innerHTML = "";
        profilePicture.appendChild(image);
    }

});


// Get Follow Elements
const followButton = document.getElementById("followButton");
const followerCount = document.getElementById("followerCount");
const followingCount = document.getElementById("followingCount");

// Follow Status
let isFollowing = false;

// Follow and Unfollow
followButton.addEventListener("click", function() {

    if (isFollowing === false) {

        isFollowing = true;

        followerCount.textContent =
            Number(followerCount.textContent) + 1;

        followButton.textContent = "Unfollow";

    } else {

        isFollowing = false;

        followerCount.textContent =
            Number(followerCount.textContent) - 1;

        followButton.textContent = "Follow";

    }

});

