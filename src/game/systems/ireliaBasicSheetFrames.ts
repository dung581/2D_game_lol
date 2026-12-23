// Each film-based strike uses its own 4×2 atlas. Ground pivots for the
// airborne poses stay at the floor instead of tracking the raised boots.
export const IRELIA_BASIC_BODY_SRC = {
  down: '/assets/irelia/model/irelia-aa-whirl.webp',
  up: '/assets/irelia/model/irelia-aa-diagonal.webp',
} as const;

export const ATTACK_BODY_HEIGHT = { down: 382, up: 363 } as const;
export const ATTACK_FRAMES = {
  down: [
    [0, 0, 443, 443, 240, 427],
    [443, 0, 444, 443, 229, 427],
    [887, 0, 443, 443, 221, 427],
    [1330, 0, 444, 443, 238, 422],
    [0, 443, 443, 444, 247, 415],
    [443, 443, 444, 444, 247, 416],
    [887, 443, 443, 444, 239, 420],
    [1330, 443, 444, 444, 240, 428],
  ],
  up: [
    [0, 0, 443, 443, 273, 408],
    [443, 0, 444, 443, 257, 408],
    [887, 0, 443, 443, 232, 409],
    [1330, 0, 444, 443, 229, 408],
    [0, 443, 443, 444, 229, 404],
    [443, 443, 444, 444, 236, 405],
    [887, 443, 443, 444, 246, 405],
    [1330, 443, 444, 444, 242, 405],
  ],
} as const;
