import type { EnemyKind, OreId } from './types';
import { ORES } from './data';

type PaletteMap = Record<string, string>;

function makePixelCanvas(
  rows: string[],
  palette: PaletteMap,
): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0]?.length ?? 16;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

const spriteCache = new Map<string, HTMLCanvasElement>();

function cached(key: string, builder: () => HTMLCanvasElement): HTMLCanvasElement {
  let entry = spriteCache.get(key);
  if (!entry) {
    entry = builder();
    spriteCache.set(key, entry);
  }
  return entry;
}

// 16x16 Blacksmith character (2 walk frames)
export function getPlayerSprite(frame: 0 | 1, armorColor: string, accentColor: string): HTMLCanvasElement {
  return cached(`player_${frame}_${armorColor}_${accentColor}`, () => {
    const rows0 = [
      '.....oooooo.....',
      '....ohhhhhho....',
      '....ohhhhhho....',
      '....osssssso....',
      '....osesseso....',
      '....obbbbbbo....',
      '.....obbbbo.....',
      '...oowaaaawoo...',
      '..ossaaaaaaaso..',
      '..ossaaGGaaaso..',
      '...ooaaaaaaoo...',
      '....oaaaaaao....',
      '....oaa..aao....',
      '....obb..bbo....',
      '....odd..ddo....',
      '....ooo..ooo....',
    ];
    const rows1 = [
      '.....oooooo.....',
      '....ohhhhhho....',
      '....ohhhhhho....',
      '....osssssso....',
      '....osesseso....',
      '....obbbbbbo....',
      '.....obbbbo.....',
      '...oowaaaawoo...',
      '..ossaaaaaaaso..',
      '..ossaaGGaaaso..',
      '...ooaaaaaaoo...',
      '....oaaaaaao....',
      '....oaa..aao....',
      '...obb....bbo...',
      '...odd....ddo...',
      '...ooo....ooo...',
    ];
    return makePixelCanvas(frame === 0 ? rows0 : rows1, {
      o: '#161114',
      h: '#5c3322', // hair
      s: '#f1c29b', // skin
      e: '#1f1924', // eyes
      b: '#432518', // beard
      w: '#e2d9ce', // shirt collar/sleeves
      a: armorColor,
      G: accentColor,
      d: '#2c1f1a', // boots
    });
  });
}

// 16x16 Anvil
export function getAnvilSprite(): HTMLCanvasElement {
  return cached('anvil', () =>
    makePixelCanvas(
      [
        '................',
        '................',
        '................',
        '....oooooooooo..',
        '..ooHHHHHHHHHho.',
        '.oHHHHHHHHHhhoo.',
        '..oooHHHHHooo...',
        '.....oMMMo......',
        '.....oMMMo......',
        '....ooMMMoo.....',
        '...oMMMMMMMo....',
        '..oMMMMMMMMMo...',
        '..ooooooooooo...',
        '................',
        '................',
        '................',
      ],
      {
        o: '#131116',
        H: '#94a3b8',
        h: '#e2e8f0',
        M: '#475569',
      },
    ),
  );
}

// 16x16 Forge Furnace (2 ember frames)
export function getFurnaceSprite(frame: 0 | 1): HTMLCanvasElement {
  return cached(`furnace_${frame}`, () => {
    const rows =
      frame === 0
        ? [
            '....oooooooo....',
            '...osssssssso...',
            '..osssSSSSssso..',
            '..osSSSSSSSSso..',
            '.ossSSooooSSsso.',
            '.ossSoFFFFoSsso.',
            '.ossSoFYYFoSsso.',
            '.ossSoFFFFoSsso.',
            '.ossSoRYYRoSsso.',
            '.ossSoRRRRoSsso.',
            '.ossssoooosssso.',
            '.osssSSSSSSssso.',
            '.osssssssssssso.',
            '.oooooooooooooo.',
            '................',
            '................',
          ]
        : [
            '....oooooooo....',
            '...osssssssso...',
            '..osssSSSSssso..',
            '..osSSSSSSSSso..',
            '.ossSSooooSSsso.',
            '.ossSoRFFRoSsso.',
            '.ossSoFYYFoSsso.',
            '.ossSoYFFYoSsso.',
            '.ossSoFRRFoSsso.',
            '.ossSoRRRRoSsso.',
            '.ossssoooosssso.',
            '.osssSSSSSSssso.',
            '.osssssssssssso.',
            '.oooooooooooooo.',
            '................',
            '................',
          ];
    return makePixelCanvas(rows, {
      o: '#151014',
      s: '#57534e',
      S: '#78716c',
      F: '#f97316',
      Y: '#fde047',
      R: '#dc2626',
    });
  });
}

// 16x16 Uniform Ore Boulder (identical stone rock concealing a mixed ore deposit)
export function getMysteryOreRockSprite(): HTMLCanvasElement {
  return cached('mystery_ore_rock', () =>
    makePixelCanvas(
      [
        '................',
        '......oooo......',
        '....oorrrroo....',
        '...orRSSSsrrro..',
        '..orrSShhSsRro..',
        '..orrrSSSrrSSo..',
        '.orrRrrrrrrShSo.',
        '.orrSSrrrrrSSro.',
        '.orSShrrrrrrrro.',
        '.orrSSrrSSrrrrro',
        '.orrrrrSShSSrrro',
        '..orrrrrSSSrrro.',
        '..orrrrrrrrrrro.',
        '...ooooooooooo..',
        '................',
        '................',
      ],
      {
        o: '#151218',
        r: '#3f3f46',
        R: '#52525b',
        S: '#71717a',
        s: '#71717a',
        h: '#a1a1aa',
      },
    ),
  );
}

// Legacy alias kept for compatibility
export function getOreVeinSprite(_oreId: OreId): HTMLCanvasElement {
  return getMysteryOreRockSprite();
}

// 10x10 Ore Nugget pickup
export function getOrePickupSprite(oreId: OreId): HTMLCanvasElement {
  return cached(`pickup_${oreId}`, () => {
    const ore = ORES[oreId];
    return makePixelCanvas(
      [
        '...oooo...',
        '..oCHCCo..',
        '.oCHCCCCo.',
        '.oCCCCCCo.',
        '.oCCddCCo.',
        '..oddddo..',
        '...oooo...',
      ],
      {
        o: '#120f15',
        C: ore.color,
        H: ore.highlight,
        d: ore.rockTint,
      },
    );
  });
}

// 16x16 Wooden Exit Ladder
export function getExitLadderSprite(): HTMLCanvasElement {
  return cached('exit_ladder', () =>
    makePixelCanvas(
      [
        '...oo......oo...',
        '...oWo....oWo...',
        '...oWooooooWo...',
        '...oWWWWWWWWo...',
        '...oWo....oWo...',
        '...oWo....oWo...',
        '...oWooooooWo...',
        '...oWWWWWWWWo...',
        '...oWo....oWo...',
        '...oWo....oWo...',
        '...oWooooooWo...',
        '...oWWWWWWWWo...',
        '...oWo....oWo...',
        '...oWo....oWo...',
        '...oo......oo...',
        '................',
      ],
      {
        o: '#1c120d',
        W: '#b45309',
      },
    ),
  );
}

// 16x16 Stone Stairs Down
export function getStairsDownSprite(): HTMLCanvasElement {
  return cached('stairs_down', () =>
    makePixelCanvas(
      [
        '..oooooooooooo..',
        '.oSSSSSSSSSSSSo.',
        '.oSddddddddddSo.',
        '.oSdssssssssdSo.',
        '.oSddddddddsdSo.',
        '.oSddssssssddSo.',
        '.oSddddddddsdSo.',
        '.oSdddsssssddSo.',
        '.oSddddddddddSo.',
        '.oSddddoooooodo.',
        '.oSdddooooooodo.',
        '.oSdddooooooodo.',
        '.oSdddooooooodo.',
        '..oooooooooooo..',
        '................',
        '................',
      ],
      {
        o: '#0c0a0f',
        S: '#64748b',
        s: '#94a3b8',
        d: '#334155',
      },
    ),
  );
}

// Enemy pixel sprites
export function getEnemySprite(kind: EnemyKind, frame: 0 | 1): HTMLCanvasElement {
  return cached(`enemy_${kind}_${frame}`, () => {
    switch (kind) {
      case 'slime': {
        const rows =
          frame === 0
            ? [
                '................',
                '................',
                '................',
                '.....oooooo.....',
                '...oohgggggoo...',
                '..ohhggggggggo..',
                '..ohgggggggggo..',
                '.oggggegggegggo.',
                '.oggggegggegggo.',
                '.oggggggggggggo.',
                '.odggggggggggdo.',
                '..oddddddddddo..',
                '...oooooooooo...',
                '................',
                '................',
                '................',
              ]
            : [
                '................',
                '................',
                '................',
                '................',
                '....oooooooo....',
                '..oohgggggggoo..',
                '.ohhggggggggggo.',
                '.oggggegggegggo.',
                '.oggggegggegggo.',
                '.oggggggggggggo.',
                '.oddddddddddddo.',
                '..oooooooooooo..',
                '................',
                '................',
                '................',
                '................',
              ];
        return makePixelCanvas(rows, {
          o: '#101c11',
          g: '#4ade80',
          h: '#bbf7d0',
          d: '#15803d',
          e: '#0f172a',
        });
      }
      case 'bat': {
        const rows =
          frame === 0
            ? [
                '................',
                '..oo........oo..',
                '.oppo......oppo.',
                '.opppoo..oopppo.',
                '..oppppppppppo..',
                '...ooppeeppoo...',
                '....oppppppo....',
                '.....oppppo.....',
                '......oooo......',
                '................',
              ]
            : [
                '................',
                '................',
                '.....oooooo.....',
                '....oppppppo....',
                '..ooppeeppppoo..',
                '.oppppppppppppo.',
                '.oppooppppooppo.',
                '..oo..oooo..oo..',
                '................',
                '................',
              ];
        return makePixelCanvas(rows, {
          o: '#130e1c',
          p: '#7e5bef',
          e: '#fb7185',
        });
      }
      case 'beetle': {
        return makePixelCanvas(
          [
            '....oo....oo....',
            '...oHHo..oHHo...',
            '....oHo..oHo....',
            '...oooooooooo...',
            '..oSSssssssSSo..',
            '.oSSsSSSSSSsSSo.',
            '.oSseSSSSSSeSSo.',
            '.oSSSSSSSSSSSSo.',
            '.oSSdSSSSSSdSSo.',
            '.oSSddddddddSSo.',
            '..ooSSSSSSSSoo..',
            '..o.oooooooo.o..',
            '.o............o.',
            '................',
          ],
          {
            o: '#111318',
            S: '#475569',
            s: '#94a3b8',
            d: '#1e293b',
            H: '#d97706',
            e: '#ef4444',
          },
        );
      }
      case 'spore_caster': {
        return makePixelCanvas(
          [
            '....oooooooo....',
            '..oocCCCCCCCoo..',
            '.ocCHCcCCCcCHco.',
            '.oCCCCCCCCCccco.',
            '..oooooooooooo..',
            '....owwwwwwo....',
            '....owewwewo....',
            '....owwwwwwo....',
            '...oowppppwoo...',
            '...oppppppppo...',
            '....oppppppo....',
            '....odd..ddo....',
            '....ooo..ooo....',
            '................',
          ],
          {
            o: '#14111a',
            C: '#06b6d4',
            c: '#0e7490',
            H: '#cffafe',
            w: '#e2e8f0',
            e: '#f43f5e',
            p: '#4338ca',
            d: '#1e1b4b',
          },
        );
      }
      case 'magma_imp': {
        return makePixelCanvas(
          [
            '..oo........oo..',
            '..oYo......oYo..',
            '...oRooooooRo...',
            '...oRRRRRRRRo...',
            '..oRRYRRRRYYRo..',
            '..oRRRRRRRRRRo..',
            '...oRRoYYoRRo...',
            '..oRRRRRRRRRRo..',
            '.oRRoRRRRRRoRRo.',
            '..oo.oRRRRo.oo..',
            '.....oR..Ro.....',
            '....oDo..oDo....',
            '....ooo..ooo....',
            '................',
          ],
          {
            o: '#190c0c',
            R: '#dc2626',
            Y: '#fde047',
            D: '#7f1d1d',
          },
        );
      }
      case 'obsidian_golem': {
        return makePixelCanvas(
          [
            '....oooooooo....',
            '...oBBBBBBBBo...',
            '..oBBbBBBBbBBo..',
            '..oBBeBBBBeBBo..',
            '.ooBBBBBBBBBBoo.',
            'oBBBooFFFFooBBBo',
            'oBBBoFYYYYFoBBBo',
            'oBBBooFFFFooBBBo',
            'oBBBBBBBBBBBBBBo',
            'oBBoBBBBBBBBoBBo',
            '.oo.oBBooBBo.oo.',
            '....oBBo.BBo....',
            '....oBBo.BBo....',
            '....oooo.ooo....',
          ],
          {
            o: '#09090d',
            B: '#27272a',
            b: '#52525b',
            e: '#fb923c',
            F: '#ea580c',
            Y: '#fef08a',
          },
        );
      }
      case 'crystal_wraith': {
        return makePixelCanvas(
          [
            '......oooo......',
            '.....oAAAAo.....',
            '....oAAHHAAo....',
            '...oAAAAAAAAo...',
            '...oAAeAAeAAo...',
            '..ooAAAAAAAAoo..',
            '.oAAoAAAAAAoAAo.',
            '..oo.oAAAAo.oo..',
            '.....oAddAo.....',
            '....oAA..AAo....',
            '....oA....Ao....',
            '.....o....o.....',
            '................',
          ],
          {
            o: '#140b24',
            A: '#a855f7',
            H: '#f3e8ff',
            e: '#38bdf8',
            d: '#581c87',
          },
        );
      }
      case 'mole_king': {
        const clawsUp = frame === 0;
        const rows = [
          '......oo..oo..oo....',
          '.....oGGooGGoGGGo...',
          '.....oGRGGGGGRGGo...',
          '.....oGGGGGGGGGGo...',
          '....oobbbbbbbbbboo..',
          '...obbBBBBBBBBBBbbo.',
          '..obBBBBbBBBBbBBBBbo',
          '..obBBeBBBBBBBBeBBbo',
          '..obBBBBoppppOBBBBbo',
          '..obBBBoPppppPoBBBbo',
          '.oobBBBBoPPPPoBBBBbo',
          clawsUp ? 'oCCobBBBBBBBBBBBBbo.' : '.oobBBBBBBBBBBBBboCC',
          clawsUp ? 'oCCobBBbBBBBBBbBBbo.' : '..obBBbBBBBBBbBBboCC',
          '.ooobBddddddddddBboo',
          '...oobddddddddddboo.',
          '....ooBBBBBBBBBBoo..',
          '....oobbo....obboo..',
          '....oCCo......oCCo..',
          '.....oo........oo...',
          '....................',
        ];
        return makePixelCanvas(rows, {
          o: '#140c0a',
          G: '#facc15',
          R: '#ef4444',
          b: '#78350f',
          B: '#92400e',
          d: '#451a03',
          e: '#fef08a',
          p: '#f472b6',
          P: '#fbcfe8',
          O: '#140c0a',
          C: '#e2e8f0',
        });
      }
      case 'haywire_lawnmower': {
        const bladeRow = frame === 0 ? '..oSS..SS..SS..SSo..' : '..ooSS..SS..SS..SSo.';
        const rows = [
          '..............oooo..',
          '.............oSSSSo.',
          '............oSSooSSo',
          '...........oSSo.....',
          '..........oSSo......',
          '....oooooooSSo......',
          '...oGGGGGGGGGo......',
          '..oGGGGGGGGGGoo.....',
          '..oGGGGGGooRRRRoo...',
          '..ooooooooRRRRRRRRo.',
          '..oRRRRRRRRRYYRRYYRo',
          '.oRRRRRRRRRRRRRRRRRo',
          '.oRRRRRRRRRRRRRRRRRo',
          '.oWWooooRRRRRRRoooo.',
          '.oWBBWoRRRRRRRRWBBWo',
          '.oBBBBooSSSSSSooBBBo',
          '..oooo..oooooo..ooo.',
          bladeRow,
          '....................',
          '....................',
        ];
        return makePixelCanvas(rows, {
          o: '#111116',
          R: '#dc2626',
          Y: '#fde047',
          S: '#cbd5e1',
          G: '#16a34a',
          W: '#334155',
          B: '#94a3b8',
        });
      }
      case 'toaster_overlord': {
        const toastOffset = frame === 0;
        const rows = [
          toastOffset ? '...oooo......oooo...' : '....................',
          toastOffset ? '..oTTTTbo...obTTTTo.' : '...oooo......oooo...',
          toastOffset ? '..oTTTTbo...obTTTTo.' : '..oTTTTbo...obTTTTo.',
          '..oooooooo.oooooooo.',
          '..oSSSSSSSSSSSSSSSo.',
          '.oSHHHSSSSSSSSSSSHSo',
          '.oSHHSSSSSSSSSSSSSSo',
          '.oSSSSooSSSSSSooSSSo',
          '.oSSSoRRoSSSSoRRoSSo',
          '.oSSSSooSSSSSSooSSSo',
          '.oSSSSSSSSSSSSSSSSSo',
          '.oSSSoOOOOOOOOoSSSSo',
          '.oSSSoOFFFFFFOoSSSSo',
          '.oSSSoOOOOOOOOoSSSSo',
          '.oSSSSSSddddddSSSSSo',
          '..ooooooooooooooooo.',
          '...oMMo........oMMo.',
          '...oMMo........oMMo.',
          '....oo..........oo..',
          '....................',
        ];
        return makePixelCanvas(rows, {
          o: '#0f1014',
          T: '#f59e0b',
          b: '#78350f',
          S: '#94a3b8',
          H: '#f8fafc',
          d: '#475569',
          R: '#ef4444',
          O: '#1e293b',
          F: '#f97316',
          M: '#334155',
        });
      }
      case 'disco_skeleton': {
        const groove = frame === 0;
        const rows = [
          '.....oooooooooo.....',
          '...ooMMMMMMMMMMoo...',
          '..oMMGMMMMMMMMGMMo..',
          '..oMMMMMMCCMMMMMMo..',
          '..ooMMMWWWWWWWMMoo..',
          '...ooWWWWWWWWWWoo...',
          '....oWWCCCCCCWWo....',
          '....oWCCCCCCCCWo....',
          '.....oWWWWWWWWo.....',
          '.....ooWWooWWoo.....',
          '......oooooooo......',
          groove ? '..oo..oWWWWWWo..oo..' : '....oooWWWWWWooo....',
          groove ? '.oWWooWWoWWoWWooWWo.' : '...oWWoWWoWWoWWoWWo.',
          '.oWWo.oWWWWWWo.oWWo.',
          '..oo...oWWWWo...oo..',
          '.......oW..Wo.......',
          '......oWW..WWo......',
          '......oWW..WWo......',
          '......ooo..ooo......',
          '....................',
        ];
        return makePixelCanvas(rows, {
          o: '#120b1a',
          M: '#d946ef',
          G: '#facc15',
          C: '#22d3ee',
          W: '#f1f5f9',
        });
      }
      case 'knit_mech': {
        const step = frame === 0;
        const rows = [
          '.oo..............oo.',
          'oNNo....oooo....oNNo',
          '.oNNo.ooPPPPoo.oNNo.',
          '..oNNoPPPPPPPPoNNo..',
          '...ooPPPGGGGPPPoo...',
          '..oPPPPGCCCCCCPPPo..',
          '..oPPPPGCCCCCCPPPo..',
          '..oPPPPGGGGGGPPPPo..',
          '.oPPPPPPPPPPPPPPPPo.',
          '.oPPLLLLPPPPLLLLPPo.',
          '.oPPPPPPPPPPPPPPPPo.',
          '..oPPPLLLLPPPPLLPPo.',
          '..oPPPPPPPPPPPPPPPo.',
          '...ooPPPPPPPPPPoo...',
          '....oPPPo..oPPPo....',
          step ? '...oPPPPo..oPPPPo...' : '..oPPPPo....oPPPPo..',
          step ? '...oBBBBo..oBBBBo...' : '..oBBBBo....oBBBBo..',
          step ? '...ooooo....ooooo...' : '..ooooo......ooooo..',
          '....................',
          '....................',
        ];
        return makePixelCanvas(rows, {
          o: '#1a0c16',
          N: '#d97706',
          P: '#f472b6',
          L: '#db2777',
          G: '#fde047',
          C: '#38bdf8',
          B: '#6d28d9',
        });
      }
      case 'cosmic_duck': {
        const wing = frame === 0;
        const rows = [
          '......oo..oo..oo....',
          '.....oGGooGGoGGGo...',
          '.....oGMGGGGGMGGo...',
          '.....oGGGGGGGGGGo...',
          '....ooPPPPPPPPPPoo..',
          '...oPPPPPPPPPPPPPPo.',
          '..oPPPRRPPPPPRRPPPo.',
          '..oPPPRRPPPPPRRPPPo.',
          '..oPPPPPPPPooOOOOOo.',
          '..oPPPPPPPoOOOOOOOo.',
          '...ooPPPPPoOOOOOOo..',
          wing ? '.oo..oPPPPPPoooo....' : '...oooPPPPPPoooo....',
          wing ? 'oPPPoPPPPPPGGGGPPo..' : '..oPPoPPPPPPGGGGPPo.',
          '.oPPPPPPPPPPSSSPPPo.',
          '.oPPPPPPPPPPPPPPPPo.',
          '..ooPPPPPPPPPPPPoo..',
          '....ooOOooooOOoo....',
          '...oOOOOo..oOOOOo...',
          '....oooo....oooo....',
          '....................',
        ];
        return makePixelCanvas(rows, {
          o: '#12081f',
          G: '#facc15',
          M: '#e879f9',
          P: '#7e22ce',
          R: '#f43f5e',
          O: '#fb923c',
          S: '#fef08a',
        });
      }
      case 'void_jelly': {
        const tent = frame === 0 ? '..oP..oC..oC..oP.' : '.oP..oC..oC..oP..';
        return makePixelCanvas(
          [
            '.....oooooo.....',
            '...ooPPPPPPoo...',
            '..oPPLLLLLLPPo..',
            '.oPPLHLLLLHLPoo.',
            '.oPPoPLLLPPoPPo.',
            '.oPPoCPPCCPoPPo.',
            '.oPPPPPPPPPPPPo.',
            '..ooCCoPPoCCoo..',
            tent,
            '..oC..oP..oP..oC',
            '...o...o..o...o.',
            '................',
          ],
          {
            o: '#0b0618',
            P: '#7c3aed',
            L: '#a78bfa',
            H: '#ede9fe',
            C: '#22d3ee',
          },
        );
      }
      case 'star_drifter': {
        const wing = frame === 0 ? 'oCCooBBooBBooCCo' : '.oCCoBBooBBoCCo.';
        return makePixelCanvas(
          [
            '.......oo.......',
            '......oYYo......',
            '.....oYHHYo.....',
            '....oBBYYBBo....',
            '...oBBeeeeBBo...',
            wing,
            '..oBBCCCCCCBBo..',
            '...oBBBBBBBBo...',
            '....oP.oo.Po....',
            '...oP......Po...',
            '................',
          ],
          {
            o: '#0a0f1f',
            B: '#1d4ed8',
            C: '#67e8f9',
            Y: '#fde047',
            H: '#fef9c3',
            e: '#f43f5e',
            P: '#a855f7',
          },
        );
      }
      case 'plasma_beetle': {
        const leg = frame === 0 ? '.oG..oGGGGGGoo.oG.' : '..oG.oGGGGGGoo.oG.';
        return makePixelCanvas(
          [
            '....oo....oo......',
            '...oGGooooGGo.....',
            '..oGLLGGGGLLGo....',
            '.oGLLLLLLLLLLGo...',
            '.oGLeeLLLLeeLGo...',
            '.oGGGGLLLLGGGGo...',
            '..oGDDLLLLDDGo....',
            '...oDDDDDDDDoo....',
            leg,
            '....o..o..o..o....',
          ],
          {
            o: '#052e16',
            G: '#10b981',
            L: '#6ee7b7',
            D: '#065f46',
            e: '#fef08a',
          },
        );
      }
      case 'comet_drone': {
        const jet = frame === 0 ? 'oOO..oSSSSo..OOo' : '.oY..oSSSSo..Yo.';
        return makePixelCanvas(
          [
            '.....oooooo.....',
            '...ooSSSSSSoo...',
            '..oSSCCSSCCSSo..',
            '.oSSCCeeeeCCSSo.',
            '.oSSSSeeeeSSSSo.',
            '..oSSDDDDDDSSo..',
            '...ooDDDDDDoo...',
            jet,
            '......oOOo......',
            '.......oo.......',
          ],
          {
            o: '#0c0a09',
            S: '#cbd5e1',
            D: '#475569',
            C: '#38bdf8',
            e: '#f97316',
            O: '#fb923c',
            Y: '#fde047',
          },
        );
      }
      case 'nebula_warden': {
        const aura = frame === 0 ? 'oC..oPPGGGGPPo..Co..' : '.oC.oPPGGGGPPo.Co...';
        return makePixelCanvas(
          [
            '....oo..oooo..oo....',
            '...oCCooCCCCooCCo...',
            '..oCCPPPPPPPPPPCCo..',
            '.oCCPPGGGGGGGGPPCCo.',
            '.oCPPGGYYYYYYGGPPCo.',
            'oCCPPGYeeYYeeYGPPCCo',
            'oCCPPGGGGGGGGGGPPCCo',
            '.oCPPPoCCPPCCoPPPCo.',
            '.oCPPPoHHPPPHoPPPCo.',
            '..oCPPPPPPPPPPPPCCo.',
            '...oCPPDMMMMDDPPCo..',
            aura,
            '..oPP..oPPPPo..PPo..',
            '.oCC...oCCCCo...CCo.',
            '........o..o........',
          ],
          {
            o: '#090414',
            C: '#22d3ee',
            P: '#7e22ce',
            D: '#3b0764',
            M: '#e879f9',
            G: '#0ea5e9',
            Y: '#fde047',
            H: '#f8fafc',
            e: '#f43f5e',
          },
        );
      }
      case 'solar_colossus': {
        const vent = frame === 0 ? '..oOOYOOOOOOYOOo...' : '..oYOOYYYYYYOOYo...';
        return makePixelCanvas(
          [
            '....oooo....oooo....',
            '...oYYYYooooYYYYo...',
            '..oYOOOORRRROOOOYo..',
            '.oYOOODDDDDDDDOOOYo.',
            'oYOOODYYYYYYYYDOOOYo',
            'oYOODYYeeYYeeYYDOOYo',
            'oYOOODRRRRRRRRDOOOYo',
            '.oODDDDOYYYYODDDDOo.',
            '.oODDDDoWWWWoDDDDOo.',
            '..oORRRRWWWWWRRROo..',
            vent,
            '..oOOOo.oOOo.oOOOo..',
            '.oRRRo..oRRo..oRRRo.',
            '.oYYo...oYYo...oYYo.',
            '..oo.....oo.....oo..',
          ],
          {
            o: '#1c0b02',
            Y: '#fde047',
            O: '#f97316',
            R: '#dc2626',
            D: '#451a03',
            W: '#fef9c3',
            e: '#ffffff',
          },
        );
      }
      case 'void_leviathan': {
        const coil = frame === 0 ? '.oCCPPPPVVVVPPPPCCo.' : '..oCCPPVVMMVVPPCCo..';
        return makePixelCanvas(
          [
            '......oCCooCCo......',
            '....ooCVVVVVVVCoo...',
            '...oCVVPPPPPPVVCCo..',
            '..oCVPPeeeeeePPVCo..',
            '..oCVPPeWPPWWePVCo..',
            '.oCCVPPVVMMVVPPVCCo.',
            'oCCVVPPCCCCCCPPVVCCo',
            '.oCVVPPDDDDDDPPVVCo.',
            '..oVVPPCCMMCCPPVVCo.',
            coil,
            '...oVVPPooooPPVVCo..',
            '....oCVVPPPPVVCCo...',
            '.....oCCVVVVCCo.....',
            '......oPPooCCo......',
            '.......oo..oo.......',
          ],
          {
            o: '#07020e',
            C: '#22d3ee',
            V: '#6d28d9',
            P: '#a855f7',
            D: '#2e1065',
            M: '#f472b6',
            e: '#67e8f9',
            W: '#f8fafc',
          },
        );
      }
      case 'pulsar_architect': {
        const ring = frame === 0 ? 'oCC..oSSWWWWSSo..CCo' : '.oCC.oWWCCCCWWo.CCo.';
        return makePixelCanvas(
          [
            '........oWWo........',
            '.......oWCCWo.......',
            '......oWCSSCWo......',
            '....ooWCSSWWSCWoo...',
            '...oCCSSWCCWSSCCo...',
            '..oCCSSWeCCeWSSCCo..',
            '.oCCSSSWWCCWWSSSCCo.',
            ring,
            '.oCCSSSWWBBWWSSSCCo.',
            '..oCCSSWBBBBWSSCCo..',
            '...oCCSSWBBWSSCCo...',
            '....ooWCSBBSCWoo....',
            '......oWCSSCWo......',
            '.......oWCCWo.......',
            '........oCCo........',
          ],
          {
            o: '#020617',
            W: '#f8fafc',
            S: '#cbd5e1',
            C: '#38bdf8',
            B: '#0284c7',
            e: '#fbbf24',
          },
        );
      }
    }
  });
}

// 16x16 Garden Flower Patch
export function getFlowerSprite(variant: number): HTMLCanvasElement {
  return cached(`flower_${variant % 3}`, () => {
    const petal = variant % 3 === 0 ? '#fbbf24' : variant % 3 === 1 ? '#60a5fa' : '#f472b6';
    return makePixelCanvas(
      [
        '................',
        '................',
        '....pp....pp....',
        '...pYYp..pYYp...',
        '....pp....pp....',
        '....g......g....',
        '...gg.pp..gg....',
        '.....pYYp.......',
        '......pp........',
        '......gg........',
        '................',
      ],
      {
        p: petal,
        Y: '#fef9c3',
        g: '#22c55e',
      },
    );
  });
}
