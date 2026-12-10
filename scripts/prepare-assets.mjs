import { mkdir, writeFile } from 'node:fs/promises';
for (const project of ['human-ai-ethics', 'multimodal-play', 'pudding', 'considerate-listener']) {
  for (const folder of ['screenshots', 'process', 'videos', 'documents', 'downloads']) {
    const path = `public/assets/projects/${project}/${folder}`;
    await mkdir(path, { recursive: true });
    await writeFile(`${path}/.gitkeep`, '');
  }
}
for (const path of ['public/assets/explorations', 'public/assets/profile']) {
  await mkdir(path, { recursive: true });
  await writeFile(`${path}/.gitkeep`, '');
}
console.log('Asset directories ready.');
