# Mini-LMS

A database-backed university learning portal for students.

## Stack

- Frontend: React + Vite
- Backend: Node.js + Express
- Database: SQLite with relational tables for students, subjects, enrollments, and resources

## Run

### One-click Windows launch

Install Node.js LTS once, then double-click `Start-Mini-LMS.bat` in the project folder. It installs missing dependencies, starts both servers, and opens Chrome at http://localhost:5173.

Keep the two server windows open while using the website.

### Create the desktop button on another computer

After extracting the ZIP, double-click `Create-Mini-LMS-Shortcut.bat`. It creates a `Mini-LMS` shortcut on that computer's desktop. The user can then launch the project by double-clicking the shortcut.

```powershell
cd Backend
npm install
$env:JWT_SECRET = node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64'))"
npm start
```

In a second terminal:

```powershell
cd Frontend
npm install
npm run dev
```

Open http://localhost:5173.

The backend requires `JWT_SECRET`. The command above generates a random key for local development. Set a stable, securely generated value in the environment for deployments so sessions remain valid across restarts. The one-click launcher generates a temporary key automatically when `JWT_SECRET` is not already set.

Demo login: roll number `23CS001`, password `password123`.

Students receive subjects for their branch. During registration, include the branch code in the roll number, such as `23CS001`, `23IT001`, `23AI001`, `23CYBER001`, or `23DS001`.
