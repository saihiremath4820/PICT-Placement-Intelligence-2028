# Put this as a new GitHub repository

This folder is a standalone project. Do not copy it into CampusHive, Opportunex, or any other existing repository.

1. On GitHub, create a **new empty repository** named `PICT-Placement-Intelligence-2028` (Private is recommended while student-level data is being reviewed).
2. Extract this ZIP into a new local folder, for example `D:\Projects\PICT-Placement-Intelligence-2028`.
3. Open PowerShell in that folder and run:

   ```powershell
   git init
   git add .
   git commit -m "chore: initialize PICT 2028 placement intelligence portal"
   git branch -M main
   git remote add origin https://github.com/<your-github-username>/PICT-Placement-Intelligence-2028.git
   git push -u origin main
   ```

4. Confirm `.env`, private student imports, official roster exports and raw WhatsApp exports are not in the GitHub repository. The `.gitignore` already excludes the expected local paths.

The GitHub repository must be created separately because the connected GitHub action available in this session can inspect and update existing repositories, but cannot create a brand-new repository.
