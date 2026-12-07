// Hold the one-time CAPTCHA token that Cloudflare returns after a successful challenge.
let turnstileToken = null;

// Keep the countdown interval in one place so a second 429 response cannot create duplicate timers.
let rateLimitTimer = null;

// Store the exact reset time returned by the server while this page remains open.
let rateLimitResetAt = null;

// Cloudflare calls this function after the visitor completes the security challenge.
window.handleTurnstileSuccess = function (token) {
    turnstileToken = token;
    const status = document.querySelector("#captcha-status");
    if (status) status.textContent = "Security check complete. You can submit your letter.";
};

// Clear the saved token when Cloudflare says it has expired.
window.handleTurnstileExpired = function () {
    turnstileToken = null;
    const status = document.querySelector("#captcha-status");
    if (status) status.textContent = "Your security check expired. Please complete it again.";
};

// Clear the token and show a useful message if the widget encounters an error.
window.handleTurnstileError = function () {
    turnstileToken = null;
    const status = document.querySelector("#captcha-status");
    if (status) status.textContent = "The security check could not load. Refresh the page and try again.";
};

document.addEventListener("DOMContentLoaded", function () {
    // Find the library, form, CAPTCHA, preview, and rate-limit elements.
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
    const rateLimitNotice = document.querySelector("#rate-limit-notice");
    const countdownDisplay = document.querySelector("#rate-limit-countdown");
    const rateLimitDetail = document.querySelector("#rate-limit-detail");

    // Build the Supabase endpoint URLs from the public project configuration.
    const functionUrl = `${SUPABASE_URL}/functions/v1/dynamic-api`;
    const lettersUrl = `${SUPABASE_URL}/rest/v1/hope_letters`;

   
    // =========================================
    // LETTER FILTER
    // Filters approved community letters and
    // sample letters by their selected theme.
    // =========================================

    function applyFilter() {

        // Find every letter card in both letter collections.
        const cards = document.querySelectorAll(
            ".letter-grid .letter-card"
        );

        // Keep separate counts for approved and sample letters.
        let communityCount = 0;
        let sampleCount = 0;

        // Check each letter against the selected theme.
        cards.forEach(function (card) {

            const matches =
                filter.value === "all" ||
                card.dataset.theme === filter.value;

            // Hide cards that do not match the selected theme.
            card.hidden = !matches;

            // Count approved community letters separately.
            if (
                matches &&
                card.classList.contains("community-letter-card")
            ) {
                communityCount++;
            }

            // Count sample letters separately.
            if (
                matches &&
                card.classList.contains("sample-letter-card")
            ) {
                sampleCount++;
            }
        });

        // Use the correct singular or plural wording.
        const communityLabel =
            communityCount === 1 ? "community letter" : "community letters";

        const sampleLabel =
            sampleCount === 1 ? "sample letter" : "sample letters";

        // Display the results without combining the two categories.
        filterFeedback.textContent =
            `Showing ${communityCount} approved ${communityLabel} and ` +
            `${sampleCount} ${sampleLabel}.`;
    }


    // Build letter cards with textContent to prevent submitted text from being interpreted as HTML.
    function createLetterCard(letter) {
        const card = document.createElement("article");
        // Identify this card as an approved community letter.
        card.className = "letter-card community-letter-card";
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

    // Request only approved letters; database row-level security remains the final access control.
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
                headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Accept: "application/json" }
            });
            if (!response.ok) throw new Error(`Approved letters request failed (${response.status}).`);
            const letters = await response.json();
            letters.forEach(letter => letterGrid.appendChild(createLetterCard(letter)));
            libraryStatus.textContent = letters.length
                ? `${letters.length} approved community letter(s) loaded.`
                : "There are no approved community letters yet. The sample letters below are here to demonstrate the feature.";
            applyFilter();
        } catch (error) {
            console.error("Could not load approved letters:", error);
            libraryStatus.textContent = "Community letters could not be loaded right now. You can still read the sample letters.";
        }
    }

    // Ask Cloudflare for a fresh challenge token because Turnstile tokens are single-use.
    function resetTurnstile() {
        turnstileToken = null;
        if (window.turnstile && typeof window.turnstile.reset === "function") window.turnstile.reset();
        if (captchaStatus) captchaStatus.textContent = "Complete the security check before submitting your letter.";
    }

    // Format remaining seconds as a readable HH:MM:SS countdown.
    function formatCountdown(totalSeconds) {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        return [hours, minutes, seconds].map(value => String(value).padStart(2, "0")).join(":");
    }

    // Stop an earlier countdown before starting a new one.
    function stopRateLimitTimer() {
        if (rateLimitTimer !== null) {
            window.clearInterval(rateLimitTimer);
            rateLimitTimer = null;
        }
    }

    // Display the server-provided wait period and preserve the user's form draft.
    function showRateLimitNotice(retryAfterSeconds) {
        const safeSeconds = Math.max(1, Math.min(Number(retryAfterSeconds) || 3600, 86400));
        rateLimitResetAt = Date.now() + safeSeconds * 1000;
        rateLimitNotice.hidden = false;
        rateLimitDetail.textContent = "Your draft is still here. You can keep reading approved letters while you wait.";
        stopRateLimitTimer();

        // Update immediately, then refresh once per second until the server's wait period ends.
        function updateCountdown() {
            const remaining = Math.max(0, Math.ceil((rateLimitResetAt - Date.now()) / 1000));
            countdownDisplay.textContent = formatCountdown(remaining);
            if (remaining === 0) {
                stopRateLimitTimer();
                rateLimitDetail.textContent = "The displayed wait period has ended. You can try submitting again; the server will check your limit.";
                submitButton.disabled = false;
            }
        }

        updateCountdown();
        rateLimitTimer = window.setInterval(updateCountdown, 1000);
        rateLimitNotice.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    // Convert server errors into visitor-friendly messages.
    function getSubmissionErrorMessage(status, serverMessage) {
        if (status === 400) return serverMessage || "Please check your letter details and security check.";
        if (status === 403) return "The security check could not verify this request. Please complete it again.";
        if (status === 503) return "The security check or submission service is temporarily unavailable. Please try again later.";
        return "We couldn't submit your letter right now. Please try again later.";
    }

    // Filter the library when the visitor chooses a different theme.
    filter.addEventListener("change", applyFilter);

    // Validate the letter, require a fresh CAPTCHA token, and send the request to the protected Edge Function.
    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        const title = titleInput.value.trim();
        const message = messageInput.value.trim();
        const theme = themeInput.value;

        // Match the backend's length and theme rules before making a network request.
        if (title.length < 3 || title.length > 80 || message.length < 20 ||
            message.length > 1500 || !["hope", "loneliness", "strength"].includes(theme)) {
            preview.hidden = false;
            draftFeedback.textContent = "Please enter a title (3–80 characters), choose a theme, and write a letter between 20 and 1,500 characters.";
            return;
        }

        // Keep URLs out of submitted letters, matching the server-side validation.
        if (/https?:\/\//i.test(message)) {
            preview.hidden = false;
            draftFeedback.textContent = "Please remove website links from your letter.";
            return;
        }

        // Require the visitor to complete Turnstile before sending the letter.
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
            // Send the one-time CAPTCHA token and letter fields to the Supabase Edge Function.
            const response = await fetch(functionUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY },
                body: JSON.stringify({ title, message, theme, turnstileToken })
            });

            // Read JSON safely in case the server returns a non-JSON error.
            const result = await response.json().catch(() => ({}));

            // Handle HTTP 429 separately so the page can show the countdown instead of a generic error.
            if (response.status === 429) {
                const retryAfter = Number(response.headers.get("Retry-After")) || Number(result.retryAfterSeconds) || 3600;
                showRateLimitNotice(retryAfter);
                draftFeedback.textContent = "Your letter is still in the form. You can submit it again after the waiting period.";
                return;
            }

            if (!response.ok) throw new Error(getSubmissionErrorMessage(response.status, result.error));

            // Show the submitted letter preview and explain that moderator approval is still required.
            previewTheme.textContent = theme.charAt(0).toUpperCase() + theme.slice(1);
            previewTitle.textContent = title;
            previewMessage.textContent = message;
            form.reset();
            preview.hidden = false;
            rateLimitNotice.hidden = true;
            draftFeedback.textContent = "Your letter was received and is waiting for moderation. It will appear in the public library only if approved.";
        } catch (error) {
            console.error("Letter submission error:", error);
            draftFeedback.textContent = error.message || "We couldn't submit your letter. Please try again later.";
        } finally {
            // Refresh the one-time CAPTCHA token after every attempt, including a rate-limit response.
            resetTurnstile();
            if (rateLimitNotice.hidden) submitButton.disabled = false;
        }
    });

    // Clear the preview and reset the CAPTCHA when the visitor deliberately clears the form.
    form.addEventListener("reset", function () {
        preview.hidden = true;
        draftFeedback.textContent = "";
        rateLimitNotice.hidden = true;
        stopRateLimitTimer();
        resetTurnstile();
    });

    // Load the public approved-letter library when the page is ready.
    loadApprovedLetters();
});
