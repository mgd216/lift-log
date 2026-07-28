const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { execSync } = require('child_process');
const { Firestore } = require('firebase-admin/firestore');

// Paths
const rawJsonPath = '/Users/mattduvall/.gemini/antigravity/brain/77395235-4e54-4cbf-83a9-fa8f6ff70d57/scratch/parsed_exercises.json';
const exercisesDir = '/Users/mattduvall/dev/lift-log/old-app/exercises';
const outputIconsDir = '/Users/mattduvall/dev/lift-log/public/exercise-icons';

// Ensure output directory exists
if (!fs.existsSync(outputIconsDir)) {
  fs.mkdirSync(outputIconsDir, { recursive: true });
}

// Map body part
const mapBodyPart = (raw) => {
  const clean = raw.toLowerCase().trim();
  if (clean === 'olvmnic') return 'olympic';
  if (clean === 'caro') return 'cardio';
  return clean;
};

// Mapped category
const mapCategory = (name, bodyPart) => {
  const n = name.toLowerCase();
  const bp = bodyPart.toLowerCase();
  if (bp === 'olympic') return 'olympic';
  if (bp === 'cardio') return 'cardio';
  if (bp === 'other') return 'other';
  if (n.includes('barbell')) return 'barbell';
  if (n.includes('dumbbell')) return 'dumbbell';
  if (n.includes('machine') || n.includes('plate loaded')) return 'machine';
  if (n.includes('cable')) return 'cables';
  return 'bodyweight';
};

// Slugify helper
const getSlug = (name) => {
  return name.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
};

async function run() {
  console.log('Reading parsed exercises list...');
  const exercises = JSON.parse(fs.readFileSync(rawJsonPath, 'utf8'));
  console.log(`Loaded ${exercises.length} exercises from JSON.`);

  // Initialize Firestore using the active gcloud credentials
  console.log('Retrieving active gcloud access token...');
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  console.log('Initializing Firestore client...');
  const { OAuth2Client } = require('google-auth-library');
  const authClient = new OAuth2Client();
  authClient.setCredentials({ access_token: token });

  const db = new Firestore({
    projectId: 'simplegym-c41dd',
    authClient: authClient
  });

  const batch = db.batch();
  const imageCache = {}; // Cache metadata to avoid reloading same image repeatedly
  let seededCount = 0;

  for (const ex of exercises) {
    const cleanName = ex.name.trim();
    const cleanBodyPart = mapBodyPart(ex.bodyPartRaw);
    const cleanCategory = mapCategory(cleanName, cleanBodyPart);
    const slug = getSlug(cleanName);
    
    // We only crop if the icon file doesn't exist yet (to avoid double crops for duplicates across screenshots)
    const iconFileName = `${slug}.png`;
    const iconPath = path.join(outputIconsDir, iconFileName);
    const iconUrl = `/exercise-icons/${iconFileName}`;
    
    // Perform cropping if not already done
    if (!fs.existsSync(iconPath)) {
      try {
        const imagePath = path.join(exercisesDir, ex.filename);
        
        // Cache height
        if (!imageCache[ex.filename]) {
          const meta = await sharp(imagePath).metadata();
          imageCache[ex.filename] = meta.height || 2868;
        }
        
        const imgHeight = imageCache[ex.filename];
        const yRowCenter = (ex.y_name + ex.y_cat) / 2;
        const yRowCenterPixel = Math.round((1.0 - yRowCenter) * imgHeight);
        
        // Crop width 160, height 150 centered at yRowCenterPixel
        // top starts 75px above center
        const top = yRowCenterPixel - 75;
        
        await sharp(imagePath)
          .extract({ left: 40, top: top, width: 160, height: 150 })
          .toFile(iconPath);
          
      } catch (err) {
        console.error(`Failed to crop icon for "${cleanName}":`, err.message);
      }
    }
    
    // Add to Firestore seeding batch
    const docRef = db.collection('exercises').doc(slug);
    batch.set(docRef, {
      id: slug,
      user_id: null,
      name: cleanName,
      category: cleanCategory,
      body_part: cleanBodyPart,
      icon_url: iconUrl
    });
    
    seededCount++;
    if (seededCount % 100 === 0) {
      console.log(`Processed ${seededCount} exercises...`);
    }
  }

  console.log('Committing batch to Firestore...');
  await batch.commit();
  console.log(`Seeding complete! Successfully seeded ${seededCount} exercises in Firestore.`);
}

run().catch(err => {
  console.error('Fatal error during seeding:', err);
  process.exit(1);
});
