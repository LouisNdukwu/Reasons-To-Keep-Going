document.addEventListener("DOMContentLoaded", function () {
    const filter = document.querySelector("#letter-filter");
    const letterGrid = document.querySelector("#letter-grid");
    const filterFeedback = document.querySelector("#filter-feedback");
    const libraryStatus = document.querySelector("#library-status");

    const form = document.querySelector("#letter-form");
    const titleInput = document.querySelector("#letter-title");
    const themeInput = document.querySelector("#letter-theme");
    const messageInput = document.querySelector("#letter-message");
    const submitButton = form.querySelector('button[type="submit"]');

    const preview = document.querySelector("#letter-preview");
    const previewTheme = document.querySelector("#preview-theme");
    const previewTitle = document.querySelector("#preview-title");
    const previewMessage = document.querySelector("#preview-message");
    const draftFeedback = document.querySelector("#draft-feedback");

    const functionUrl = `${SUPABASE_URL}/functions/v1/dynamic-api`;
    const lettersUrl = `${SUPABASE_URL}/rest/v1/hope_letters`;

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

    filter.addEventListener("change", applyFilter);

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const title = titleInput.value.trim();
        const message = messageInput.value.trim();
        const theme = themeInput.value;

        if (title.length < 3 || title.length > 80 ||
            message.length < 20 || message.length > 1500 ||
            !["hope", "loneliness", "strength"].includes(theme)) {
            preview.hidden = false;
            draftFeedback.textContent =
                "Please enter a title (3–80 characters), choose a theme, and write a letter between 20 and 1,500 characters.";
            return;
        }

        if (/https?:\/\//i.test(message)) {
            preview.hidden = false;
            draftFeedback.textContent = "Please remove website links from your letter.";
            return;
        }

        preview.hidden = false;
        draftFeedback.textContent = "Submitting your letter for review...";
        submitButton.disabled = true;

        try {
            const response = await fetch(functionUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    apikey: SUPABASE_PUBLISHABLE_KEY
                },
                body: JSON.stringify({ title, message, theme })
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || `Submission failed (${response.status}).`);
            }

            previewTheme.textContent = theme.charAt(0).toUpperCase() + theme.slice(1);
            previewTitle.textContent = title;
            previewMessage.textContent = message;
            form.reset();
            preview.hidden = false;
            draftFeedback.textContent =
                "Your letter was received and is waiting for moderation. It will appear in the public library only if approved.";
        } catch (error) {
            console.error("Letter submission error:", error);
            draftFeedback.textContent =
                "We couldn't submit your letter. Please try again later.";
        } finally {
            submitButton.disabled = false;
        }
    });

    form.addEventListener("reset", function () {
        preview.hidden = true;
        draftFeedback.textContent = "";
    });

    loadApprovedLetters();
});
