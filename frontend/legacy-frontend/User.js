document.addEventListener("DOMContentLoaded", function () {
    // Attach login form submit
    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
        loginForm.addEventListener("submit", function (e) {
            e.preventDefault(); // Prevent page reload
            login();
        });
    }

    // Attach signup form submit if it exists
    const signupForm = document.getElementById("signupForm");
    if (signupForm) {
        signupForm.addEventListener("submit", function (e) {
            e.preventDefault();
            signup();
        });
    }
});

// LOGIN function
async function login() {
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        const res = await fetch(
            "http://localhost:5000/api/auth/login",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email,
                    password
                })
            }
        );

        const data = await res.json();

        if (res.ok) {
            // Save JWT token and user ID
            localStorage.setItem("token", data.token);
            localStorage.setItem("userId", data.user._id);

            alert("Login successful!");

            window.location.href = "dashboard.html";
        } else {
            alert(
                data.message ||
                "Login failed! Check email/password."
            );
        }

    } catch (err) {
        console.error(err);
        alert("Backend not running!");
    }
}
// SIGNUP function
async function signup() {
    const name = document.getElementById("name")?.value;
    const email = document.getElementById("email")?.value;
    const password = document.getElementById("password")?.value;

    if (!name || !email || !password) return;

    try {
        const res = await fetch("http://localhost:5000/api/auth/signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, password })
        });

        const data = await res.json();

        if (res.ok) {  // Check HTTP status
            // Store JWT token and userId
            localStorage.setItem("token", data.token);
            localStorage.setItem("userId", data.user._id);

            alert("Signup successful!");
            window.location.href = "dashboard.html"; // Redirect to dashboard
        } else {
            alert(data.message || "Signup failed!");
        }
    } catch (err) {
        console.error(err);
        alert("Backend not running!");
    }
}
