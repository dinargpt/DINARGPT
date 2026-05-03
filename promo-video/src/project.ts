import {makeProject} from '@motion-canvas/core';

import intro from './scenes/intro?scene';
import features from './scenes/features?scene';
import cta from './scenes/cta?scene';

export default makeProject({
  scenes: [intro, features, cta],
});
