import {
  BIOMES,
  BIOME_ORDER,
  BOSS_ORDER,
  BOSS_SPECS,
  type BiomeSpec,
  type BossSpec,
  type DungeonEventKind,
  type EnemyKind,
  type GearSlot,
} from '../data/gameData';

export type RoomRole = 'start' | 'node' | 'vault' | 'elite' | 'boss';
export type CardinalDir = 'N' | 'S' | 'E' | 'W';

export interface ProceduralRoom {
  id: string;
  gx: number;
  gz: number;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  role: RoomRole;
  name: string;
  shortName: string;
  zoneLevel: number;
  accentHex: string;
  accentNum: number;
  openings: Partial<Record<CardinalDir, boolean>>;
  pillars: { x: number; z: number; halfW: number; halfD: number }[];
  spawns: { kind: EnemyKind; x: number; z: number }[];
  chests: {
    id: string;
    tier: 'silver' | 'gold' | 'legendary';
    slotBias: GearSlot | 'any';
    x: number;
    z: number;
    label: string;
  }[];
  crates: { x: number; z: number }[];
  nodePos: { x: number; z: number } | null;
  eventShrine: { id: string; kind: DungeonEventKind; x: number; z: number; label: string } | null;
}

export interface ProceduralBridge {
  fromRoomId: string;
  toRoomId: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
  vertical: boolean;
  label: string;
  colorHex: string;
  colorNum: number;
  leadsToBoss: boolean;
}

export interface ProceduralDungeonPlan {
  seed: number;
  zeroDepth: number;
  biome: BiomeSpec;
  bossSpec: BossSpec;
  rooms: ProceduralRoom[];
  bridges: ProceduralBridge[];
  startRoom: ProceduralRoom;
  bossRoom: ProceduralRoom;
  npcRoom: ProceduralRoom;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

const CELL_STEP = 25;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS: { dir: CardinalDir; opp: CardinalDir; dx: number; dz: number }[] = [
  { dir: 'N', opp: 'S', dx: 0, dz: -1 },
  { dir: 'S', opp: 'N', dx: 0, dz: 1 },
  { dir: 'E', opp: 'W', dx: 1, dz: 0 },
  { dir: 'W', opp: 'E', dx: -1, dz: 0 },
];

export function generateProceduralDungeon(zeroDepth: number, seedOverride?: number): ProceduralDungeonPlan {
  const seed = seedOverride ?? ((Date.now() ^ ((zeroDepth + 1) * 2654435761)) >>> 0);
  const rand = mulberry32(seed);

  // Pick Biome & Rotating Boss cleanly so every layer feels fresh and distinct!
  const biomeIdx = zeroDepth === 0
    ? Math.floor(rand() * 3) // Start fresh across Cryo Lab / Crimson Reactor / Neon Shrine
    : (zeroDepth + Math.floor(rand() * (BIOME_ORDER.length - 1))) % BIOME_ORDER.length;
  const biome = BIOMES[BIOME_ORDER[biomeIdx]];
  const bossSpec = BOSS_SPECS[BOSS_ORDER[zeroDepth % BOSS_ORDER.length]];

  // Generate 6 interconnected cells via randomized growth from (0, 0)
  const targetRoomCount = zeroDepth >= 2 ? 7 : 6;
  interface CellNode {
    key: string;
    gx: number;
    gz: number;
    dist: number;
    neighbors: Set<string>;
    openings: Partial<Record<CardinalDir, boolean>>;
  }

  const keyOf = (gx: number, gz: number) => `${gx},${gz}`;
  const cells = new Map<string, CellNode>();
  const startNode: CellNode = { key: '0,0', gx: 0, gz: 0, dist: 0, neighbors: new Set(), openings: {} };
  cells.set(startNode.key, startNode);
  const list: CellNode[] = [startNode];

  let safety = 0;
  while (list.length < targetRoomCount && safety < 200) {
    safety += 1;
    // Bias growth toward newer frontier rooms for interesting branching dungeons
    const pickIdx = rand() < 0.65 ? list.length - 1 : Math.floor(rand() * list.length);
    const parent = list[pickIdx];
    const shuffled = [...DIRS].sort(() => rand() - 0.5);
    for (const d of shuffled) {
      const ngx = parent.gx + d.dx;
      const ngz = parent.gz + d.dz;
      // Keep dungeon compact within [-2..2] grid for crisp minimap & fast runs
      if (Math.abs(ngx) > 2 || Math.abs(ngz) > 2) continue;
      const nKey = keyOf(ngx, ngz);
      if (cells.has(nKey)) continue;

      const child: CellNode = {
        key: nKey,
        gx: ngx,
        gz: ngz,
        dist: parent.dist + 1,
        neighbors: new Set([parent.key]),
        openings: { [d.opp]: true },
      };
      parent.neighbors.add(nKey);
      parent.openings[d.dir] = true;
      cells.set(nKey, child);
      list.push(child);
      break;
    }
  }

  // Recompute true BFS distance from start (0,0)
  const queue: CellNode[] = [startNode];
  const visited = new Set<string>([startNode.key]);
  startNode.dist = 0;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nk of cur.neighbors) {
      if (!visited.has(nk)) {
        visited.add(nk);
        const nb = cells.get(nk)!;
        nb.dist = cur.dist + 1;
        queue.push(nb);
      }
    }
  }

  // Sort non-start rooms by distance to assign distinct tactical roles:
  // Furthest room = Boss Sanctum; 2 mid-to-far rooms = Security Nodes (must destroy to unlock Boss!);
  // 1 room = Treasure Vault; remaining = Elite Combat Arenas
  const nonStart = list.filter((c) => c.key !== '0,0').sort((a, b) => b.dist - a.dist);
  const bossCell = nonStart[0];

  // Add 1 optional shortcut bridge between non-boss adjacent cells for looping movement flow!
  for (const c of list) {
    if (c.key === bossCell.key) continue;
    for (const d of DIRS) {
      const nb = cells.get(keyOf(c.gx + d.dx, c.gz + d.dz));
      if (nb && nb.key !== bossCell.key && !c.neighbors.has(nb.key) && rand() < 0.25) {
        c.neighbors.add(nb.key);
        nb.neighbors.add(c.key);
        c.openings[d.dir] = true;
        nb.openings[d.opp] = true;
        break;
      }
    }
  }

  const roleMap = new Map<string, RoomRole>();
  roleMap.set(startNode.key, 'start');
  roleMap.set(bossCell.key, 'boss');

  const rest = nonStart.slice(1);
  // Ensure 2 Security Node rooms exist!
  let nodesAssigned = 0;
  for (let i = 0; i < rest.length; i += 1) {
    if (nodesAssigned < 2) {
      roleMap.set(rest[i].key, 'node');
      nodesAssigned += 1;
    } else if (i === 2) {
      roleMap.set(rest[i].key, 'vault');
    } else {
      roleMap.set(rest[i].key, 'elite');
    }
  }

  const baseLv = 1 + zeroDepth * 4;
  const rooms: ProceduralRoom[] = [];
  const roomByKey = new Map<string, ProceduralRoom>();

  // Helper to roll distinct tactical enemy pools by biome, depth, and room role!
  const rollEnemyRoster = (role: RoomRole, dist: number): EnemyKind[] => {
    if (role === 'start') {
      // Opening skirmish: mixed striker + ranged/vanguard so players immediately experience flanking!
      return zeroDepth === 0
        ? ['striker', 'striker', 'vanguard', 'sniper']
        : ['vanguard', 'assassin', 'sniper', 'striker'];
    }
    if (role === 'boss') {
      // Boss + biome-flavored flankers
      const escorts: EnemyKind[] =
        bossSpec.id === 'omega'
          ? ['leech', 'prism']
          : bossSpec.id === 'onikiri'
            ? ['assassin', 'sniper']
            : bossSpec.id === 'titan'
              ? ['vanguard', 'prism']
              : ['sniper', 'splitter'];
      return ['boss', ...escorts];
    }
    if (role === 'vault') {
      return ['goldbot', 'goldbot', 'vanguard', 'prism'];
    }
    if (role === 'node') {
      // Guarded tactical squad: shield vanguard + disruptor/assassin/leech!
      const pool: EnemyKind[] = ['vanguard', 'assassin', 'prism', 'leech', 'splitter', 'crusher', 'carrier'];
      const pick = () => pool[Math.floor(rand() * pool.length)];
      return ['vanguard', pick(), pick(), dist >= 2 ? 'leech' : 'sniper'];
    }
    // Elite combat room
    const elitePool: EnemyKind[] = ['crusher', 'assassin', 'vanguard', 'splitter', 'prism', 'carrier', 'leech'];
    const pick = () => elitePool[Math.floor(rand() * elitePool.length)];
    return [pick(), pick(), pick(), pick()];
  };

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let nodeCounter = 0;

  for (const cell of list) {
    const role = roleMap.get(cell.key) || 'elite';
    const cx = cell.gx * CELL_STEP;
    const cz = cell.gz * CELL_STEP;
    const halfW = role === 'boss' ? 11.2 : role === 'start' ? 10.2 : 9.8;
    const halfD = role === 'boss' ? 11.2 : role === 'start' ? 10.2 : 9.8;

    minX = Math.min(minX, cx - halfW);
    maxX = Math.max(maxX, cx + halfW);
    minZ = Math.min(minZ, cz - halfD);
    maxZ = Math.max(maxZ, cz + halfD);

    const zoneLevel =
      role === 'start'
        ? baseLv
        : role === 'boss'
          ? baseLv + 6
          : baseLv + Math.min(5, cell.dist * 2);

    let name = `${biome.shortName}・區域`;
    let shortName = `LV.${zoneLevel} 戰區`;
    let accentHex = biome.accentHex;
    let accentNum = biome.accentNum;

    if (role === 'start') {
      name = `${biome.name}・入口大廳`;
      shortName = `入口・${biome.shortName}`;
    } else if (role === 'node') {
      nodeCounter += 1;
      name = `防禦節點 #${nodeCounter}・破壞解鎖 BOSS`;
      shortName = `節點 #${nodeCounter}`;
      accentHex = '#fb923c';
      accentNum = 0xfb923c;
    } else if (role === 'vault') {
      name = `機密寶藏金庫`;
      shortName = `黃金寶庫`;
      accentHex = '#facc15';
      accentNum = 0xfacc15;
    } else if (role === 'boss') {
      name = `BOSS 聖殿・${bossSpec.name}`;
      shortName = `BOSS 聖殿`;
      accentHex = bossSpec.accentHex;
      accentNum = bossSpec.accentNum;
    } else {
      name = `菁英試煉區 LV.${zoneLevel}`;
      shortName = `菁英區`;
      accentHex = '#38bdf8';
      accentNum = 0x38bdf8;
    }

    // Randomized tactical pillar layout (never blocks center or bridge mouths!)
    const pillars: ProceduralRoom['pillars'] = [];
    const pillarPattern = Math.floor(rand() * 4);
    const pOffsets =
      role === 'boss'
        ? [
            { ox: -5.8, oz: -5.8 },
            { ox: 5.8, oz: -5.8 },
            { ox: -5.8, oz: 5.8 },
            { ox: 5.8, oz: 5.8 },
          ]
        : pillarPattern === 0
          ? [
              { ox: -4.8, oz: -4.8 },
              { ox: 4.8, oz: 4.8 },
            ]
          : pillarPattern === 1
            ? [
                { ox: 4.8, oz: -4.8 },
                { ox: -4.8, oz: 4.8 },
              ]
            : pillarPattern === 2
              ? [
                  { ox: -5.2, oz: -4.6 },
                  { ox: 5.2, oz: -4.6 },
                ]
              : [
                  { ox: -4.6, oz: 4.6 },
                  { ox: 4.6, oz: 4.6 },
                ];
    for (const po of pOffsets) {
      pillars.push({ x: cx + po.ox, z: cz + po.oz, halfW: 0.98, halfD: 0.98 });
    }

    // Enemy spawns placed cleanly away from start point & pillars
    const roster = rollEnemyRoster(role, cell.dist);
    const spawns: ProceduralRoom['spawns'] = [];
    roster.forEach((kind, idx) => {
      if (kind === 'boss') {
        spawns.push({ kind: 'boss', x: cx, z: cz - 1.5 });
      } else {
        const ang = (idx / Math.max(1, roster.length)) * Math.PI * 2 + rand() * 0.6;
        const rad = role === 'start' ? 5.2 : 3.6 + rand() * 2.8;
        let sx = cx + Math.cos(ang) * rad;
        let sz = cz + Math.sin(ang) * rad;
        // Keep away from hero start position (cx+3.2, cz+4.2) in start room
        if (role === 'start' && Math.hypot(sx - (cx + 3.2), sz - (cz + 4.2)) < 5.5) {
          sx = cx - 4.8 + rand() * 2.2;
          sz = cz - 4.2 + rand() * 2.2;
        }
        spawns.push({ kind, x: sx, z: sz });
      }
    });

    // Chests per room
    const chests: ProceduralRoom['chests'] = [];
    if (role === 'start') {
      chests.push({
        id: `c_${cell.key}_1`,
        tier: 'silver',
        slotBias: 'weapon',
        x: cx - 6.6,
        z: cz - 6.6,
        label: `📦 LV.${zoneLevel} 補給武器箱`,
      });
    } else if (role === 'vault') {
      chests.push(
        {
          id: `c_${cell.key}_w`,
          tier: 'legendary',
          slotBias: 'weapon',
          x: cx - 5.2,
          z: cz - 5.4,
          label: `👑 LV.${zoneLevel} 傳說神兵箱`,
        },
        {
          id: `c_${cell.key}_a`,
          tier: 'gold',
          slotBias: 'armor',
          x: cx + 5.2,
          z: cz - 5.4,
          label: `🛡️ LV.${zoneLevel} 高階裝甲箱`,
        },
        {
          id: `c_${cell.key}_p`,
          tier: 'gold',
          slotBias: 'pet',
          x: cx,
          z: cz + 5.6,
          label: `🤖 LV.${zoneLevel} 浮游寵物箱`,
        }
      );
    } else if (role === 'node') {
      const slot: GearSlot = nodeCounter === 1 ? 'armor' : 'pet';
      chests.push({
        id: `c_${cell.key}_n`,
        tier: 'gold',
        slotBias: slot,
        x: cx + (nodeCounter === 1 ? -6.2 : 6.2),
        z: cz - 6.0,
        label: slot === 'armor' ? `🛡️ LV.${zoneLevel} 戰術護甲箱` : `🤖 LV.${zoneLevel} 協戰寵物箱`,
      });
    } else if (role === 'elite') {
      chests.push({
        id: `c_${cell.key}_e`,
        tier: rand() < 0.45 ? 'legendary' : 'gold',
        slotBias: 'any',
        x: cx + 6.0,
        z: cz + 5.8,
        label: `🎁 LV.${zoneLevel} 菁英戰利箱`,
      });
    }

    const crates: ProceduralRoom['crates'] = [];
    if (role !== 'boss') {
      crates.push({ x: cx + (rand() < 0.5 ? 6.8 : -6.8), z: cz + (rand() < 0.5 ? 6.6 : -6.6) });
    }

    let eventShrine: ProceduralRoom['eventShrine'] = null;
    if (role === 'vault') {
      const kind: DungeonEventKind = rand() < 0.55 ? 'time_altar' : 'black_market';
      eventShrine = {
        id: `ev_${cell.key}`,
        kind,
        x: cx,
        z: cz - 1.2,
        label: kind === 'time_altar' ? '🩸 時間祭壇（獻秒換神裝）' : '🕶️ 黑市軍火商',
      };
    } else if (role === 'elite') {
      const roll = rand();
      const kind: DungeonEventKind =
        roll < 0.45 ? 'trial_monolith' : roll < 0.78 ? 'black_market' : 'time_altar';
      eventShrine = {
        id: `ev_${cell.key}`,
        kind,
        x: cx,
        z: cz,
        label:
          kind === 'trial_monolith'
            ? '⚡ 零秒試煉碑（高壓賞金）'
            : kind === 'black_market'
              ? '🕶️ 黑市軍火商'
              : '🩸 時間祭壇（獻秒換神裝）',
      };
    }

    const room: ProceduralRoom = {
      id: cell.key,
      gx: cell.gx,
      gz: cell.gz,
      cx,
      cz,
      halfW,
      halfD,
      role,
      name,
      shortName,
      zoneLevel,
      accentHex,
      accentNum,
      openings: cell.openings,
      pillars,
      spawns,
      chests,
      crates,
      nodePos: role === 'node' ? { x: cx, z: cz } : null,
      eventShrine,
    };

    rooms.push(room);
    roomByKey.set(cell.key, room);
  }

  // Build bridges for every unique edge between connected cells
  const bridges: ProceduralBridge[] = [];
  const seenEdges = new Set<string>();
  for (const cell of list) {
    const rA = roomByKey.get(cell.key)!;
    for (const nk of cell.neighbors) {
      const edgeKey = [cell.key, nk].sort().join('|');
      if (seenEdges.has(edgeKey)) continue;
      seenEdges.add(edgeKey);
      const rB = roomByKey.get(nk)!;
      const vertical = rA.gx === rB.gx;
      const leadsToBoss = rA.role === 'boss' || rB.role === 'boss';
      const target = rA.role === 'boss' ? rA : rB.role === 'boss' ? rB : rB.role !== 'start' ? rB : rA;

      let cx = (rA.cx + rB.cx) / 2;
      let cz = (rA.cz + rB.cz) / 2;
      let w = 6.2;
      let d = 6.2;

      if (vertical) {
        const north = rA.cz < rB.cz ? rA : rB;
        const south = rA.cz < rB.cz ? rB : rA;
        const northEdge = north.cz + north.halfD;
        const southEdge = south.cz - south.halfD;
        cz = (northEdge + southEdge) / 2;
        d = Math.max(2.4, southEdge - northEdge + 0.6);
        w = 6.2;
      } else {
        const west = rA.cx < rB.cx ? rA : rB;
        const east = rA.cx < rB.cx ? rB : rA;
        const westEdge = west.cx + west.halfW;
        const eastEdge = east.cx - east.halfW;
        cx = (westEdge + eastEdge) / 2;
        w = Math.max(2.4, eastEdge - westEdge + 0.6);
        d = 6.2;
      }

      bridges.push({
        fromRoomId: rA.id,
        toRoomId: rB.id,
        cx,
        cz,
        w,
        d,
        vertical,
        label: leadsToBoss ? '🔒 BOSS SANCTUM' : target.shortName.toUpperCase(),
        colorHex: leadsToBoss ? bossSpec.accentHex : target.accentHex,
        colorNum: leadsToBoss ? bossSpec.accentNum : target.accentNum,
        leadsToBoss,
      });
    }
  }

  const startRoom = roomByKey.get('0,0')!;
  const bossRoom = roomByKey.get(bossCell.key)!;
  const npcRoom = rooms.find((r) => r.role === 'node') || rooms.find((r) => r.role !== 'start' && r.role !== 'boss') || startRoom;

  return {
    seed,
    zeroDepth,
    biome,
    bossSpec,
    rooms,
    bridges,
    startRoom,
    bossRoom,
    npcRoom,
    bounds: { minX, maxX, minZ, maxZ },
  };
}
