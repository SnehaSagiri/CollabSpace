// ----------------- DASHBOARD -----------------
console.log("project.js loaded successfully");
async function loadProjects() {
    const userId = localStorage.getItem("userId");

    if (!userId) {
        alert("Please login first!");
        window.location.href = "index.html";
        return;
    }

    try {
        const token = localStorage.getItem("token");

        const res = await fetch(
            "http://localhost:5000/api/projects",
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const projects = await res.json();

        // Dashboard Metrics
        const totalProjects = projects.length;

        const ownedProjects = projects.filter(
            p => p.owner === userId
        ).length;

        const joinedProjects =
            totalProjects - ownedProjects;

        const uniqueMembers = new Set();

        projects.forEach(project => {
            project.members.forEach(member => {
                uniqueMembers.add(member);
            });
        });

        const projectCount =
            document.getElementById("projectCount");

        const ownedCount =
            document.getElementById("ownedProjects");

        const joinedCount =
            document.getElementById("joinedProjects");

        const teamCount =
            document.getElementById("teamMembers");

        if (projectCount)
            projectCount.textContent = totalProjects;

        if (ownedCount)
            ownedCount.textContent = ownedProjects;

        if (joinedCount)
            joinedCount.textContent = joinedProjects;

        if (teamCount)
            teamCount.textContent = uniqueMembers.size;

        const list =
            document.getElementById("projectList");

        if (!list) return;

        list.innerHTML = "";

        projects.forEach(project => {

            const card =
                document.createElement("div");

            card.className =
                "project-card";

            const isOwner =
                project.owner === userId;

            card.innerHTML = `
                <h3>${project.name}</h3>

                <p>
                    <strong>Owner:</strong>
                    ${project.ownerName}
                </p>

                <p>
                    <strong>Members:</strong>
                    ${project.members.length}
                </p>

                ${
                    isOwner
                    ? `<p>
                        <strong>Invite Code:</strong>
                        ${project.inviteCode}
                       </p>`
                    : ""
                }

                <button
                    class="open-btn"
                    onclick="openProject('${project._id}')">
                    Open Project
                </button>

                ${
                    isOwner
                    ? `
                    <button
                        class="regen-btn"
                        onclick="regenerateCode('${project._id}')">
                        Regenerate Code
                    </button>
                    `
                    : ""
                }
            `;

            list.appendChild(card);
        });

    } catch (err) {
            console.error("Create Project Error:", err);
    alert("Failed to create project: " + err.message);
    }
}

function openProject(projectId) {
    window.location.href =
        `project.html?id=${projectId}`;
}

// ----------------- CREATE PROJECT -----------------

async function createProject() {
    const name =
        prompt("Project Name?");

    const description =
        prompt("Project Description?");

    if (!name) return;

    try {
        const token =
            localStorage.getItem("token");

        const res = await fetch(
            "http://localhost:5000/api/projects",
            {
                method: "POST",
                headers: {
                    "Content-Type":
                        "application/json",
                    Authorization:
                        `Bearer ${token}`
                },
                body: JSON.stringify({
                    name,
                    description
                })
            }
        );

        if (!res.ok) {
            throw new Error(
                "Failed to create project"
            );
        }

        loadProjects();

    } catch (err) {
        console.error(err);
        alert(
            "Failed to create project."
        );
    }
}

// ----------------- REGENERATE INVITE CODE -----------------

async function regenerateCode(projectId) {
    try {

        const token =
            localStorage.getItem("token");

        const res = await fetch(
            `http://localhost:5000/api/projects/${projectId}/regenerate-code`,
            {
                method: "POST",
                headers: {
                    Authorization:
                        `Bearer ${token}`
                }
            }
        );

        const data =
            await res.json();

        alert(
            "New Invite Code: " +
            data.inviteCode
        );

        loadProjects();

    } catch (err) {
        console.error(err);
        alert(
            "Failed to regenerate code."
        );
    }
}