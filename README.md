# BMI & Fitness Goal Tracker

A web application for logging body weight, setting fitness goals, and tracking workouts in one place. Instead of keeping numbers in a notes app or spreadsheet, users can enter their data and see their progress on a chart right away.

**Team:** Matthew Muzik and Ryan Kirksey

## About the Project

A lot of people start tracking their weight or workouts and give up after a few weeks. Part of the reason is that spreadsheets are tedious to update, and a column of numbers does not make it easy to tell whether you are actually making progress. This project aims to fix that by giving users a simple place to log their data and get visual feedback every time they do.

The app is built for a single type of user. Each person signs in to their own account and only works with their own data, so there are no admin or shared roles.

## Features

- **Account sign up and login** so each user's data stays private
- **Weight log** where users can add, edit, and delete entries with a date, weight, and optional notes
- **Goal setting** for a target weight and target date
- **Progress chart** that updates as new entries are added, making it easy to see trends over time
- **Workout logger** that supports:
  - Strength training (sets, reps, and weight)
  - Cardio (duration and distance)
  - Preset categories such as chest, back, and legs, along with custom exercises
- **Streak calendar** in the style of the GitHub contribution graph, showing how consistently the user has logged over the past year

## Built With

The frontend is built with **Next.js** and React. The backend runs on **AWS Amplify**, which handles user login through Amazon Cognito, the API the app talks to, and hosting for the deployed site.

Data is stored in **Aurora Serverless MySQL**, a relational database with tables for profiles, weight entries, goals, exercises, and workouts. The API reaches the database through the RDS Data API, so the database stays private and never needs to be exposed to the internet. The database also pauses itself after a few minutes without any requests, which keeps the cost close to nothing when nobody is using the app. The first request after a pause takes around 15 seconds while it wakes up.

For the visual side, we use Chart.js for the progress chart and a calendar heatmap component for the streak tracker.

## Project Structure

```
amplify/
  auth/                   Login settings (Cognito)
  data/                   API definition: every query and mutation the app can call
  functions/fitness-api/  Backend code that runs the SQL for each API call
  database.ts             Which Aurora database the backend connects to
  backend.ts              Ties the pieces together and grants database access
app/                      Next.js pages, layout, and styles
database/
  schema.sql              Table definitions
  seed.sql                Preset exercise list
  run-sql.ts              Script for running the SQL files against the database
public/                   Static assets
amplify.yml               Build settings used by Amplify Hosting
```

## Getting Started

### Prerequisites

- Node.js 18 or later
- AWS credentials for the project's AWS account configured on your machine (the database lives in that account, so a personal AWS account will not be able to reach it)

### Running Locally

1. Clone the repository and install dependencies:

   ```bash
   git clone <repository-url>
   cd BMI-and-Fitness-Goal-Project
   npm install
   ```

2. Start a personal Amplify sandbox. This creates a temporary backend in your AWS account and generates the `amplify_outputs.json` file the app needs to connect to it:

   ```bash
   npx ampx sandbox
   ```

3. In a separate terminal, start the development server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

### Database Setup

The Aurora database and its tables already exist, so this is only needed when the schema changes or the database is rebuilt. Both files are safe to run more than once:

```bash
npx tsx database/run-sql.ts database/schema.sql database/seed.sql
```

### Deployment

The app is deployed through Amplify Hosting. Pushing to the connected branch triggers a new build using the settings in `amplify.yml`.

## Milestones

**Milestone 1**
- Complete the database schema and seed the default exercise list
- Set up Amplify with Cognito authentication and working API routes
- Build and connect the core frontend pages so the app works end to end

**Milestone 2**
- Finish the progress chart and streak calendar using live data from the backend
- Add goal setting logic
- Complete styling, deploy the final build, and test the full system

## Team Responsibilities

| Member | Focus |
| --- | --- |
| Matthew Muzik | Database schema, Amplify setup, and Cognito authentication |
| Ryan Kirksey | Frontend views, data entry forms, progress chart, and streak calendar |

Both members will work together on connecting the frontend and backend and on end to end testing.

## License

This project started from the AWS Amplify Next.js starter template, which is licensed under the MIT-0 License. See the [LICENSE](LICENSE) file for details.
