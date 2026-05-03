import {makeProject} from '@motion-canvas/core';

import chats from './scenes2/chats?scene';
import subscribe from './scenes2/subscribe?scene';
import payment from './scenes2/payment?scene';
import finale from './scenes2/finale?scene';

export default makeProject({
  scenes: [chats, subscribe, payment, finale],
});
