# Reasons-To-Keep-Going

# Reasons To Keep Going

**Find Hope. Speak Up. Get Support. Help Someone.**

Reasons To Keep Going is a mental health awareness and suicide prevention educational project designed to encourage hope, connection, and access to support resources.

The platform provides visitors with opportunities to reflect, discover encouraging content, explore reading resources, and learn how to support someone experiencing difficult moments.

## Project Goals

- Encourage individuals to find hope during difficult moments.
- Provide a space for guided personal reflection.
- Connect visitors with reliable support and crisis resources.
- Encourage kindness and community through moderated Letters of Hope.
- Help people learn how to support others.

## Website Features

### 1. Find Hope
Provides encouraging messages and reminders about resilience, personal growth, and the possibilities ahead.

### 2. Speak Up
Offers guided reflection prompts that help visitors organize their thoughts and express themselves.

### 3. Get Support
Provides information about support services and crisis resources.

### 4. Help Someone
Offers guidance on listening, showing compassion, and helping someone connect with appropriate support.

### 5. Letters of Hope
Allows visitors to submit encouraging letters anonymously for moderator review. Only approved letters appear in the public library.

The submission system includes:
- Supabase database integration.
- Moderator approval and rejection.
- Cloudflare Turnstile CAPTCHA verification.
- Server-side submission validation.
- Rate limiting to reduce spam and abuse.

### 6. Reading Resources
Integrates the Open Library Search API to help visitors discover books related to hope, resilience, and personal development.

Visitors can search for topics and receive book information, including titles, authors, publication years, and available cover images.

## Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Styling and responsive layouts |
| JavaScript | Interactive features and API requests |
| Supabase | Database and backend services |
| Supabase Edge Functions | Server-side submission and moderation logic |
| Cloudflare Turnstile | CAPTCHA and bot protection |
| Open Library API | External book search integration |
| GitHub | Source code management |

## External API Integration

The project uses the Open Library Search API.

**API endpoint:**

`https://openlibrary.org/search.json`

The website uses JavaScript's `fetch()` method to send search requests and retrieve JSON responses.

The returned information is processed and displayed dynamically on the Find Hope page.

No API key is required for this search integration.

## Database and Security

Supabase manages the Letters of Hope submission and moderation workflow.

Submitted letters are initially stored with a pending status. Authorized moderators can approve or reject submissions through a private moderation dashboard.

Only approved letters are available through the public reading interface.

Security measures include:
- Row Level Security (RLS).
- Server-side input validation.
- CAPTCHA verification.
- Rate limiting.
- Private moderator authorization.
- Server-side use of privileged database credentials.

Sensitive credentials, particularly the Supabase service role key and CAPTCHA secret, must never be placed in frontend JavaScript or committed to the public repository.

## Running the Project Locally

1. Clone or download the repository.
2. Open the project folder in your code editor.
3. Configure the required Supabase frontend settings in `supabase-config.js`.
4. Start a local development server.
5. Open `index.html` through the local server.

For the existing development setup, the website has been tested using:

`http://127.0.0.1:5502/`

The Supabase Edge Functions and moderator account require their corresponding Supabase configuration.

## Project Structure

The project contains separate HTML pages, shared styling, JavaScript functionality, and backend integration files.

Important files include:

- `index.html` - Homepage.
- `hope.html` - Find Hope and Reading Resources.
- `speak.html` - Guided reflection.
- `support.html` - Support information.
- `help-someone.html` - Guidance for supporting others.
- `letters.html` - Letters of Hope.
- `moderation.html` - Private moderator dashboard.
- `moderation.js` - Moderator dashboard functionality.
- `moderation.css` - Moderator dashboard styling.
- `reading-resources.js` - Open Library API integration.
- `letters.js` - Letters of Hope functionality.
- `style.css` - Main website styling.
- `supabase-config.js` - Frontend Supabase configuration.

## Disclaimer

Reasons To Keep Going is an educational awareness project. It does not replace professional mental health care, therapy, or emergency services.

Visitors experiencing an emergency should contact emergency services. In the United States, the 988 Suicide & Crisis Lifeline is available by calling or texting 988.

## Project Mission

**Find Hope. Speak Up. Get Support. Help Someone.**

A reminder that every person deserves to be heard, supported, and treated with compassion.
