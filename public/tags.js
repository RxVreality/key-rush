// What kind of game is in the box. `paint` is the colour of its tape.
export const TAGS = {
  vr: { name: 'VR', badge: 'VR', paint: 'blue', legend: '<b>Blue tape is a VR game.</b> Have a headset ready before you race for one.', note: '<b>VR game.</b> You’ll want a headset.' },
  both: { name: 'VR optional', badge: 'VR optional', paint: 'green', legend: '<b>Green tape works with or without VR.</b>', note: '<b>VR optional.</b> It plays on a normal screen too.' },
  nonvr: { name: 'Non-VR', badge: 'Non-VR', paint: 'white', legend: '<b>White tape is a non-VR game.</b> No headset needed.', note: '<b>Non-VR game.</b> No headset needed.' },
  mystery: { name: 'Mystery', badge: 'Mystery', paint: 'red', legend: '<b>Red tape is a mystery game.</b> It could be anything, and it may not be VR.', note: '<b>Mystery game.</b> It could be anything, and it may not be VR.' },
  '': { name: 'Don’t say', badge: '', paint: 'blue', legend: '', note: '' },
};
