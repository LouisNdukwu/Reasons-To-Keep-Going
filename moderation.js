
// Create a Supabase client for moderator authentication.
const moderatorSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
        auth: {
            // Keep this dashboard's session in the current browser tab.
            storage: window.sessionStorage,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false
        }
    }
);

// Connect to the protected moderation Edge Function.
const moderationApiUrl =
    `${SUPABASE_URL}/functions/v1/moderation-api`;

// Find the page elements that the JavaScript needs to control.
const loginPanel = document.querySelector("#login-panel");
const dashboardPanel = document.querySelector("#dashboard-panel");
const accessDeniedPanel = document.querySelector("#access-denied-panel");

const loginForm = document.querySelector("#login-form");
const loginStatus = document.querySelector("#login-status");
const queueStatus = document.querySelector("#queue-status");

const pendingLetters = document.querySelector("#pending-letters");
const moderatorIdentity = document.querySelector("#moderator-identity");


// Display the appropriate screen.
function showScreen(screen) {

    loginPanel.hidden = screen !== "login";
    dashboardPanel.hidden = screen !== "dashboard";
    accessDeniedPanel.hidden = screen !== "denied";

}


// Send an authenticated request to the protected backend.
async function callModerationApi(actionData) {

    // Retrieve the current signed-in session.
    const { data, error } =
        await moderatorSupabase.auth.getSession();

    // Stop if the user is not signed in.
    if (error || !data.session) {
        throw new Error(
            "Your session has expired. Please sign in again."
        );
    }

    // Send the access token to the Edge Function.
    const response = await fetch(moderationApiUrl, {

        method: "POST",

        headers: {
            "Content-Type": "application/json",
            "apikey": SUPABASE_PUBLISHABLE_KEY,
            "Authorization":
                `Bearer ${data.session.access_token}`
        },

        body: JSON.stringify(actionData)

    });

    // Read the backend response.
    const result = await response.json().catch(function () {
        return {};
    });

    // Display a useful error if the request failed.
    if (!response.ok) {
        throw new Error(
            result.error ||
            "The moderation request could not be completed."
        );
    }

    return result;

}


// Create a letter card safely using textContent.
function createPendingCard(letter) {

    const card = document.createElement("article");
    card.className = "letter-card";

    // Display the letter's theme and submission date.
    const metadata = document.createElement("p");
    metadata.className = "letter-meta";

    const date = new Date(letter.created_at);

    metadata.textContent =
        `${letter.theme} · Submitted ${date.toLocaleString()}`;

    // Display the submitted title.
    const title = document.createElement("h3");
    title.textContent = letter.title;

    // Display the submitted message.
    const message = document.createElement("p");
    message.className = "letter-message";
    message.textContent = letter.message;

    // Create the action buttons.
    const actions = document.createElement("div");
    actions.className = "letter-actions";


    // APPROVE BUTTON
    const approveButton = document.createElement("button");

    approveButton.className = "primary-button";
    approveButton.type = "button";
    approveButton.textContent = "Approve";

    approveButton.addEventListener("click", async function () {

        // Ask for confirmation before making the letter public.
        if (!window.confirm(
            "Approve this letter and make it eligible for the public library?"
        )) {
            return;
        }

        approveButton.disabled = true;
        rejectButton.disabled = true;

        queueStatus.textContent = "Approving letter...";

        try {

            // Send the approval request to the protected backend.
            await callModerationApi({
                action: "approve",
                id: letter.id
            });

            queueStatus.textContent = "Letter approved.";

            // Refresh the queue so the reviewed letter disappears.
            await loadPendingLetters();

        } catch (error) {

            queueStatus.textContent = error.message;

            approveButton.disabled = false;
            rejectButton.disabled = false;

        }

    });


    // REJECT BUTTON
    const rejectButton = document.createElement("button");

    rejectButton.className = "secondary-button";
    rejectButton.type = "button";
    rejectButton.textContent = "Reject";


    // Create the rejection form.
    const rejectionPanel = document.createElement("div");

    rejectionPanel.className = "rejection-panel";
    rejectionPanel.hidden = true;

    const reasonLabel = document.createElement("label");
    reasonLabel.textContent = "Reason for rejection";

    const reasonInput = document.createElement("textarea");

    reasonInput.rows = 3;
    reasonInput.maxLength = 500;

    reasonInput.placeholder =
        "Explain briefly what needs to change. This note stays private.";

    reasonLabel.appendChild(reasonInput);


    // Create the final rejection button.
    const confirmRejectButton = document.createElement("button");

    confirmRejectButton.className = "danger-button";
    confirmRejectButton.type = "button";
    confirmRejectButton.textContent = "Confirm Rejection";


    // Display feedback for the rejection process.
    const rejectionFeedback = document.createElement("p");

    rejectionFeedback.className = "status";
    rejectionFeedback.setAttribute("role", "status");


    // Show or hide the rejection reason field.
    rejectButton.addEventListener("click", function () {

        rejectionPanel.hidden = !rejectionPanel.hidden;

    });


    // Submit the rejection after validating its reason.
    confirmRejectButton.addEventListener("click", async function () {

        const rejectionReason = reasonInput.value.trim();

        // Require a meaningful explanation.
        if (
            rejectionReason.length < 10 ||
            rejectionReason.length > 500
        ) {

            rejectionFeedback.textContent =
                "Enter a reason between 10 and 500 characters.";

            return;

        }

        approveButton.disabled = true;
        rejectButton.disabled = true;
        confirmRejectButton.disabled = true;

        rejectionFeedback.textContent = "Rejecting letter...";

        try {

            // Send the rejection and private reason to the backend.
            await callModerationApi({

                action: "reject",
                id: letter.id,
                rejectionReason: rejectionReason

            });

            queueStatus.textContent =
                "Letter rejected. The reason was saved privately.";

            // Refresh the queue after the rejection.
            await loadPendingLetters();

        } catch (error) {

            rejectionFeedback.textContent = error.message;

            approveButton.disabled = false;
            rejectButton.disabled = false;
            confirmRejectButton.disabled = false;

        }

    });


    // Add the rejection controls to the card.
    rejectionPanel.append(
        reasonLabel,
        confirmRejectButton,
        rejectionFeedback
    );

    // Add the buttons to the action area.
    actions.append(approveButton, rejectButton);

    // Add all letter content and controls to the card.
    card.append(
        metadata,
        title,
        message,
        actions,
        rejectionPanel
    );

    return card;

}


// Load all pending letters from the protected backend.
async function loadPendingLetters() {

    queueStatus.textContent = "Loading pending letters...";

    pendingLetters.replaceChildren();

    try {

        // Request the pending letter list.
        const result = await callModerationApi({
            action: "list"
        });

        const letters = Array.isArray(result.letters)
            ? result.letters
            : [];

        // Display a message when the queue is empty.
        if (letters.length === 0) {

            queueStatus.textContent =
                "There are no pending letters to review.";

            return;

        }

        // Create a card for each pending letter.
        letters.forEach(function (letter) {

            pendingLetters.appendChild(
                createPendingCard(letter)
            );

        });

        queueStatus.textContent =
            `${letters.length} pending letter(s) waiting for review.`;

    } catch (error) {

        // Show a separate screen if the account is not authorized.
        if (error.message.includes("not authorized")) {

            showScreen("denied");

            document.querySelector(
                "#access-denied-message"
            ).textContent = error.message;

            return;

        }

        queueStatus.textContent = error.message;

    }

}


// Handle moderator sign-in.
loginForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const email = document.querySelector(
        "#moderator-email"
    ).value.trim();

    const password = document.querySelector(
        "#moderator-password"
    ).value;

    loginStatus.textContent = "Signing in...";

    const submitButton = loginForm.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;

    try {

        // Authenticate using Supabase Auth.
        const { data, error } =
            await moderatorSupabase.auth.signInWithPassword({

                email: email,
                password: password

            });

        if (error) {
            throw error;
        }

        // Display the signed-in moderator's email.
        moderatorIdentity.textContent =
            `Signed in as ${data.user.email}`;

        showScreen("dashboard");

        // Ask the backend to verify moderator permissions.
        await loadPendingLetters();

    } catch (error) {

        loginStatus.textContent =
            error.message ||
            "Sign-in failed. Check your details and try again.";

    } finally {

        submitButton.disabled = false;

    }

});


// Sign out of the moderator account.
async function signOutModerator() {

    await moderatorSupabase.auth.signOut();

    pendingLetters.replaceChildren();

    showScreen("login");

    loginStatus.textContent = "You have been signed out.";

}


// Connect the sign-out buttons.
document.querySelector("#sign-out-button")
    .addEventListener("click", signOutModerator);

document.querySelector("#denied-sign-out-button")
    .addEventListener("click", signOutModerator);


// Refresh the pending letter queue.
document.querySelector("#refresh-button")
    .addEventListener("click", loadPendingLetters);


// Restore a session after refreshing the dashboard page.
async function initializeModeratorDashboard() {

    const { data, error } =
        await moderatorSupabase.auth.getSession();

    if (error || !data.session) {

        showScreen("login");

        return;

    }

    moderatorIdentity.textContent =
        `Signed in as ${data.session.user.email}`;

    showScreen("dashboard");

    await loadPendingLetters();

}


// Start the dashboard.
initializeModeratorDashboard();
