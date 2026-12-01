# Use React, Fastify, and JSON for the Movie Rental MVP

Use React for the browser UI, Fastify for the API, and a JSON file for persistence. The owner selected this stack for a small Movie Rental project. JSON keeps local setup small and makes demo data easy to reset.

React reads and changes rental state through Fastify. Fastify owns the JSON file and is the sole writer. Run the MVP with one API process. Serialize read–validate–write operations and atomically replace the JSON file on successful updates so concurrent requests cannot create duplicate rentals and failed writes preserve the last saved state.

Use Node.js for Fastify. The proposed local setup uses a seeded catalog and a writable, untracked runtime JSON file. Choose the build tool, package versions, and hosting when their setup is needed. Multi-instance hosting would require a shared persistence mechanism.
