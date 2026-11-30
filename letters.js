// Store the CAPTCHA token supplied by Cloudflare after a successful challenge.
let turnstileToken = null;

// Cloudflare calls this global function when the visitor completes the challenge.
window.handleTurnstileSuccess = function (token) {
    turnstileToken = token;
    const captchaStatus = document.querySelector("#captcha-status");
    if (captchaStatus) {
        captchaStatus.textContent = "Security check complete. You can submit your letter.";
    }
};

// Cloudflare calls this function when the one-time token expires.
window.handleTurnstileExpired = function () {
    turnstileToken = null;
    const captchaStatus = document.querySelector("#captcha-status");
    if (captchaStatus) {
        captchaStatus.textContent = "Your security check expired. Please complete it again.";
    }
};

// Cloudflare calls this function if the challenge cannot load or complete.
window.handleTurnstileError = function () {
    turnstileToken = null;
    const captchaStatus = document.querySelector("#captcha-status");
    if (captchaStatus) {
        captchaStatus.textContent = "The security check could not load. Refresh the page and try again.";
    }
};

document.addEventListener("DOMContentLoaded", function () {
    // Find the page controls used by the letter library and submission form.
    const filter = document.querySelector("#letter-filter");
    const letterGrid = document.querySelector("#letter-grid");
    const filterFeedback = document.querySelector("#filter-feedback");
    const libraryStatus = document.querySelector("#library-status");

    const form = document.querySelector("#letter-form");
    const titleInput = document.querySelector("#letter-title");
    const themeInput = document.querySelector("#letter-theme");
    const messageInput = document.querySelector("#letter-message");
    const submitButton = form.querySelector('button[type="submit"]');
    const captchaStatus = document.querySelector("#captcha-status");

    const preview = document.querySelector("#letter-preview");
    const previewTheme = document.querySelector("#preview-theme");
    const previewTitle = document.querySelector("#preview-title");
    const previewMessage = document.querySelector("#preview-message");
    const draftFeedback = document.querySelector("#draft-feedback");

    // Build the Supabase Edge Function and approved-letters REST URLs from the public project URL.
    const functionUrl = `${SUPABASE_URL}/functions/v1/dynamic-api`;
    const lettersUrl = `${SUPABASE_URL}/rest/v1/hope_letters`;

    // Show only cards that match the selected theme, including sample and approved cards.
    function applyFilter() {
        const cards = document.querySelectorAll(".letter-grid .letter-card");
        let visibleCount = 0;

        cards.forEach(function (card) {
            const matches = filter.value === "all" ||
                card.dataset.theme === filter.value;
            card.hidden = !matches;
            if (matches) visibleCount++;
        });

        filterFeedback.textContent = `${visibleCount} letter(s) shown, including samples.`;
    }

    // Create cards with textContent so submitted text is displayed safely instead of parsed as HTML.
    function createLetterCard(letter) {
        const card = document.createElement("article");
        card.className = "letter-card";
        card.dataset.theme = letter.theme;

        const theme = document.createElement("p");
        theme.className = "letter-theme";
        theme.textContent = letter.theme.charAt(0).toUpperCase() + letter.theme.slice(1);

        const title = document.createElement("h3");
        title.textContent = letter.title;

        const message = document.createElement("p");
        message.textContent = letter.message;

        const signature = document.createElement("p");
        signature.className = "letter-signature";
        signature.textContent = "From, someone rooting for you";

        card.append(theme, title, message, signature);
        return card;
    }

    // Request only approved letters; the database's row-level security remains the final access control.
    async function loadApprovedLetters() {
        try {
            const query = new URLSearchParams({
                select: "title,message,theme,created_at",
                status: "eq.approved",
                order: "created_at.desc",
                limit: "30"
            });

            const response = await fetch(`${lettersUrl}?${query.toString()}`, {
                method: "GET",
                headers: {
                    apikey: SUPABASE_PUBLISHABLE_KEY,
                    Accept: "application/json"
                }
            });

            if (!response.ok) {
                throw new Error(`Approved letters request failed (${response.status}).`);
            }

            const letters = await response.json();
            letters.forEach(function (letter) {
                letterGrid.appendChild(createLetterCard(letter));
            });

            libraryStatus.textContent = letters.length
                ? `${letters.length} approved community letter(s) loaded.`
                : "There are no approved community letters yet. The sample letters below are here to demonstrate the feature.";
            applyFilter();
        } catch (error) {
            console.error("Could not load approved letters:", error);
            libraryStatus.textContent =
                "Community letters could not be loaded right now. You can still read the sample letters.";
        }
    }

    // Ask Cloudflare to issue a fresh challenge token after a submission attempt or form reset.
    function resetTurnstile() {
        turnstileToken = null;
        if (window.turnstile && typeof window.turnstile.reset === "function") {
            window.turnstile.reset();
        }
        captchaStatus.textContent = "Complete the security check before submitting your letter.";
    }

    // Convert backend status codes into useful messages without exposing internal server details.
    function getSubmissionErrorMessage(status, serverMessage) {
        if (status === 400) {
            return serverMessage || "The security check or letter details were not accepted. Please check the form and try again.";
        }
        if (status === 429) {
            return "You've reached the submission limit. Please wait before trying again.";
        }
        if (status === 503) {
            return "The security check is temporarily unavailable. Please refresh the page and try again later.";
        }
        if (status === 403) {
            return "The security check could not verify this request. Please complete it again.";
        }
        return "We couldn't submit your letter right now. Please try again later.";
    }

    // Update the approved-letter and sample-letter cards whenever the visitor changes the theme.
    filter.addEventListener("change", applyFilter);

    // Validate the letter, require a fresh CAPTCHA token, and send both to the protected Edge Function.
    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const title = titleInput.value.trim();
        const message = messageInput.value.trim();
        const theme = themeInput.value;

        // Match the server's accepted title, message, and theme rules before making a network request.
        if (title.length < 3 || title.length > 80 ||
            message.length < 20 || message.length > 1500 ||
            !["hope", "loneliness", "strength"].includes(theme)) {
            preview.hidden = false;
            draftFeedback.textContent =
                "Please enter a title (3–80 characters), choose a theme, and write a letter between 20 and 1,500 characters.";
            return;
        }

        // Do not allow links in letters because the backend also blocks URLs.
        if (/https?:\/\//i.test(message)) {
            preview.hidden = false;
            draftFeedback.textContent = "Please remove website links from your letter.";
            return;
        }

        // A Turnstile token is required and can only be used once.
        if (!turnstileToken) {
            preview.hidden = false;
            draftFeedback.textContent = "Please complete the security check before submitting your letter.";
            captchaStatus.textContent = "The security check is required.";
            return;
        }

        preview.hidden = false;
        draftFeedback.textContent = "Submitting your letter for review...";
        submitButton.disabled = true;

        try {
            // Send the one-time CAPTCHA token with the letter so the server can verify it with Cloudflare.
            const response = await fetch(functionUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    apikey: SUPABASE_PUBLISHABLE_KEY
                },
                body: JSON.stringify({
                    title,
                    message,
                    theme,
                    turnstileToken
                })
            });

            // Read the response safely in case the server returns an empty or non-JSON error response.
            const result = await response.json().catch(function () {
                return {};
            });

            if (!response.ok) {
                throw new Error(getSubmissionErrorMessage(response.status, result.error));
            }

            // Show the submitted letter preview and clearly explain that moderation is still required.
            previewTheme.textContent = theme.charAt(0).toUpperCase() + theme.slice(1);
            previewTitle.textContent = title;
            previewMessage.textContent = message;
            form.reset();
            preview.hidden = false;
            draftFeedback.textContent =
                "Your letter was received and is waiting for moderation. It will appear in the public library only if approved.";
        } catch (error) {
            console.error("Letter submission error:", error);
            draftFeedback.textContent = error.message ||
                "We couldn't submit your letter. Please try again later.";
        } finally {
            // Always request a fresh CAPTCHA token because the previous token is single-use.
            resetTurnstile();
            submitButton.disabled = false;
        }
    });

    // Clear the preview and refresh the CAPTCHA whenever the visitor clears the draft.
    form.addEventListener("reset", function () {
        preview.hidden = true;
        draftFeedback.textContent = "";
        resetTurnstile();
    });

    // Load the public, approved-only letters when the page is ready.
    loadApprovedLetters();
});
