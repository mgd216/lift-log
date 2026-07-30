# LiftLog 🏋️‍♂️

LiftLog is a premium, mobile-first Progressive Web App (PWA) designed to track your workouts, manage custom routines, view workout history, log body measurements, and track fitness assessments. It features a modern, high-performance dark-themed UI built with Next.js, React, Tailwind CSS, Lucide icons, and Firebase.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
  - [1. Checkout the Code](#1-checkout-the-code)
  - [2. Firebase Setup](#2-firebase-setup)
  - [3. Configure Environment Variables](#3-configure-environment-variables)
  - [4. Install Dependencies \& Run Locally](#4-install-dependencies--run-locally)
- [How to Save to Home Screen (PWA)](#how-to-save-to-home-screen-pwa)
  - [Apple iOS (Safari)](#apple-ios-safari)
  - [Android (Google Chrome)](#android-google-chrome)
- [Project Commands](#project-commands)

---

## Features

- **Workout Tracker**: Real-time logging of exercises, sets, repetitions, and weight.
- **Progressive Web App (PWA)**: Desktop/mobile standalone installs, cache support, offline capability, and mobile navigation layouts.
- **Custom Exercises & Templates**: Build your own exercise library and workout routines.
- **Fitness Assessments**: Track assessments (e.g., strength, conditioning, flexibility) and automatically compare results against standard age/gender norms.
- **Workout History**: Interactive history logs showing previous workouts, reps, and tonnage details.
- **Profile & Customization**: Individual user profiles with customized experience and metric preferences.

---

## Tech Stack

- **Framework**: [Next.js](https://nextjs.org/) (React 19, App Router)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Database & Auth**: [Firebase](https://firebase.google.com/) (Firestore, Firebase Authentication)
- **PWA Service Worker**: `@ducanh2912/next-pwa`
- **Icons**: `lucide-react`

---

## Getting Started

### 1. Checkout the Code

Clone the repository to your local machine using Git:

```bash
git clone https://github.com/your-username/lift-log.git
cd lift-log
```

### 2. Firebase Setup

LiftLog relies on Firebase for user authentication and data persistence. To set up your own Firebase instance:

1. **Create a Firebase Account**:
   - Go to the [Firebase Console](https://console.firebase.google.com/).
   - Sign in with your Google account.

2. **Create a Firebase Project**:
   - Click **Add project** (or **Create a project**).
   - Enter a project name (e.g., `LiftLog`) and click **Continue**.
   - Enable or disable Google Analytics as desired, then click **Create project**. Wait for the project setup to complete.

3. **Register a Web App**:
   - In your Firebase Project Overview dashboard, click the **Web (`</>`)** icon.
   - Enter an app nickname (e.g., `LiftLog Web App`).
   - Click **Register app**.

4. **Get Credentials**:
   - Firebase will display a code snippet containing a `firebaseConfig` object.
   - Copy the values for the following properties to use in your environment variables:
     - `apiKey`
     - `authDomain`
     - `projectId`
     - `storageBucket`
     - `messagingSenderId`
     - `appId`

5. **Configure Firebase Services**:
   - **Authentication**: Go to *Build > Authentication* in the left menu, click **Get Started**, enable the **Email/Password** provider (and any other providers you wish to support), and click **Save**.
   - **Firestore Database**: Go to *Build > Firestore Database*, click **Create database**, select a database location close to you, select **Start in production mode** (or test mode), and click **Create**.
   - **Security Rules**: You can deploy the rules in [firestore.rules](file:///Users/mattduvall/dev/lift-log/firestore.rules) via the Firebase CLI, or copy-paste its contents into the **Rules** tab of your Firestore Database console.

### 3. Configure Environment Variables

Create environment configuration files to keep your secrets secure and out of version control.

1. **Copy the example template**:
   Ensure you have a `.env.example` template file in the root directory. It contains placeholder keys with no values:
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
   NEXT_PUBLIC_FIREBASE_APP_ID=
   ```

2. **Create your local configurations**:
   Create a new file named `.env.local` in the root of the project and paste your actual Firebase credentials:
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=YOUR_API_KEY
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=YOUR_AUTH_DOMAIN
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=YOUR_PROJECT_ID
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=YOUR_STORAGE_BUCKET
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=YOUR_MESSAGING_SENDER_ID
   NEXT_PUBLIC_FIREBASE_APP_ID=YOUR_APP_ID
   ```
   > [!IMPORTANT]
   > Do **not** commit `.env.local` to Git. It contains sensitive keys and is ignored by default in `.gitignore`.

### 4. Install Dependencies & Run Locally

This project uses `pnpm` for package management.

```bash
# Install dependencies
pnpm install

# Start the development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## How to Save to Home Screen (PWA)

LiftLog is fully optimized as a Progressive Web App (PWA). You can install it on your mobile device's home screen to run in fullscreen mode, like a native app.

### Apple iOS (Safari)

1. Open **Safari** on your iPhone or iPad.
2. Navigate to your hosted LiftLog URL.
3. Tap the **Share** button (the square icon with an arrow pointing upward) in the browser toolbar.
4. Scroll down the share sheet and tap **Add to Home Screen**.
5. Give the app a name (e.g., `LiftLog`) and tap **Add** in the top-right corner.
6. The LiftLog icon will now appear on your home screen. Tapping it will open the app in full-screen standalone mode.

### Android (Google Chrome)

1. Open **Google Chrome** on your Android device.
2. Navigate to your hosted LiftLog URL.
3. Tap the **Menu** icon (three vertical dots) in the top-right corner of Chrome.
4. Select **Add to Home Screen** or **Install app** (depending on your device's browser version).
5. Follow the prompt by tapping **Add** or **Install** to confirm.
6. The app will be placed on your home screen and added to your app drawer, running as a standalone app when opened.

---

## Project Commands

Here are the scripts available in `package.json`:

- `pnpm dev`: Runs the development server on `localhost:3000`.
- `pnpm build`: Compiles and optimizes the Next.js project for production deployment.
- `pnpm start`: Runs the built production server locally.
- `pnpm lint`: Runs ESLint to check for code issues.
