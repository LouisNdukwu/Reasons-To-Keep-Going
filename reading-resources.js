
// Wait until the HTML page has finished loading.
document.addEventListener("DOMContentLoaded", function () {

    // Find the search form and the elements used by the API feature.
    const searchForm = document.querySelector("#book-search-form");
    const searchInput = document.querySelector("#book-search");
    const searchButton = document.querySelector("#book-search-button");
    const searchStatus = document.querySelector("#book-search-status");
    const resultsContainer = document.querySelector("#book-results");
    const suggestionButtons = document.querySelectorAll("[data-book-query]");

    // Stop if this page does not contain the reading resources section.
    if (!searchForm || !searchInput || !resultsContainer) {
        return;
    }

    // Search Open Library when the visitor submits the form.
    searchForm.addEventListener("submit", function (event) {

        // Prevent the browser from refreshing the page.
        event.preventDefault();

        // Start the search using the visitor's input.
        searchBooks(searchInput.value);

    });

    // Let visitors run a search using the suggested topics.
    suggestionButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            // Put the selected topic into the search box.
            searchInput.value = button.dataset.bookQuery;

            // Run the same search function used by the form.
            searchBooks(searchInput.value);

        });

    });

    // This function retrieves books from the Open Library API.
    async function searchBooks(query) {

        // Remove unnecessary spaces from the search.
        const searchTerm = query.trim();

        // Require at least two characters.
        if (searchTerm.length < 2) {
            searchStatus.textContent =
                "Please enter at least two characters.";

            return;
        }

        // Show a loading message while the API responds.
        searchStatus.textContent = "Searching for books...";

        // Clear results from the previous search.
        resultsContainer.replaceChildren();

        // Prevent repeated clicks while the request is running.
        searchButton.disabled = true;

        // Create the API parameters.
        const parameters = new URLSearchParams({

            // The topic or title entered by the visitor.
            q: searchTerm,

            // Request only the information needed for the book cards.
            fields: "key,title,author_name,first_publish_year,cover_i",

            // Limit the response to eight books.
            limit: "8"

        });

        // Build the complete API request URL.
        const apiURL =
            "https://openlibrary.org/search.json?" + parameters.toString();

        try {

            // Send a request to the external Open Library API.
            const response = await fetch(apiURL, {
                headers: {
                    "Accept": "application/json"
                }
            });

            // Check whether the API request was successful.
            if (!response.ok) {
                throw new Error("The book service is temporarily unavailable.");
            }

            // Convert the API response into JavaScript data.
            const data = await response.json();

            // Make sure the response contains a valid results array.
            const books = Array.isArray(data.docs) ? data.docs : [];

            // Handle searches that return no books.
            if (books.length === 0) {

                searchStatus.textContent =
                    "No books were found. Try another search topic.";

                return;
            }

            // Display the number of books returned by the API.
            searchStatus.textContent =
                "Found " + books.length + " book suggestions.";

            // Create a card for each book returned by the API.
            books.forEach(function (book) {

                // Create the main book card.
                const card = document.createElement("article");
                card.className = "book-card";

                // Create the book cover image when a cover is available.
                if (book.cover_i) {

                    const cover = document.createElement("img");

                    cover.src =
                        "https://covers.openlibrary.org/b/id/" +
                        book.cover_i + "-M.jpg";

                    cover.alt = "Cover of " + (book.title || "this book");

                    // Hide broken or unavailable cover images.
                    cover.addEventListener("error", function () {
                        cover.hidden = true;
                    });

                    card.appendChild(cover);
                }

                // Create the area containing the book information.
                const information = document.createElement("div");
                information.className = "book-information";

                // Display the book title safely.
                const title = document.createElement("h3");
                title.textContent = book.title || "Untitled book";

                information.appendChild(title);

                // Display the author when available.
                const author = document.createElement("p");

                author.textContent = "Author: " +
                    (Array.isArray(book.author_name)
                        ? book.author_name.join(", ")
                        : "Not listed");

                information.appendChild(author);

                // Display the first publication year when available.
                const year = document.createElement("p");

                year.textContent = "First published: " +
                    (book.first_publish_year || "Not listed");

                information.appendChild(year);

                // Create a link to the book's Open Library page.
                if (
                    typeof book.key === "string" &&
                    (book.key.startsWith("/works/") ||
                    book.key.startsWith("/books/"))
                ) {

                    const link = document.createElement("a");

                    link.href = "https://openlibrary.org" + book.key;
                    link.textContent = "View Book";
                    link.target = "_blank";
                    link.rel = "noopener noreferrer";

                    information.appendChild(link);
                }

                // Add the information to the card.
                card.appendChild(information);

                // Add the completed card to the results area.
                resultsContainer.appendChild(card);

            });

        } catch (error) {

            // Display a helpful message if the API request fails.
            console.error("Open Library API error:", error);

            searchStatus.textContent =
                "We couldn't retrieve books right now. Please try again.";

        } finally {

            // Allow another search after the request finishes.
            searchButton.disabled = false;

        }

    }

});
