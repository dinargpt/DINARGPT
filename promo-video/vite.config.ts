import {defineConfig} from 'vite';
import motionCanvas from '@motion-canvas/vite-plugin';

export default defineConfig({
  plugins: [
    motionCanvas({
      project: ['./src/project.ts', './src/project2.ts', './src/project3.ts', './src/project4.ts'],
    }),
  ],
});
