import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const SVG_TEMPLATE = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <!-- Background linear gradient (zinc-900 to zinc-950 matching the app UI) -->
    <linearGradient id="bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#18181b" />
      <stop offset="100%" stop-color="#09090b" />
    </linearGradient>
    <!-- Radial blue glow behind the barbell -->
    <radialGradient id="glow-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.35" />
      <stop offset="100%" stop-color="#3b82f6" stop-opacity="0" />
    </radialGradient>
  </defs>

  <!-- Solid background for PWA maskable icon compliance -->
  <rect width="512" height="512" fill="url(#bg-grad)" />

  <!-- Premium Radial Glow -->
  <circle cx="256" cy="256" r="220" fill="url(#glow-grad)" />

  <!-- Barbell Graphic (Lucide Dumbbell paths scaled up with perfect padding) -->
  <g transform="translate(106, 106) scale(12.5)" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="m6.5 6.5 11 11"/>
    <path d="m21 21-1-1"/>
    <path d="m3 3 1 1"/>
    <path d="m18 22 4-4a6 6 0 1 0-8-8l-4 4a6 6 0 1 0 8 8Z"/>
    <path d="m2 10 4-4a6 6 0 1 1 8 8l-4 4a6 6 0 1 1-8-8Z"/>
  </g>
</svg>
`;

async function main() {
  const svgBuffer = Buffer.from(SVG_TEMPLATE);
  
  // Output targets
  const targets = [
    { filePath: 'public/favicon.png', size: 64 },
    { filePath: 'public/icon-192.png', size: 192 },
    { filePath: 'public/icon-512.png', size: 512 },
    { filePath: 'src/app/favicon.ico', size: 32 } // Write 32x32 PNG to favicon.ico for browser compatibility
  ];
  
  console.log('Generating premium barbell icons...');
  
  for (const target of targets) {
    const dir = path.dirname(target.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    await sharp(svgBuffer)
      .resize(target.size, target.size)
      .png()
      .toFile(target.filePath);
      
    console.log(` Generated: ${target.filePath} (${target.size}x${target.size})`);
  }
  
  console.log('All icons generated successfully!');
}

main().catch(err => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
