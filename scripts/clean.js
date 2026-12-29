import fs from 'node:fs';
// Vite مش بيفضّي dist على ويندوز لما مسار المشروع فيه عربي، فملفات البناء القديم كانت بتدخل الـAPK
const empty = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = `${dir}/${e.name}`; if (e.isDirectory()) { empty(p); fs.rmdirSync(p); } else fs.unlinkSync(p); } };
if (fs.existsSync('dist')) empty('dist');
