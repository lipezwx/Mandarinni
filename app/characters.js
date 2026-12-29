// The three buddies: mandarin, tomato and lemon.
// They are one character in three bodies. The face below, every expression and every spring in scene.js are
// shared, so all of them blink, giggle, stretch and doze off the same way. What changes is the fruit under the
// face (shape, skin, what grows on top) and the accent colours it gives the whole interface.

// The face, in the same coordinates as scripts/make-icons.py (a 1184 x 1120 drawing box)
export const FACE = {
  pupilL: 'M268,330 C265,270 340,255 390,295 C450,345 495,420 505,500 C510,545 505,575 520,590 C535,605 565,615 562,628 C555,640 530,615 500,605 C460,592 420,598 385,612 C355,625 340,650 325,648 C310,645 345,610 352,580 C360,545 345,500 340,475 C335,455 360,440 378,432 C390,425 380,412 355,408 C320,400 300,395 290,380 C275,360 268,345 268,330 Z',
  pupilR: 'M715,300 C712,245 790,228 845,268 C905,315 945,390 955,470 C960,510 958,540 972,560 C985,575 1015,585 1010,597 C1003,608 985,585 955,575 C915,562 870,565 835,578 C805,590 790,620 776,615 C765,610 795,585 800,560 C808,520 796,470 795,445 C795,420 815,405 828,398 C838,390 828,380 805,378 C770,374 745,362 732,345 C720,328 715,315 715,300 Z',
  archL: 'M172,326 C160,240 200,150 275,143 C352,136 422,196 468,276',
  archR: 'M624,298 C610,228 642,112 712,108 C782,104 862,152 914,242',
  nose: 'M654,612 C702,598 746,616 749,660 C751,700 712,722 642,726',
  smile: 'M388,786 C424,868 522,928 640,931 C760,934 858,878 904,772',
  flickL: 'M330,802 Q368,798 388,786 Q392,756 406,736',
  flickR: 'M958,752 Q926,748 904,772 Q896,742 872,720',
  mouth: 'M388,786 C424,938 522,1008 640,1011 C760,1014 858,948 904,772 Q646,802 388,786 Z',
  tongue: 'M520,975 Q540,905 646,900 Q752,905 772,975 C730,1000 690,1006 646,1006 C600,1006 560,1000 520,975 Z',
  closedL: 'M325,640 Q440,570 562,628', closedR: 'M776,612 Q890,548 1010,597',
  happyL: 'M330,610 Q445,455 556,605', happyR: 'M780,590 Q892,440 1004,585',
  strainL: 'M350,455 L490,530 L350,605', strainR: 'M990,435 L850,510 L990,585'
};

// accent: [accent, hot] for focus, short break and long break.
// shape:  an ellipsoid with these radii. Each pole can grow a tip (height > 0) or sink into a dimple (< 0); the
//         second number is how tight it is. ribs: how deep the grooves that run down from the top are.
// face:   its size on this fruit and how far it moves up. crown: where the stem starts.
// span:   space it needs below and above its centre, and its width, so it can be made as big as the screen allows.
// ring:   size of the progress ring around it.
// skin:   colours from top to bottom, a tint around the poles [top, bottom, tightness], pores [tint, gloss].
export const CHARACTERS = {
  mandarin: {
    name: 'Mandarin',
    accent: [['#ff9a3c', '#ff4f5e'], ['#c6e86a', '#46d6a0'], ['#ff9f7a', '#d8579f']],
    shape: { radii: [1.02, 0.9, 0.96], top: [0, 14], bottom: [0, 14], ribs: 0, crown: 0.86 },
    face: { size: 1, y: 0 }, span: [0.92, 1.2, 2.1], ring: 1,
    skin: { top: '#ffad55', mid: '#f7862a', bottom: '#c94e14', poles: '#c94e14', polesK: [0, 0, 10], pores: [0.25, 1], gloss: 0.3, glint: 0.15, rim: '#ff8a3c', blush: '#ff4d5a' }
  },
  tomato: {
    name: 'Tomato',
    accent: [['#ff6f5b', '#ff2f6d'], ['#9fdc7c', '#35c48d'], ['#ff9db4', '#b45fd6']],
    shape: { radii: [1.07, 0.92, 1.01], top: [-0.09, 12], bottom: [-0.05, 14], ribs: 0.036, crown: 0.835 },
    face: { size: 1, y: -0.06 }, span: [0.9, 1.2, 2.2], ring: 1.04,
    skin: { top: '#ff6a4d', mid: '#ee3a2c', bottom: '#a3131f', poles: '#ff9a55', polesK: [0.45, 0, 9], pores: [0, 0], gloss: 0.42, glint: 0.3, rim: '#ff7a5c', blush: '#ff9a9a' }
  },
  lemon: {
    name: 'Lemon',
    accent: [['#ffdb4d', '#ff9d2e'], ['#8fe6a4', '#2fc4b2'], ['#ffc08a', '#ff7a6b']],
    shape: { radii: [0.93, 0.98, 0.9], top: [0.09, 42], bottom: [0.13, 46], ribs: 0, crown: 1.04 },
    face: { size: 0.94, y: 0.02 }, span: [1.12, 1.34, 1.92], ring: 1.06,
    skin: { top: '#ffee7a', mid: '#ffd326', bottom: '#e09a14', poles: '#b4d64c', polesK: [0.6, 0.5, 34], pores: [0.3, 1], gloss: 0.34, glint: 0.2, rim: '#ffb43c', blush: '#ff7a4d' }
  }
};

export const isCharacter = (id) => Object.hasOwn(CHARACTERS, id);

// Flat versions for the picker, drawn like the app icon
const INK = '#1a0c06';
const FLAT = {
  mandarin: {
    fill: ['#ffbd6b', '#f98a2c', '#d4561a'], cheek: '#ff5d5d', face: [51, 57.5, 0.0665],
    body: 'M50,19.5 C73,19.5 90.5,35.5 90.5,57 C90.5,78.5 73,94 50,94 C27,94 9.5,78.5 9.5,57 C9.5,35.5 27,19.5 50,19.5 Z',
    top: `<path d="M47.8,21.5 C47.5,16.5 48.5,13.5 50.5,12.2 C52.5,13.5 52.8,16.5 52.5,21.5 Z" fill="#7a4524"/><path d="M51.5,15.8 C56.5,7 67.5,5.5 74,9.6 C69.5,17.8 59.5,20 51.5,15.8 Z" fill="#6cc65c"/>`
  },
  tomato: {
    fill: ['#ff8468', '#f0402f', '#b3182a'], cheek: '#ffa6a0', face: [51, 60.5, 0.0665],
    body: 'M50,24.5 C56,20.5 66,19.5 74,23 C86,28.2 93,41 93,56.5 C93,79.5 74.5,93.5 50,93.5 C25.5,93.5 7,79.5 7,56.5 C7,41 14,28.2 26,23 C34,19.5 44,20.5 50,24.5 Z',
    top: `<path d="M50,22.5 C56,17 66,15.5 74.5,21 C67.5,20.8 62.5,23.5 59.5,27.3 C62.8,28.3 65.5,31 66.5,35.5 C61.5,32 56.5,30.5 52.8,30.7 C52.8,33.8 51.8,36.8 49.5,39.8 C47.8,36.8 47,33.8 47.2,30.7 C43.5,30.5 38.5,32 33.5,35.5 C34.5,31 37.2,28.3 40.5,27.3 C37.5,23.5 32.5,20.8 25.5,21 C34,15.5 44,17 50,22.5 Z" fill="#57b447"/><path d="M48,25 C47.8,18 48.5,12.5 52.5,8 L56.5,10 C53.5,14 52.5,19 52.5,25 Z" fill="#3f8f3a"/>`
  },
  lemon: {
    fill: ['#fff08a', '#ffd52e', '#e39a16'], cheek: '#ff8a5a', face: [51, 57.5, 0.062],
    body: 'M50,13 C53.8,13 55.5,16.5 59.5,19.5 C76,24.5 86.5,39 86.5,56 C86.5,73.5 76,86 60.5,90.5 C56.5,93 54,96 50,96 C46,96 43.5,93 39.5,90.5 C24,86 13.5,73.5 13.5,56 C13.5,39 24,24.5 40.5,19.5 C44.5,16.5 46.2,13 50,13 Z',
    top: `<path d="M48.3,15 L48.6,9.5 L52,9.5 L52,15 Z" fill="#7d6a2e"/><path d="M51.5,11.5 C57.5,3 70,2 78.5,7.5 C71.5,15.5 60,17 51.5,11.5 Z" fill="#4fa64a"/>`
  }
};
let uid = 0;
export function avatar(id) {
  const c = FLAT[id], n = ++uid, [fx, fy, fs] = c.face;
  return `<svg class="avatar" viewBox="0 0 100 100" aria-hidden="true"><defs>
    <radialGradient id="av${n}" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="${c.fill[0]}"/><stop offset=".5" stop-color="${c.fill[1]}"/><stop offset="1" stop-color="${c.fill[2]}"/></radialGradient></defs>
    <path d="${c.body}" fill="url(#av${n})"/>${c.top}
    <g transform="translate(${fx} ${fy}) scale(${fs}) translate(-588 -520)" fill="none" stroke="${INK}" stroke-width="42" stroke-linecap="round" stroke-linejoin="round">
      <g fill="${c.cheek}" stroke="none" opacity=".55"><ellipse cx="300" cy="700" rx="105" ry="72"/><ellipse cx="985" cy="680" rx="105" ry="72"/></g>
      <path d="${FACE.pupilL}${FACE.pupilR}" fill="${INK}" stroke-width="10"/>
      <path d="${FACE.archL}${FACE.archR}${FACE.nose}${FACE.smile}${FACE.flickL}${FACE.flickR}"/>
    </g></svg>`;
}

// The record in the music player: black vinyl with a slice of the character as its label
const polar = (r, deg) => [50 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(2)).join(' ');
const citrus = (rind, pith, flesh) => `<circle cx="50" cy="50" r="23" fill="${rind}"/><circle cx="50" cy="50" r="20.5" fill="${pith}"/>
  <g fill="${flesh}" stroke="${flesh}" stroke-width="1.6" stroke-linejoin="round">${[...Array(8)].map((_, i) => `<path d="M${polar(4.6, i * 45 + 22.5)} L${polar(17.6, i * 45 + 6)} A17.6 17.6 0 0 1 ${polar(17.6, i * 45 + 39)} Z"/>`).join('')}</g>`;
const SLICES = {
  mandarin: citrus('#f58220', '#ffe9c9', '#ff9f3f'),
  lemon: citrus('#f2c21a', '#fffbe0', '#ffe04a'),
  tomato: `<circle cx="50" cy="50" r="23" fill="#d92c26"/><circle cx="50" cy="50" r="20.5" fill="#ff7a62"/>${[...Array(5)].map((_, i) => `<g transform="rotate(${i * 72} 50 50)">
    <path d="M43.5 33.5 C46 31 54 31 56.5 33.5 C58.5 36.5 55 43 50 43 C45 43 41.5 36.5 43.5 33.5 Z" fill="#d8322a"/>
    <g fill="#ffe3a0"><ellipse cx="46.8" cy="36" rx=".9" ry="1.5"/><ellipse cx="50" cy="34.4" rx=".9" ry="1.5"/><ellipse cx="53.2" cy="36" rx=".9" ry="1.5"/><ellipse cx="50" cy="38.8" rx=".9" ry="1.5"/></g></g>`).join('')}`
};
export const record = (id) => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#0e0d0d"/>
  <g fill="none" stroke="#fff" stroke-width=".7">${[47, 43.5, 40, 36.5, 33, 29.5].map((r, i) => `<circle cx="50" cy="50" r="${r}" opacity="${i % 2 ? 0.07 : 0.13}"/>`).join('')}</g>
  ${SLICES[id]}<circle cx="50" cy="50" r="2.2" fill="#0e0d0d"/></svg>`;
