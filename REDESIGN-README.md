# University Note Hub — Modern UI redesign

This archive contains your existing React/Vite project with a unified minimal redesign applied across the main pages.

## What changed
- A consistent navy / soft-white / muted-blue design system with warm gold accents.
- Responsive navigation with clearer labels and account actions.
- Updated homepage hero, search, filters, statistics and resource cards.
- Consistent styling for sign-in, sign-up, password reset, upload, queries, profile, resource details, ratings and comments.
- Existing Firebase, Firestore, Cloudinary and routing logic has been retained rather than replaced.

## Apply the redesign
1. Make a backup of your current `university-resource-hub` folder.
2. Extract this ZIP.
3. Copy the contents of the extracted `university-resource-hub-redesign` folder into your existing project folder, allowing the files to be replaced.
4. Keep your existing `.env` file. It is intentionally NOT included in this archive.
5. Do not copy `node_modules` from anywhere.
6. Open a terminal in the project folder and run:
   ```bash
   npm install
   npm run dev
   ```
7. Open the local address Vite prints. Hard-refresh the browser with `Ctrl + Shift + R`.

## Important
- Your Firebase project, Cloudinary settings, and existing Firestore data are not changed by this UI update.
- No Firestore security rules or database schema have been changed.
- Some features depend on your existing Firebase security rules and Cloudinary unsigned upload preset.
- The app still uses your existing logo path in `Home.jsx`: `/comilla-university-logo.webp`. Ensure that exact file exists inside `public/`. If your actual logo has a different filename, update that `src` path to match it.
- This archive excludes `.env`, `.git`, `node_modules`, and build output for safety and size. Do not delete your original `.env`.
