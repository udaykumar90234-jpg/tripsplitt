# TripSplit Setup Guide (Windows + VS Code, beginner friendly)

## 1. What you need
- Windows 10/11, a web browser, internet
- **Node.js (LTS)**: download from https://nodejs.org, run the installer, keep the defaults, then restart VS Code.
- **VS Code**: https://code.visualstudio.com
- (Later) a free GitHub account, and free Supabase and Vercel accounts.

Check Node is installed: open PowerShell and type
```
node -v
npm -v
```
Both should print version numbers.

## 2. Open the project
1. Right-click `TripSplit_Hackathon.zip` > **Extract All...**
2. Open VS Code > **File > Open Folder...** > choose the extracted `TripSplit_Hackathon` folder (the one containing `package.json`).
3. Open the terminal: **Terminal > New Terminal** (shortcut: Ctrl + `).

## 3. Install and run (local demo mode, no accounts needed)
In the VS Code terminal:
```
npm install
npm run dev
```
Open the address shown (usually http://localhost:5173). Click **See the Rajasthan demo**. Stop the server with Ctrl + C.
If PowerShell says scripts are disabled, run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, then retry.

## 4. Run the tests
```
npm test
```

## 5. Try collaboration locally
Open a second browser tab on the same address, sign up as another user, and join the trip using the 6-character code from the trip's Overview page. Each tab has its own login. Remember: local mode stores data only in this browser.

## 6. Set up Supabase (real multi-user, required for the final submission)
1. https://supabase.com > New project (save the database password somewhere safe; do not put it in the code).
2. Left menu **SQL Editor > New query**. Open `supabase/schema.sql` in VS Code, copy everything, paste, click **Run**. It should say Success.
3. **Authentication > Providers > Email**: switch **Confirm email** off (easier for judges to test).
4. **Project Settings > API**: copy **Project URL** and the **anon public** key.
5. In PowerShell inside the project folder: `copy .env.example .env`
6. Open `.env` in VS Code and paste the two values after the `=` signs. Do NOT use the service_role key.
7. Stop and restart `npm run dev`. The yellow "LOCAL DEMO MODE" banner disappears.
8. Sign up, then on the Dashboard click **Load demo** to create the Rajasthan trip.
9. Test with two different browsers (or one normal and one private window) using two accounts and the join code, to confirm real sync.

## 7. Build for production
```
npm run build
npm run preview
```

## 8. Put the code on GitHub
Install Git from https://git-scm.com, create an empty repository on github.com, then:
```
git init
git add .
git commit -m "TripSplit hackathon project"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
git push -u origin main
```
`.env` is ignored by `.gitignore`, so your keys are not uploaded. Check on GitHub that no `.env` file appears.

## 9. Deploy on Vercel (free)
1. https://vercel.com > sign in with GitHub > **Add New Project** > pick your repo.
2. Framework: Vite (auto). Under **Environment Variables** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Click **Deploy**. Open the URL, sign up, load the demo, and test every page.
4. Supabase > Authentication > URL Configuration: set Site URL to your Vercel URL.
(Netlify works too: build command `npm run build`, publish directory `dist`.)

## 10. Submit
Submit your public website URL and GitHub link on the official **Hack2Skill event submission page**. The problem statement does not give a portal link, so use the one shown on your Hack2Skill event dashboard or ask the organisers. Deadline: 8 December, 6:00 PM IST. Keep the site and Supabase project alive until evaluation ends (free Supabase projects pause after a week of inactivity; open the app once before judging).

## 11. Common problems
| Problem | Fix |
|---|---|
| `npm` is not recognized | Install Node.js, restart VS Code |
| Port already in use | Close the other terminal, or open the other address Vite prints |
| Blank page after deploy | Add the two environment variables, redeploy |
| "Invalid login" right after signup | Turn Confirm email off in Supabase, or confirm via the email |
| "Invalid join code" | Codes are 6 characters from the trip Overview page |
| Map shows no pin for a stop | Check the spelling, or you are offline |
| Expense: "not on the trip at that time" | Correct: that person joined later/left earlier. An admin can tick Admin override |
