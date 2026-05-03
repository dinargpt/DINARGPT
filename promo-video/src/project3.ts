import {makeProject} from '@motion-canvas/core';
import conversation from './scenes3/conversation?scene';
import ending from './scenes3/ending?scene';

export default makeProject({
  scenes: [conversation, ending],
});
