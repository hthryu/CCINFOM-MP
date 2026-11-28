# Sulyap – Manila College Dating Management System

Sulyap is a college dating management system that allows users to create profiles, manage their interests, discover compatible matches, submit reports, and access premium features. It also includes an administrator dashboard for managing user records, payments, tickets, and reports.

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

The database must be running before starting the application.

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

## 5. Run the Application

Open CMD or the VS Code terminal.

Make sure you are inside the project directory, then execute:

```bash
npm run dev
```

Wait until the server successfully starts.

## 6. Open the Website

Open your preferred web browser and visit:

**http://localhost:6767**

The Sulyap login page should appear.

## 7. Administrator Login

Use the following credentials to access the administrator dashboard:

| Field | Credentials |
|---|---|
| Email | admin@gmail.com |
| Password | 123 |

**Note:** These are demonstration credentials for the local project setup. The administrator account must already exist in the database. If it is not included in the SQL setup script, create it using the project's supported account initialization process.

For security, replace the demonstration password before deploying the application outside a local development environment.

## 8. Running the Project Again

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

## Troubleshooting

| Problem | Possible Solution |
|---|---|
| `npm install` fails | Check your Node.js and npm installation. |
| Database connection error | Check MySQL and your `.env` configuration. |
| Website cannot be reached | Make sure `npm run dev` is running successfully. |
| Admin login fails | Verify that the administrator account exists in the database. |
| Port already in use | Check whether another application is using port `6767`. |

## Project Information

**Project Name:** Sulyap  
**Database:** Manila_College_Dating_MS  
**Backend:** Node.js and Fastify  
**Database Management System:** MySQL  
**Development Command:** `npm run dev`  
**Local Website:** http://localhost:6767
