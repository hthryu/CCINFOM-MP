# Sulyap – Manila College Dating Management System

Sulyap is a college dating management system that allows users to create profiles, manage their interests, discover compatible matches, submit reports, and access premium features. It also includes an administrator dashboard for managing user records, payments, tickets, and reports.

## Features

**Users**
- Create an account, edit your profile, and update your interests.
- Generate ranked compatibility matches by reporting year.
- Click a match to view their profile card and a points breakdown of why you matched.
- Orientation and gender compatibility is checked in both directions, including Non-binary users.
- Report profiles by filing tickets, and track status and action taken of tickets filed by you and <ins>against</ins> you.
- Buy Premium once for lifetime access.
- Premium users see unlimited matches, a gold profile cover, and filters by school, relationship goal, and age range.
- Switch between light and dark mode.
- Works on desktop, tablet, and phone layouts.

**Administrators**
- Manage profiles, interests, finances, and tickets (view, edit, delete).
- Search, filter, sort, and paginate every table.
- Run bulk status updates and bulk deletes on selected records.
- Dashboard summary cards for users, premium share, unresolved tickets, and revenue.
- Dashboard charts for revenue, users by school, and tickets by category.
- Reports for monthly premium subscriptions, profile incidents, and match compatibility for any user and date range.

## Prerequisites

Before running the project, make sure you have installed:

- [Node.js](https://nodejs.org/) and npm
- [MySQL](https://dev.mysql.com/downloads/installer/)
- A code editor such as Visual Studio Code

## 1. Download or Clone the Project

Download the project or clone its repository.

Open the project folder in Visual Studio Code.

## 2. Install Dependencies

Open the terminal in Visual Studio Code or Command Prompt (CMD).

Navigate to the project directory:

```bash
cd path/to/Sulyap
```

Install the required dependencies:

```bash
npm install
```

This installs the packages listed in `package.json`.

## 3. Set Up the Database

1. Open MySQL Workbench.
2. Open the SQL script included in the project.
3. Execute the script to create the database and its tables.
4. Make sure the database is named:

```sql
Manila_College_Dating_MS
```

The database must be running before initializing the administrator account or starting the application.

## 4. Create the Environment File

Inside the main project folder, create a new file named:

```text
.env
```

Add your local MySQL connection details and application configuration.

Example:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=Manila_College_Dating_MS
SESSION_SECRET=replace_with_a_long_random_secret
```

**Important:** Use the environment variable names expected by your project's `db.js` and server configuration. Replace the example values with your own MySQL credentials.

Do not share or upload your `.env` file publicly.

## 5. Initialize the Administrator Account

After setting up the database and `.env` file, run:

```bash
npm run seed:admin
```

This initializes the administrator account in the database.

Default administrator credentials:

| Field | Credentials |
|---|---|
| Email | admin@gmail.com |
| Password | 123 |

The initialization script does not overwrite an existing administrator password.

## 6. Run the Application

Open CMD or the VS Code terminal.

Make sure you are inside the project directory, then execute:

```bash
npm run dev
```

Wait until the server successfully starts.

## 7. Open the Website

Open your preferred web browser and visit:

**http://localhost:6767**

The Sulyap login page should appear.

## 8. Administrator Login

Use the administrator credentials from Step 5 to access the administrator dashboard.

**Note:** These are demonstration credentials for the local project setup. For security, replace the demonstration password before deploying the application outside a local development environment.

## 9. Running the Project Again

Whenever you want to run Sulyap again:

1. Open the project folder.
2. Open CMD or the VS Code terminal.
3. Run:

```bash
npm run dev
```

4. Open your browser and visit:

```text
http://localhost:6767
```

You do not need to run `npm run seed:admin` every time. Only run it when setting up the administrator account for a new database.

## Troubleshooting

| Problem | Possible Solution |
|---|---|
| `npm install` fails | Check your Node.js and npm installation. |
| Database connection error | Check MySQL and your `.env` configuration. |
| Unknown database error | Make sure you executed the SQL setup script and used the correct database name. |
| Unknown column error during admin initialization | Make sure your database tables match the SQL script expected by the project. |
| Admin initialization fails | Check your database connection and verify that the `profiles` table has the required columns. |
| Admin login fails | Run `npm run seed:admin` and verify that the administrator account exists in the database. |
| Website cannot be reached | Make sure `npm run dev` is running successfully. |
| Port already in use | Check whether another application is using port `6767`. |

## Project Information

**Project Name:** Sulyap  
**Database:** Manila_College_Dating_MS  
**Backend:** Node.js and Fastify  
**Database Management System:** MySQL  
**Administrator Initialization:** `npm run seed:admin`  
**Development Command:** `npm run dev`  
**Local Website:** http://localhost:6767
