import fs from "fs";

const GLOBAL_DEFAULT_EXERCISES = [
  { id: "1", user_id: null, name: "Bench Press", category: "barbell", body_part: "chest" },
  { id: "2", user_id: null, name: "Squat", category: "barbell", body_part: "legs" },
  { id: "3", user_id: null, name: "Deadlift", category: "barbell", body_part: "legs" },
  { id: "4", user_id: null, name: "Overhead Press", category: "barbell", body_part: "shoulders" },
  { id: "5", user_id: null, name: "Bicep Curl", category: "dumbbell", body_part: "arms" },
  { id: "6", user_id: null, name: "Lat Pulldown", category: "machine", body_part: "back" },
  { id: "7", user_id: null, name: "Tricep Pushdown", category: "machine", body_part: "arms" }
];

async function seed() {
  console.log("Loading credentials from firebase-tools config...");
  const configContent = fs.readFileSync("/Users/mattduvall/.config/configstore/firebase-tools.json", "utf8");
  const config = JSON.parse(configContent);
  
  let accessToken = config.tokens.access_token;
  
  // Refresh token if needed
  const expiresAt = config.tokens.expires_at;
  const now = Date.now();
  
  if (now >= expiresAt) {
    console.log("Access token expired, refreshing...");
    // Firebase CLI client ID and secret
    const clientId = "563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com";
    const refreshToken = config.tokens.refresh_token;
    
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: "refresh_token",
        refresh_token: refreshToken
      })
    });
    
    if (!response.ok) {
      throw new Error(`Failed to refresh token: ${response.statusText}`);
    }
    
    const data = await response.json();
    accessToken = data.access_token;
    console.log("Token refreshed successfully.");
  }

  const projectId = "simplegym-c41dd";
  console.log("Seeding default exercises into global collection via REST API...");

  for (const ex of GLOBAL_DEFAULT_EXERCISES) {
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/exercises/${ex.id}`;
    
    // Map object to Firestore REST structure
    const body = {
      fields: {
        id: { stringValue: ex.id },
        user_id: { nullValue: null },
        name: { stringValue: ex.name },
        category: { stringValue: ex.category },
        body_part: { stringValue: ex.body_part }
      }
    };

    const res = await fetch(url, {
      method: "PATCH",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Failed to seed ${ex.name}: ${res.statusText} - ${errText}`);
    }

    console.log(`Successfully seeded: ${ex.name}`);
  }

  console.log("Seeding completed successfully!");
}

seed().catch((err) => {
  console.error("Error during seeding:", err);
  process.exit(1);
});
