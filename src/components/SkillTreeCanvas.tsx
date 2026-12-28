import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, X, Check, Lock, ShieldAlert } from 'lucide-react';
import {
  CharacterConfig,
  SkillNode,
  SkillTreeConfig,
  WeaponConfig,
} from '../types/game';
import { canAllocateNode, getExclusiveBlocker } from '../data/skillTrees';
import { computePlayerStats } from '../engine/SkillTreeCalc';
import { soundEngine } from '../engine/SoundEngine';

interface SkillTreeCanvasProps {
  tree: SkillTreeConfig;
  character: CharacterConfig;
  weapon: WeaponConfig;
  allocatedIds: Set<string>;
  availablePoints: number;
  previewOnly?: boolean;
  onAllocate: (nodeId: string) => void;
  onClose: () => void;
}

interface UnlockSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface UnlockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

function getNodeRadius(tier: SkillNode['tier']): number {
  switch (tier) {
    case 'origin':
      return 34;
    case 'keystone':
      return 38;
    case 'notable':
      return 27;
    case 'minor':
    default:
      return 19;
  }
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  sides: number,
  rotOffset = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i * Math.PI * 2) / sides;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawNodeGlyph(
  ctx: CanvasRenderingContext2D,
  icon: SkillNode['icon'],
  x: number,
  y: number,
  color: string,
  size: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (icon) {
    case 'bolter':
      ctx.fillRect(-size * 0.65, -size * 0.25, size * 1.15, size * 0.45);
      ctx.fillRect(-size * 0.15, size * 0.2, size * 0.32, size * 0.38);
      ctx.fillRect(size * 0.5, -size * 0.14, size * 0.25, size * 0.22);
      break;
    case 'chainsword':
      ctx.beginPath();
      ctx.moveTo(-size * 0.6, size * 0.6);
      ctx.lineTo(size * 0.55, -size * 0.55);
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-size * 0.55, size * 0.15);
      ctx.lineTo(-size * 0.1, size * 0.6);
      ctx.stroke();
      break;
    case 'explosion':
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const inner = size * 0.24;
        const outer = i % 2 === 0 ? size * 0.72 : size * 0.46;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'flame':
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.7);
      ctx.quadraticCurveTo(size * 0.65, 0, 0, size * 0.68);
      ctx.quadraticCurveTo(-size * 0.65, 0, 0, -size * 0.7);
      ctx.fill();
      break;
    case 'ricochet':
      ctx.beginPath();
      ctx.moveTo(-size * 0.65, size * 0.45);
      ctx.lineTo(0, -size * 0.5);
      ctx.lineTo(size * 0.65, size * 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -size * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'speed':
      ctx.beginPath();
      ctx.moveTo(-size * 0.55, -size * 0.45);
      ctx.lineTo(size * 0.1, 0);
      ctx.lineTo(-size * 0.55, size * 0.45);
      ctx.moveTo(0, -size * 0.45);
      ctx.lineTo(size * 0.65, 0);
      ctx.lineTo(0, size * 0.45);
      ctx.stroke();
      break;
    case 'shield':
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.65);
      ctx.lineTo(size * 0.58, -size * 0.35);
      ctx.lineTo(size * 0.45, size * 0.28);
      ctx.lineTo(0, size * 0.68);
      ctx.lineTo(-size * 0.45, size * 0.28);
      ctx.lineTo(-size * 0.58, -size * 0.35);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'blood':
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.68);
      ctx.quadraticCurveTo(size * 0.62, size * 0.1, 0, size * 0.65);
      ctx.quadraticCurveTo(-size * 0.62, size * 0.1, 0, -size * 0.68);
      ctx.fill();
      break;
    case 'whirlwind':
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.52, 0.3, Math.PI * 1.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.25, Math.PI, Math.PI * 2.6);
      ctx.stroke();
      break;
    case 'wave':
      ctx.beginPath();
      ctx.arc(-size * 0.35, 0, size * 0.6, -0.85, 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.55, -0.75, 0.75);
      ctx.stroke();
      break;
    case 'magnet':
      ctx.beginPath();
      ctx.arc(0, -size * 0.1, size * 0.45, Math.PI, 0, false);
      ctx.lineTo(size * 0.45, size * 0.5);
      ctx.moveTo(-size * 0.45, -size * 0.1);
      ctx.lineTo(-size * 0.45, size * 0.5);
      ctx.stroke();
      break;
    case 'orbital':
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.78);
      ctx.lineTo(0, size * 0.42);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, size * 0.42, size * 0.65, size * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'servoskull':
      ctx.beginPath();
      ctx.arc(0, -size * 0.08, size * 0.44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(size * 0.16, -size * 0.1, size * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -size * 0.08, size * 0.68, -0.6, 1.3);
      ctx.stroke();
      break;
    case 'turret':
      ctx.fillRect(-size * 0.4, -size * 0.1, size * 0.65, size * 0.55);
      ctx.fillRect(size * 0.1, -size * 0.4, size * 0.55, size * 0.2);
      ctx.fillRect(size * 0.1, -size * 0.1, size * 0.55, size * 0.2);
      break;
    case 'lightning':
      ctx.beginPath();
      ctx.moveTo(size * 0.15, -size * 0.72);
      ctx.lineTo(-size * 0.35, 0);
      ctx.lineTo(size * 0.12, 0);
      ctx.lineTo(-size * 0.18, size * 0.72);
      ctx.stroke();
      break;
    case 'aura':
      drawPolygon(ctx, 0, 0, size * 0.62, 6, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'grenade':
      ctx.beginPath();
      ctx.arc(0, size * 0.1, size * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(-size * 0.18, -size * 0.6, size * 0.36, size * 0.24);
      break;
    case 'jumppack':
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.65);
      ctx.lineTo(size * 0.62, size * 0.15);
      ctx.lineTo(size * 0.18, size * 0.08);
      ctx.lineTo(0, size * 0.65);
      ctx.lineTo(-size * 0.18, size * 0.08);
      ctx.lineTo(-size * 0.62, size * 0.15);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'crown':
      ctx.beginPath();
      ctx.moveTo(-size * 0.65, size * 0.42);
      ctx.lineTo(-size * 0.52, -size * 0.42);
      ctx.lineTo(-size * 0.16, 0);
      ctx.lineTo(0, -size * 0.62);
      ctx.lineTo(size * 0.16, 0);
      ctx.lineTo(size * 0.52, -size * 0.42);
      ctx.lineTo(size * 0.65, size * 0.42);
      ctx.closePath();
      ctx.fill();
      break;
    case 'crosshair':
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-size * 0.7, 0);
      ctx.lineTo(size * 0.7, 0);
      ctx.moveTo(0, -size * 0.7);
      ctx.lineTo(0, size * 0.7);
      ctx.stroke();
      break;
    case 'skull':
    default:
      ctx.beginPath();
      ctx.arc(0, -size * 0.12, size * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(-size * 0.22, size * 0.34, size * 0.44, size * 0.22);
      break;
  }

  ctx.restore();
}

export const SkillTreeCanvas: React.FC<SkillTreeCanvasProps> = ({
  tree,
  character,
  weapon,
  allocatedIds,
  availablePoints,
  previewOnly = false,
  onAllocate,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(tree.originNodeId);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoverScreenPos, setHoverScreenPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Camera pan/zoom + smooth target glide
  const camRef = useRef({ x: 0, y: 0, zoom: 0.76, targetX: 0, targetY: 0, gliding: false });
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origCamX: 0,
    origCamY: 0,
  });
  const sparksRef = useRef<UnlockSpark[]>([]);
  const ringsRef = useRef<UnlockRing[]>([]);
  const [zoomDisplay, setZoomDisplay] = useState(76);

  const selectedNode = useMemo(
    () => tree.nodes.find((n) => n.id === selectedNodeId) ?? tree.nodes[0],
    [tree, selectedNodeId]
  );

  const hoveredNode = useMemo(
    () => (hoveredNodeId ? tree.nodes.find((n) => n.id === hoveredNodeId) ?? null : null),
    [tree, hoveredNodeId]
  );

  const computedStats = useMemo(
    () => computePlayerStats(character, weapon, tree, allocatedIds),
    [character, weapon, tree, allocatedIds]
  );

  const isSelectedAllocated = allocatedIds.has(selectedNode.id);
  const selectedBlocker = getExclusiveBlocker(tree, allocatedIds, selectedNode.id);
  const isSelectedAllocatable =
    !previewOnly && canAllocateNode(tree, allocatedIds, selectedNode.id, availablePoints);

  const spawnUnlockBurst = (node: SkillNode) => {
    const count = node.tier === 'keystone' ? 38 : node.tier === 'notable' ? 24 : 16;
    const colors =
      node.tier === 'keystone'
        ? ['#fef08a', '#f59e0b', '#ef4444', '#ffffff']
        : ['#fef08a', '#f0c975', '#d4a652', '#fca5a5'];

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * (node.tier === 'keystone' ? 220 : 140);
      sparksRef.current.push({
        x: node.x,
        y: node.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
      });
    }

    ringsRef.current.push({
      x: node.x,
      y: node.y,
      radius: getNodeRadius(node.tier),
      maxRadius: node.tier === 'keystone' ? 140 : 88,
      color: node.tier === 'keystone' ? '#f59e0b' : '#f0c975',
      life: 0,
      maxLife: 0.55,
    });
  };

  const triggerAllocate = (node: SkillNode) => {
    if (previewOnly || !canAllocateNode(tree, allocatedIds, node.id, availablePoints)) return;
    soundEngine.playSkillUnlock(node.tier);
    spawnUnlockBurst(node);
    onAllocate(node.id);
  };

  const screenToWorld = (sx: number, sy: number, rect: DOMRect) => {
    const cam = camRef.current;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    return {
      wx: (sx - cx) / cam.zoom + cam.x,
      wy: (sy - cy) / cam.zoom + cam.y,
    };
  };

  const findNodeAt = (wx: number, wy: number): SkillNode | null => {
    for (const node of tree.nodes) {
      const r = getNodeRadius(node.tier) + 7;
      if (Math.hypot(wx - node.x, wy - node.y) <= r) {
        return node;
      }
    }
    return null;
  };

  const adjustZoom = (factor: number, anchorX?: number, anchorY?: number) => {
    const canvas = canvasRef.current;
    const cam = camRef.current;
    cam.gliding = false;
    const oldZoom = cam.zoom;
    const newZoom = Math.min(2.0, Math.max(0.45, oldZoom * factor));

    if (canvas && anchorX !== undefined && anchorY !== undefined) {
      const rect = canvas.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const wx = (anchorX - cx) / oldZoom + cam.x;
      const wy = (anchorY - cy) / oldZoom + cam.y;
      cam.zoom = newZoom;
      cam.x = wx - (anchorX - cx) / newZoom;
      cam.y = wy - (anchorY - cy) / newZoom;
    } else {
      cam.zoom = newZoom;
    }
    setZoomDisplay(Math.round(cam.zoom * 100));
  };

  const focusCamera = (tx: number, ty: number, targetZoom?: number) => {
    camRef.current.targetX = tx;
    camRef.current.targetY = ty;
    camRef.current.gliding = true;
    if (targetZoom !== undefined) {
      camRef.current.zoom = targetZoom;
      setZoomDisplay(Math.round(targetZoom * 100));
    }
  };

  // Precompute mutually exclusive pairs for rendering exclusion tethers
  const exclusivePairs = useMemo(() => {
    const groups = new Map<string, SkillNode[]>();
    for (const n of tree.nodes) {
      if (!n.exclusiveGroup) continue;
      const arr = groups.get(n.exclusiveGroup) ?? [];
      arr.push(n);
      groups.set(n.exclusiveGroup, arr);
    }
    const pairs: Array<[SkillNode, SkillNode]> = [];
    for (const arr of groups.values()) {
      if (arr.length >= 2) pairs.push([arr[0], arr[1]]);
    }
    return pairs;
  }, [tree]);

  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();

    const renderGraph = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(renderGraph);
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(rect.width * dpr);
      const targetH = Math.floor(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const t = now * 0.001;
      const cam = camRef.current;

      if (cam.gliding) {
        cam.x += (cam.targetX - cam.x) * Math.min(1, dt * 8);
        cam.y += (cam.targetY - cam.y) * Math.min(1, dt * 8);
        if (Math.hypot(cam.targetX - cam.x, cam.targetY - cam.y) < 1) {
          cam.x = cam.targetX;
          cam.y = cam.targetY;
          cam.gliding = false;
        }
      }

      // Update unlock sparks & shockwave rings
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparksRef.current.splice(i, 1);
          continue;
        }
        sp.vx *= Math.pow(0.92, dt * 60);
        sp.vy *= Math.pow(0.92, dt * 60);
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
      }
      for (let i = ringsRef.current.length - 1; i >= 0; i--) {
        const rg = ringsRef.current[i];
        rg.life += dt;
        if (rg.life >= rg.maxLife) {
          ringsRef.current.splice(i, 1);
          continue;
        }
        const prog = 1 - Math.pow(1 - rg.life / rg.maxLife, 3);
        rg.radius = rg.maxRadius * (0.25 + 0.75 * prog);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      // Cathedral Astrolabe Background
      const bgGrad = ctx.createRadialGradient(
        rect.width * 0.44,
        rect.height * 0.5,
        40,
        rect.width * 0.44,
        rect.height * 0.5,
        Math.max(rect.width, rect.height) * 0.75
      );
      bgGrad.addColorStop(0, '#1c1614');
      bgGrad.addColorStop(0.58, '#110e0e');
      bgGrad.addColorStop(1, '#070606');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, rect.width, rect.height);

      ctx.save();
      ctx.translate(rect.width / 2, rect.height / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // Subtle Astrolabe Concentric Rings
      ctx.strokeStyle = 'rgba(173, 136, 68, 0.08)';
      ctx.lineWidth = 1.5;
      for (const radius of [150, 290, 440, 620]) {
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-720, 0);
      ctx.lineTo(720, 0);
      ctx.moveTo(0, -450);
      ctx.lineTo(0, 450);
      ctx.stroke();

      // Quadrant Tactical Titles
      ctx.font = '700 14px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      for (const br of tree.branches) {
        ctx.fillStyle = `${br.color}66`;
        ctx.fillText(br.name.toUpperCase(), br.focusX * 1.15, br.focusY > 0 ? 415 : -405);
      }

      // 1. Mutually Exclusive Linked Tethers
      for (const [n1, n2] of exclusivePairs) {
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(n1.x, n1.y);
        ctx.lineTo(n2.x, n2.y);
        ctx.stroke();
        // Midpoint exclusion emblem
        const mx = (n1.x + n2.x) / 2;
        const my = (n1.y + n2.y) / 2;
        ctx.setLineDash([]);
        ctx.fillStyle = '#280f12';
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mx, my, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(mx - 4, my - 4);
        ctx.lineTo(mx + 4, my + 4);
        ctx.moveTo(mx + 4, my - 4);
        ctx.lineTo(mx - 4, my + 4);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Graph Edges (Glowing Gold for unlocked, pulsing crimson for frontier, dim iron for locked)
      const drawnEdges = new Set<string>();
      for (const node of tree.nodes) {
        for (const neighborId of node.connections) {
          const key =
            node.id < neighborId ? `${node.id}__${neighborId}` : `${neighborId}__${node.id}`;
          if (drawnEdges.has(key)) continue;
          drawnEdges.add(key);

          const other = tree.nodes.find((n) => n.id === neighborId);
          if (!other) continue;

          const aAlloc = allocatedIds.has(node.id);
          const bAlloc = allocatedIds.has(other.id);

          ctx.save();
          if (aAlloc && bAlloc) {
            // Radiant Molten Gold outer bloom + inner core + flowing light dot
            ctx.strokeStyle = 'rgba(240, 201, 117, 0.36)';
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.moveTo(node.x, node.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();

            ctx.strokeStyle = '#f8df96';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(node.x, node.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();

            // Animated travelling golden spark
            const flow = (t * 0.55 + (node.x + node.y) * 0.002) % 1;
            const fx = node.x + (other.x - node.x) * flow;
            const fy = node.y + (other.y - node.y) * flow;
            ctx.fillStyle = '#fffbeb';
            ctx.beginPath();
            ctx.arc(fx, fy, 3, 0, Math.PI * 2);
            ctx.fill();
          } else if (aAlloc || bAlloc) {
            const unallocNode = aAlloc ? other : node;
            const blocked = Boolean(getExclusiveBlocker(tree, allocatedIds, unallocNode.id));
            if (blocked) {
              ctx.strokeStyle = 'rgba(90, 40, 42, 0.35)';
              ctx.lineWidth = 2;
            } else {
              const pulse = 0.5 + Math.sin(t * 4.5) * 0.28;
              ctx.strokeStyle = `rgba(225, 72, 58, ${pulse})`;
              ctx.lineWidth = 2.6;
              ctx.setLineDash([7, 5]);
              ctx.lineDashOffset = -t * 22;
            }
            ctx.beginPath();
            ctx.moveTo(node.x, node.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();
          } else {
            ctx.strokeStyle = 'rgba(110, 96, 82, 0.28)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(node.x, node.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 3. Nodes
      for (const node of tree.nodes) {
        const r = getNodeRadius(node.tier);
        const allocated = allocatedIds.has(node.id);
        const blocker = getExclusiveBlocker(tree, allocatedIds, node.id);
        const allocatable =
          !previewOnly && canAllocateNode(tree, allocatedIds, node.id, availablePoints);
        const isSelected = node.id === selectedNodeId;
        const isHovered = node.id === hoveredNodeId;

        ctx.save();

        // Outer halo
        if (allocated || allocatable || isSelected || isHovered) {
          const glowR = r + (node.tier === 'keystone' ? 16 : 10);
          const grad = ctx.createRadialGradient(node.x, node.y, r * 0.4, node.x, node.y, glowR);
          if (allocated) {
            grad.addColorStop(
              0,
              node.tier === 'keystone' ? 'rgba(245, 158, 11, 0.6)' : 'rgba(212, 166, 82, 0.48)'
            );
            grad.addColorStop(1, 'rgba(0,0,0,0)');
          } else if (allocatable) {
            const p = 0.34 + Math.sin(t * 5) * 0.14;
            grad.addColorStop(0, `rgba(239, 68, 68, ${p})`);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
          } else {
            grad.addColorStop(0, 'rgba(235, 227, 213, 0.22)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(node.x, node.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }

        const fill = blocker
          ? '#160d0e'
          : allocated
            ? node.tier === 'keystone'
              ? '#4c1114'
              : '#2f2314'
            : allocatable
              ? '#241716'
              : '#131110';

        const border = isSelected
          ? '#fffbeb'
          : blocker
            ? '#522629'
            : allocated
              ? node.tier === 'keystone'
                ? '#fbbf24'
                : '#f0c975'
              : allocatable
                ? '#ef4444'
                : isHovered
                  ? '#b8a489'
                  : node.hasVisualEffect
                    ? '#735f42'
                    : '#473e35';

        ctx.fillStyle = fill;
        ctx.strokeStyle = border;
        ctx.lineWidth = isSelected ? 3.5 : node.tier === 'keystone' ? 3.2 : 2.2;

        if (node.tier === 'keystone') {
          drawPolygon(ctx, node.x, node.y, r, 8, Math.PI / 8);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = allocated ? 'rgba(251, 191, 36, 0.65)' : 'rgba(148, 128, 102, 0.3)';
          ctx.lineWidth = 1.5;
          drawPolygon(ctx, node.x, node.y, r - 6, 8, Math.PI / 8);
          ctx.stroke();
        } else if (node.tier === 'notable') {
          drawPolygon(ctx, node.x, node.y, r, 4, 0);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        const iconColor = blocker
          ? '#573034'
          : allocated
            ? '#fef0c7'
            : allocatable
              ? '#fca5a5'
              : isHovered
                ? '#e0d3be'
                : '#7c7063';
        drawNodeGlyph(
          ctx,
          node.icon,
          node.x,
          node.y,
          iconColor,
          node.tier === 'keystone' ? 19 : node.tier === 'notable' ? 14 : 10
        );

        // Purity Seal wax stamp on allocated nodes
        if (allocated && node.tier !== 'origin') {
          const sx = node.x + r * 0.68;
          const sy = node.y + r * 0.68;
          ctx.fillStyle = '#991b1b';
          ctx.strokeStyle = '#f0c975';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sx, sy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Sealed cross-mark if locked by exclusive choice
        if (blocker) {
          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(node.x - r * 0.55, node.y - r * 0.55);
          ctx.lineTo(node.x + r * 0.55, node.y + r * 0.55);
          ctx.moveTo(node.x + r * 0.55, node.y - r * 0.55);
          ctx.lineTo(node.x - r * 0.55, node.y + r * 0.55);
          ctx.stroke();
        }

        // Labels for Keystones, Origin, Hovered, Selected, or zoomed-in Notables
        if (
          node.tier === 'keystone' ||
          node.tier === 'origin' ||
          isHovered ||
          isSelected ||
          (node.tier === 'notable' && cam.zoom >= 0.85) ||
          cam.zoom >= 1.25
        ) {
          ctx.font =
            node.tier === 'keystone'
              ? '700 13px "Cinzel", Georgia, serif'
              : '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#090707';
          ctx.strokeText(node.name, node.x, node.y + r + 8);
          ctx.fillStyle = blocker
            ? '#7c4549'
            : allocated
              ? '#f8e6b4'
              : allocatable
                ? '#fca5a5'
                : '#bfb29d';
          ctx.fillText(node.name, node.x, node.y + r + 8);
        }

        ctx.restore();
      }

      // 4. Click Upgrade Particle Burst & Shockwave Rings
      for (const rg of ringsRef.current) {
        const alpha = Math.max(0, 1 - rg.life / rg.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 4 * alpha;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (const sp of sparksRef.current) {
        const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - sp.size / 2, sp.y - sp.size / 2, sp.size, sp.size);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderGraph);
    };

    rafId = requestAnimationFrame(renderGraph);
    return () => cancelAnimationFrame(rafId);
  }, [tree, exclusivePairs, allocatedIds, availablePoints, selectedNodeId, hoveredNodeId, previewOnly]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    camRef.current.gliding = false;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origCamX: camRef.current.x,
      origCamY: camRef.current.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        dragRef.current.moved = true;
      }
      camRef.current.x = dragRef.current.origCamX - dx / camRef.current.zoom;
      camRef.current.y = dragRef.current.origCamY - dy / camRef.current.zoom;
      setHoveredNodeId(null);
      return;
    }

    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { wx, wy } = screenToWorld(sx, sy, rect);
    const hit = findNodeAt(wx, wy);
    setHoveredNodeId(hit ? hit.id : null);
    if (hit) {
      setHoverScreenPos({ x: sx, y: sy });
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasDrag = dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.moved = false;
    if (wasDrag) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { wx, wy } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect);
    const hit = findNodeAt(wx, wy);
    if (!hit) return;

    if (
      hit.id === selectedNodeId &&
      !previewOnly &&
      canAllocateNode(tree, allocatedIds, hit.id, availablePoints)
    ) {
      triggerAllocate(hit);
    } else {
      soundEngine.playUiClick();
      setSelectedNodeId(hit.id);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (previewOnly) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { wx, wy } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect);
    const hit = findNodeAt(wx, wy);
    if (hit) triggerAllocate(hit);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    adjustZoom(factor, e.clientX - rect.left, e.clientY - rect.top);
  };

  const tierLabel =
    selectedNode.tier === 'keystone'
      ? 'Keystone · Build-Defining'
      : selectedNode.tier === 'notable'
        ? 'Notable · Mechanic Evolution'
        : selectedNode.tier === 'origin'
          ? 'Origin · Core Doctrine'
          : 'Minor · Combat Attribute';

  const allocatedTotal = Math.max(0, allocatedIds.size - 1);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#080707]/95 backdrop-blur-sm">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-6 border-b border-[#ad8844]/35 bg-[#120f0f] px-6 py-3.5">
        <div className="min-w-0">
          <h2 className="font-display truncate text-lg font-bold tracking-wider text-[#f3ead8]">
            {tree.title}
          </h2>
          <p className="truncate text-xs text-[#a89b87]">
            {tree.nodes.length} Nodes · {allocatedTotal} Allocated · Drag to pan · Scroll to zoom · Double-click connected nodes to allocate
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {!previewOnly ? (
            <div className="flex items-center gap-2.5 border border-[#ad8844]/40 bg-[#1a1413] px-4 py-1.5">
              <span className="text-xs text-[#b5a68e]">Skill Points:</span>
              <span
                className={`font-mono-tabular text-base font-bold ${
                  availablePoints > 0 ? 'text-[#f0c975]' : 'text-[#7c7063]'
                }`}
              >
                {availablePoints}
              </span>
            </div>
          ) : (
            <div className="text-xs font-medium text-[#d4a652]">
              Loadout Preview · {tree.nodes.length} Unique Nodes
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="gothic-button-primary flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#fdf6e7] whitespace-nowrap"
          >
            <X className="h-4 w-4" />
            <span>{previewOnly ? 'Back to Loadout' : 'Resume Battle'}</span>
          </button>
        </div>
      </header>

      {/* Interactive Canvas Workspace */}
      <div className="relative flex flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            dragRef.current.active = false;
            setHoveredNodeId(null);
          }}
          onDoubleClick={handleDoubleClick}
          onWheel={handleWheel}
          className={`h-full w-full ${hoveredNodeId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
        />

        {/* Quick Branch Jump Toolbar (Top-Left) */}
        <div className="pointer-events-auto absolute left-5 top-5 flex flex-wrap items-center gap-1.5 border border-[#ad8844]/35 bg-[#120f0f]/95 p-1.5">
          <button
            type="button"
            onClick={() => focusCamera(0, 0, 0.76)}
            className="px-2.5 py-1.5 text-xs font-medium text-[#e6d7bd] transition-colors hover:bg-[#241e1b] hover:text-white whitespace-nowrap"
          >
            Overview
          </button>
          {tree.branches.map((br) => (
            <button
              key={br.id}
              type="button"
              onClick={() => focusCamera(br.focusX * 0.85, br.focusY * 0.85, 1.02)}
              className="border-l border-[#ad8844]/20 px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[#241e1b] whitespace-nowrap"
              style={{ color: br.color }}
            >
              {br.name}
            </button>
          ))}
        </div>

        {/* Floating Quick Hover Tooltip */}
        {hoveredNode && hoveredNode.id !== selectedNodeId && (
          <div
            className="gothic-panel pointer-events-none absolute z-30 w-64 p-3 text-xs shadow-2xl"
            style={{
              left: Math.min(hoverScreenPos.x + 18, window.innerWidth - 610),
              top: Math.max(72, Math.min(hoverScreenPos.y - 20, window.innerHeight - 280)),
            }}
          >
            <div className="text-[11px] font-medium text-[#d4a652]">
              {hoveredNode.tier.toUpperCase()} · {hoveredNode.branch}
            </div>
            <div className="font-display mt-0.5 text-sm font-bold text-[#f6efe2]">
              {hoveredNode.name}
            </div>
            <div className="mt-1.5 space-y-0.5">
              {hoveredNode.statSummary.slice(0, 3).map((s, idx) => (
                <div
                  key={idx}
                  className={s.startsWith('-') ? 'text-[#f87171]' : 'text-[#e9cf96]'}
                >
                  {s}
                </div>
              ))}
            </div>
            {hoveredNode.exclusiveGroup && (
              <div className="mt-1.5 text-[11px] font-medium text-[#f87171]">
                Exclusive Doctrine: {hoveredNode.exclusiveLabel}
              </div>
            )}
          </div>
        )}

        {/* Bottom-Left Live Stats + Zoom Controls */}
        <div className="pointer-events-auto absolute bottom-5 left-5 flex flex-col gap-2.5">
          <div className="gothic-panel w-64 p-3.5 text-xs">
            <div className="font-display border-b border-[#ad8844]/25 pb-1.5 text-xs font-bold tracking-wider text-[#d4a652]">
              Active Build Stats
            </div>
            <div className="mt-2 grid grid-cols-2 gap-y-1 font-mono-tabular text-[#d9ccb7]">
              <span>Damage:</span>
              <span className="text-right font-semibold text-white">
                {Math.round(computedStats.damage)}
              </span>
              <span>Cadence:</span>
              <span className="text-right font-semibold text-white">
                {computedStats.attacksPerSecond.toFixed(2)}/s
              </span>
              <span>HP / Shield / Armor:</span>
              <span className="text-right font-semibold text-white">
                {computedStats.maxHp}/{computedStats.rosariusShieldMax}/{computedStats.armor}
              </span>
              <span>Crit / Speed:</span>
              <span className="text-right font-semibold text-white">
                {Math.round(computedStats.critChance * 100)}% / {Math.round(computedStats.moveSpeed)}
              </span>
              {weapon.id === 'bolter' ? (
                <>
                  <span>Bolts / Pierce / Bounce:</span>
                  <span className="text-right font-semibold text-[#f0c975]">
                    {computedStats.projectileCount} / {computedStats.pierce} / {computedStats.ricochet}
                  </span>
                  <span>Servo-Skulls / Orbital:</span>
                  <span className="text-right font-semibold text-[#f0c975]">
                    {computedStats.servoSkullCount} / Lvl {computedStats.orbitalStrikeLevel}
                  </span>
                </>
              ) : (
                <>
                  <span>Range / Bleed DPS:</span>
                  <span className="text-right font-semibold text-[#f0c975]">
                    {Math.round(computedStats.range)}px / {Math.round(computedStats.bleedDps)}
                  </span>
                  <span>Blades / Grenades:</span>
                  <span className="text-right font-semibold text-[#f0c975]">
                    {computedStats.orbitingBladesCount} / {computedStats.fragGrenadeCount}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 border border-[#ad8844]/40 bg-[#141110]/95 p-1.5">
            <button
              type="button"
              onClick={() => adjustZoom(1.18)}
              title="Zoom In"
              className="flex h-8 w-8 items-center justify-center text-[#d8cbb5] transition-colors hover:bg-[#241e1b] hover:text-white"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <span className="font-mono-tabular w-12 text-center text-xs text-[#b5a68e]">
              {zoomDisplay}%
            </span>
            <button
              type="button"
              onClick={() => adjustZoom(0.84)}
              title="Zoom Out"
              className="flex h-8 w-8 items-center justify-center text-[#d8cbb5] transition-colors hover:bg-[#241e1b] hover:text-white"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => focusCamera(0, 0, 0.76)}
              title="Reset View"
              className="flex h-8 w-8 items-center justify-center border-l border-[#ad8844]/25 pl-1 text-[#d8cbb5] transition-colors hover:bg-[#241e1b] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right Node Inspector Dossier */}
        <aside className="gothic-panel absolute right-5 top-5 flex w-80 max-w-[calc(100vw-2.5rem)] flex-col p-5">
          <div className="text-xs font-medium text-[#c9a252]">
            {tierLabel} · {selectedNode.branch}
          </div>
          <h3 className="font-display mt-1 text-xl font-bold text-[#f6efe2]">
            {selectedNode.name}
          </h3>

          {selectedNode.exclusiveGroup && (
            <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#f87171]">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>Exclusive Linked Doctrine · {selectedNode.exclusiveLabel}</span>
            </div>
          )}

          <p className="mt-3 text-xs leading-relaxed text-[#cabda7]">
            {selectedNode.description}
          </p>

          <div className="mt-4 space-y-1.5 border-t border-[#ad8844]/25 pt-3">
            {selectedNode.statSummary.map((line, idx) => {
              const isPenalty = line.startsWith('-') || line.startsWith('Exclusive:') || line.startsWith('Drawback:');
              const isVisual = line.startsWith('Visual:');
              return (
                <div
                  key={idx}
                  className={`text-xs font-medium ${
                    isPenalty
                      ? 'text-[#f87171]'
                      : isVisual
                        ? 'text-[#7dd3fc]'
                        : 'text-[#e9cf96]'
                  }`}
                >
                  {line}
                </div>
              );
            })}
          </div>

          {selectedNode.drawback && (
            <div className="mt-3 border border-[#991b1b]/50 bg-[#2a0f10]/60 p-2.5 text-xs text-[#fca5a5]">
              Trade-off: {selectedNode.drawback}
            </div>
          )}

          {/* Action Footer */}
          <div className="mt-5 border-t border-[#ad8844]/25 pt-4">
            {isSelectedAllocated ? (
              <div className="flex items-center justify-center gap-2 border border-[#d4a652]/40 bg-[#1f1912] py-2.5 text-xs font-semibold text-[#f0c975]">
                <Check className="h-4 w-4" />
                <span>Doctrine Allocated</span>
              </div>
            ) : selectedBlocker ? (
              <div className="flex items-center justify-center gap-2 border border-[#7f1d1d]/60 bg-[#210d0f] px-3 py-2.5 text-center text-xs text-[#fca5a5]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>Sealed by {selectedBlocker.name}</span>
              </div>
            ) : previewOnly ? (
              <div className="text-center text-xs text-[#9b8d79]">
                Earn Gene-Seed XP in battle to unlock this node.
              </div>
            ) : isSelectedAllocatable ? (
              <button
                type="button"
                onClick={() => triggerAllocate(selectedNode)}
                className="gothic-button-primary w-full py-2.5 text-xs font-bold tracking-wider text-[#fdf6e7] transition-all active:scale-[0.98]"
              >
                Allocate Point (1 pt)
              </button>
            ) : (
              <div className="flex items-center justify-center gap-2 border border-[#3b332c] bg-[#141211] py-2.5 text-xs text-[#8f8270]">
                <Lock className="h-3.5 w-3.5" />
                <span>
                  {availablePoints <= 0
                    ? 'No Skill Points Available'
                    : 'Unlock an Adjacent Node First'}
                </span>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
