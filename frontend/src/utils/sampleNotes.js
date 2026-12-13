/**
 * Generate crisp synthetic notebook note PNG files right in the browser
 * so users on GitHub Pages or local setups can test multi-line OCR in one click.
 */
export const SAMPLE_NOTES = [
  {
    id: "lecture",
    title: "AI Lecture Notes",
    subtitle: "Multi-line study sheet",
    lines: [
      "CS-402: Vision Transformers for OCR",
      "1. Split multi-line pages at density valleys.",
      "2. Normalize shadows using CLAHE filtering.",
      "3. Decode text sequences via beam search.",
      "Target accuracy: 94.5% on IAM benchmark.",
    ],
  },
  {
    id: "meeting",
    title: "Project Action Items",
    subtitle: "Checklist & deadlines",
    lines: [
      "Sprint Review - December 13, 2026",
      "- Ship multi-page PDF support",
      "- Verify GitHub Pages browser fallback",
      "- Run automated pytest CI suite",
      "Owner: Rishi Sharma (Priority: High)",
    ],
  },
];

export function createSampleNoteFile(sampleId = "lecture") {
  const sample = SAMPLE_NOTES.find((s) => s.id === sampleId) || SAMPLE_NOTES[0];
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 520;
  const ctx = canvas.getContext("2d");

  // Warm notebook paper background + faint ruled lines
  ctx.fillStyle = "#fcfbf7";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.5;
  for (let y = 105; y < 480; y += 72) {
    ctx.beginPath();
    ctx.moveTo(50, y);
    ctx.lineTo(910, y);
    ctx.stroke();
  }

  // Left margin line
  ctx.strokeStyle = "#fca5a5";
  ctx.beginPath();
  ctx.moveTo(95, 30);
  ctx.lineTo(95, 490);
  ctx.stroke();

  // Clear dark ink lines with natural slight tilt/variation
  ctx.fillStyle = "#1e293b";
  ctx.font = "italic 30px Georgia, 'Times New Roman', serif";
  sample.lines.forEach((line, idx) => {
    ctx.fillText(line, 120, 95 + idx * 72);
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Could not generate sample note image."));
        return;
      }
      resolve(new File([blob], `sample_${sample.id}.png`, { type: "image/png" }));
    }, "image/png");
  });
}
