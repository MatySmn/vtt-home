<script setup lang="ts">
import type { GuideStep } from '~/lib/guide'

// Small drawings that show each step as it looks on the map. They are drawn in
// their final state; the motion that leads there is left out for reduced motion.
defineProps<{ step: GuideStep['id'] }>()

const POINTER = 'M0 0l13 7.5-5.5 1.5L5 14z'
const TARGET = 'M7 1a6 6 0 1 0 .01 0z M7 4a3 3 0 1 0 .01 0z'
</script>

<template>
  <svg class="picture" viewBox="0 0 306 140" aria-hidden="true">
    <defs>
      <pattern id="guide-cells" width="10" height="10" patternUnits="userSpaceOnUse">
        <path d="M0 0H10V10" class="print" />
      </pattern>
      <!-- A dungeon and a forest path. One cell is 10 wide. -->
      <symbol id="guide-dungeon" viewBox="0 0 160 100">
        <rect width="160" height="100" class="rock" />
        <g id="guide-rooms">
          <path v-for="fill in ['var(--espresso-500)', 'url(#guide-cells)']" :key="fill" :fill="fill" d="M10 10h50v40H10z M80 10h60v30H80z M10 70h50v20H10z M90 60h50v30H90z M60 20h20v10H60z M30 50h10v20H30z M110 40h10v20h-10z M60 80h30v10H60z" />
        </g>
      </symbol>
      <symbol id="guide-forest" viewBox="0 0 160 100">
        <rect width="160" height="100" class="rock" />
        <path d="M-5 80C40 90 50 30 90 45s40 30 80-20" class="road" />
        <path class="trees" d="M22 30a11 11 0 1 0 .1 0z M50 12a9 9 0 1 0 .1 0z M84 66a12 12 0 1 0 .1 0z M118 72a9 9 0 1 0 .1 0z M108 6a11 11 0 1 0 .1 0z M8 92a9 9 0 1 0 .1 0z M146 52a10 10 0 1 0 .1 0z" />
      </symbol>
      <symbol id="guide-token" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="11" class="token-back" />
        <path d="M12 5.6a3.7 3.7 0 1 0 .01 0z M5 19.3a7.2 7.2 0 0 1 14 0A10.2 10.2 0 0 1 5 19.3z" class="token-figure" />
      </symbol>
      <symbol id="guide-screen" viewBox="0 0 110 76">
        <path d="M55 64v9 M38 74h34" class="stand" />
        <rect x="1" y="1" width="108" height="64" rx="3" class="screen" />
      </symbol>
    </defs>

    <!-- An image becomes a scene in the list. -->
    <template v-if="step === 'scenes'">
      <rect x="186" y="10" width="108" height="120" rx="4" class="panel" />
      <g v-for="y in [18, 104]" :key="y" :transform="`translate(192 ${y})`">
        <rect width="96" height="16" rx="2" class="row" />
        <path d="M6 5h3.5l1 1.5H16V12H6z" class="line" />
        <rect x="22" y="6" :width="y === 18 ? 40 : 30" height="4" rx="2" class="word" />
      </g>
      <svg x="200" y="38" width="88" height="26" viewBox="0 48 160 47"><use href="#guide-forest" width="160" height="100" /></svg>
      <rect x="200" y="38" width="88" height="26" rx="2" class="edge" />
      <g class="scene-new">
        <svg x="200" y="70" width="88" height="26" viewBox="0 5 160 47"><use href="#guide-dungeon" width="160" height="100" /></svg>
        <rect x="200" y="70" width="88" height="26" rx="2" class="chosen" />
      </g>
      <path d="M140 76h34" class="trail still" />
      <g class="image">
        <use href="#guide-dungeon" x="24" y="38" width="104" height="65" />
        <rect x="24" y="38" width="104" height="65" rx="2" class="photo" />
        <path :d="POINTER" transform="translate(98 84)" class="pointer" />
      </g>
    </template>

    <!-- Drag to move, then spread two fingers to zoom. -->
    <template v-else-if="step === 'move'">
      <g class="ground">
        <use href="#guide-dungeon" x="-42" y="-50" width="384" height="240" />
      </g>
      <path d="M153 40v-14 M148 31l5-5 5 5 M153 100v14 M148 109l5 5 5-5 M123 70h-14 M114 65l-5 5 5 5 M183 70h14 M192 65l5 5-5 5" class="direction still" />
      <path :d="POINTER" class="pointer hand" />
      <circle cx="153" cy="70" r="8" class="finger one" />
      <circle cx="153" cy="70" r="8" class="finger two" />
    </template>

    <!-- The box is moved and resized until its lines cover the printed ones. -->
    <template v-else-if="step === 'grid'">
      <use href="#guide-dungeon" x="-7" y="0" width="320" height="200" />
      <g class="box">
        <path d="M-900-900H900V900H-900z M0 0V60H60V0z" fill-rule="evenodd" class="shade" />
        <path d="M0 0H60V60H0z M20 0V60 M40 0V60 M0 20H60 M0 40H60" class="box-line" />
      </g>
      <circle r="4" class="handle first" />
      <circle r="4" class="handle second" />
      <path :d="POINTER" class="pointer align" />
    </template>

    <!-- A token goes from the list to a cell; clicked there, its options appear. -->
    <template v-else-if="step === 'tokens'">
      <use href="#guide-dungeon" x="-7" y="0" width="320" height="200" />
      <rect x="206" y="8" width="92" height="124" rx="4" class="panel" />
      <g v-for="(word, row) in [34, 42, 28]" :key="row">
        <use href="#guide-token" x="214" :y="20 + row * 36" width="24" height="24" />
        <rect x="246" :y="30 + row * 36" :width="word" height="4" rx="2" class="word" />
      </g>
      <use href="#guide-token" x="94" y="61" width="18" height="18" />
      <path d="M208 68C160 92 110 90 76 76" class="trail still" />
      <g class="placed">
        <circle cx="63" cy="70" r="11" class="halo" />
        <use href="#guide-token" x="53" y="60" width="20" height="20" />
      </g>
      <g class="options">
        <rect x="18" y="34" width="90" height="18" rx="4" class="panel" />
        <rect x="25" y="41" width="22" height="4" rx="2" class="word" />
        <rect x="55" y="37" width="12" height="12" rx="2" class="chosen" />
        <rect x="70" y="37" width="12" height="12" rx="2" class="edge" />
        <rect x="85" y="37" width="16" height="12" rx="2" class="edge" />
      </g>
      <path :d="POINTER" class="pointer carry" />
    </template>

    <!-- The laptop of the game master and the screen for the players show the same map. -->
    <template v-else-if="step === 'display'">
      <rect x="22" y="38" width="112" height="70" rx="4" class="screen own" />
      <svg x="25" y="41" width="106" height="64" viewBox="0 0 160 96">
        <use href="#guide-dungeon" width="160" height="100" />
        <use href="#guide-token" x="30" y="20" width="20" height="20" />
        <rect x="118" y="6" width="38" height="86" rx="3" class="panel" />
        <path d="M124 18h26 M124 32h26 M124 46h26" class="line" />
        <path d="M5 6h10v10H5z M5 20h10v10H5z M5 34h10v10H5z" class="panel" />
      </svg>
      <path d="M12 112h132l-6 6H18z" class="base" />
      <path d="M142 72h30" class="trail flow" />
      <use href="#guide-screen" x="180" y="30" width="110" height="76" />
      <svg x="183" y="33" width="104" height="60" viewBox="0 0 160 92" class="lit">
        <use href="#guide-dungeon" width="160" height="100" />
        <use href="#guide-token" x="30" y="20" width="20" height="20" />
      </svg>
      <rect x="181" y="31" width="108" height="64" rx="3" class="seen lit" />
    </template>

    <!-- A click on the target of another scene puts it on the screen. -->
    <template v-else-if="step === 'show'">
      <g v-for="(name, tab) in ['a', 'b']" :key="name" :transform="`translate(${52 + tab * 104} 10)`">
        <rect width="98" height="24" rx="4" class="panel" />
        <path :d="TARGET" transform="translate(7 5)" class="target" />
        <path :d="TARGET" transform="translate(7 5)" class="target on" :class="name" />
        <rect x="30" y="10" :width="tab ? 44 : 52" height="4" rx="2" class="word" />
      </g>
      <use href="#guide-screen" x="98" y="50" width="110" height="76" />
      <svg x="101" y="53" width="104" height="60" viewBox="0 0 160 92">
        <use href="#guide-dungeon" width="160" height="100" />
        <use href="#guide-forest" width="160" height="100" class="b" />
      </svg>
      <rect x="99" y="51" width="108" height="64" rx="3" class="seen" />
      <path :d="POINTER" class="pointer choose" />
    </template>

    <!-- The screen shows what is inside the frame. -->
    <template v-else-if="step === 'playerView'">
      <use href="#guide-dungeon" x="12" y="20" width="160" height="100" />
      <g class="frame">
        <path d="M0 0h62v36H0z" class="seen" />
        <circle v-for="[x, y] in [[0, 0], [62, 0], [0, 36], [62, 36]]" :key="`${x}-${y}`" :cx="x" :cy="y" r="3" class="corner" />
        <path :d="POINTER" transform="translate(30 17)" class="pointer" />
      </g>
      <use href="#guide-screen" x="186" y="34" width="110" height="76" />
      <svg x="189" y="37" width="104" height="60" viewBox="0 0 62 36">
        <use href="#guide-dungeon" width="160" height="100" class="part" />
      </svg>
      <rect x="187" y="35" width="108" height="64" rx="3" class="seen" />
    </template>

    <!-- Holding the pointer still lights up the spot on both sides. -->
    <template v-else>
      <use href="#guide-dungeon" x="12" y="20" width="160" height="100" />
      <use href="#guide-screen" x="186" y="34" width="110" height="76" />
      <svg x="189" y="37" width="104" height="60" viewBox="0 0 160 92"><use href="#guide-dungeon" width="160" height="100" /></svg>
      <rect x="187" y="35" width="108" height="64" rx="3" class="seen" />
      <g v-for="[x, y, size] in [[122, 50, 1], [260.5, 56.5, 0.72]]" :key="x" :transform="`translate(${x} ${y}) scale(${size})`">
        <circle r="14" class="ring" />
        <circle r="24" class="ring late" />
        <circle r="4" class="dot" />
      </g>
      <circle cx="122" cy="50" r="11" pathLength="100" class="charge" />
      <path :d="POINTER" transform="translate(122 50)" class="pointer" />
    </template>
  </svg>
</template>

<style scoped>
.picture {
  display: block;
  width: 100%;
  flex: none;
  border-radius: var(--radius-md);
  background: var(--espresso-950);
  box-shadow: 0 0 0 1px #000, 0 0 0 2px var(--glass-edge);
}

.rock { fill: var(--espresso-800); }
.print { fill: none; stroke: rgb(18 13 10 / 0.6); stroke-width: 1; }
.road { fill: none; stroke: var(--espresso-500); stroke-width: 16; }
.trees { fill: var(--espresso-600); stroke: var(--espresso-950); }
.token-back { fill: var(--espresso-700); stroke: var(--espresso-100); stroke-width: 1.6; }
.token-figure { fill: var(--espresso-200); }
.panel { fill: var(--espresso-900); stroke: var(--espresso-600); stroke-width: 0.8; }
.row { fill: var(--espresso-800); }
.word { fill: var(--espresso-400); }
.line { fill: none; stroke: var(--espresso-400); stroke-width: 1.4; }
.edge { fill: none; stroke: var(--espresso-600); }
.stand { fill: none; stroke: var(--espresso-500); stroke-width: 3; stroke-linecap: round; }
.screen { fill: #000; stroke: var(--espresso-500); stroke-width: 2; }
.base { fill: var(--espresso-600); }
.photo { fill: none; stroke: var(--espresso-100); stroke-width: 2.5; }
.shade { fill: rgb(0 0 0 / 0.45); }
.pointer { fill: #fff; stroke: #000; stroke-width: 1.2; stroke-linejoin: round; }

/* Saffron: what the game master does. */
.chosen,
.box-line,
.halo { fill: none; stroke: var(--saffron-500); stroke-width: 1.6; }
.box-line { vector-effect: non-scaling-stroke; }
.handle { fill: #fff; stroke: var(--saffron-500); stroke-width: 1.6; }
.trail { fill: none; stroke: var(--saffron-400); stroke-width: 1.8; stroke-linecap: round; stroke-dasharray: 1 5; }
.direction { fill: none; stroke: var(--saffron-400); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

/* Honey: what the players see. */
.seen { fill: none; stroke: var(--saffron-300); stroke-width: 1.8; filter: drop-shadow(0 0 3px rgb(249 210 112 / 0.6)); }
.corner { fill: #fff; stroke: var(--saffron-300); stroke-width: 1.4; }
.target { fill: none; stroke: var(--espresso-400); stroke-width: 1.5; }
.target.on { stroke: var(--saffron-300); filter: drop-shadow(0 0 3px rgb(249 210 112 / 0.85)); }
.ring,
.charge { fill: none; stroke: var(--saffron-300); stroke-width: 2.4; filter: drop-shadow(0 0 2px #000); }
.late { opacity: 0.45; }
.dot { fill: var(--saffron-300); stroke: #000; stroke-width: 0.8; }

/* ---- The final state ---- */

.finger { fill: rgb(244 235 222 / 0.35); stroke: #fff; stroke-width: 1.4; opacity: 0; }
.charge { opacity: 0; }
.target.a { opacity: 0; }
.hand { transform: translate(147px, 63px); }
.box { transform: translate(193px, 20px); }
.first { transform: translate(193px, 20px); }
.second { transform: translate(253px, 80px); }
.align { transform: translate(253px, 80px); }
.carry { transform: translate(66px, 73px); }
.choose { transform: translate(171px, 24px); }
.frame { transform: translate(94px, 26px); }
.part { transform: translate(-82px, -6px); }

/* ---- The way there ---- */

@media (prefers-reduced-motion: no-preference) {
  .still { display: none; }

  .image,
  .scene-new,
  .ground,
  .hand,
  .finger,
  .box,
  .handle,
  .align,
  .placed,
  .options,
  .carry,
  .lit,
  .a,
  .b,
  .choose,
  .frame,
  .part,
  .ring,
  .dot,
  .charge {
    animation-duration: 5s;
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
  }

  .image { transform-box: fill-box; transform-origin: center; animation-name: image; }
  .scene-new { animation-name: scene-new; }
  .ground { transform-origin: 153px 70px; animation-name: ground; }
  .hand { animation-name: hand; }
  .one { animation-name: finger-one; }
  .two { animation-name: finger-two; }
  .box { animation-name: box; }
  .first { animation-name: first; }
  .second { animation-name: second; }
  .align { animation-name: align; }
  .placed { animation-name: placed; }
  .options { animation-name: options; }
  .carry { animation-name: carry; }
  .flow { animation: flow 0.9s linear infinite; }
  .lit { animation-name: lit; }
  .a { animation-name: leave; }
  .b { animation-name: arrive; }
  .choose { animation-name: choose; }
  .frame { animation-name: frame; }
  .part { animation-name: part; }
  .ring { animation-name: ring; }
  .ring.late { animation-name: ring-late; }
  .dot { animation-name: dot; }
  .charge { stroke-dasharray: 100; animation-name: charge; }
}

@keyframes image {
  0%, 15% { transform: none; opacity: 1; }
  45% { transform: translate(168px, 12px) scale(0.7); opacity: 1; }
  50%, 92% { transform: translate(168px, 12px) scale(0.7); opacity: 0; }
  93% { transform: none; opacity: 0; }
}
@keyframes scene-new {
  0%, 44% { opacity: 0; }
  50%, 92% { opacity: 1; }
  97%, 100% { opacity: 0; }
}
@keyframes ground {
  0%, 10% { transform: none; }
  38%, 52% { transform: translate(-48px, -18px); }
  78%, 92% { transform: translate(-48px, -18px) scale(1.45); }
  100% { transform: none; }
}
@keyframes hand {
  0%, 10% { transform: translate(180px, 78px); opacity: 1; }
  38% { transform: translate(132px, 60px); opacity: 1; }
  45%, 95% { transform: translate(132px, 60px); opacity: 0; }
  96% { transform: translate(180px, 78px); opacity: 0; }
  100% { transform: translate(180px, 78px); opacity: 1; }
}
@keyframes finger-one {
  0%, 46% { transform: translate(-12px, 8px); opacity: 0; }
  52% { transform: translate(-12px, 8px); opacity: 1; }
  78% { transform: translate(-38px, 25px); opacity: 1; }
  84%, 100% { transform: translate(-38px, 25px); opacity: 0; }
}
@keyframes finger-two {
  0%, 46% { transform: translate(12px, -8px); opacity: 0; }
  52% { transform: translate(12px, -8px); opacity: 1; }
  78% { transform: translate(38px, -25px); opacity: 1; }
  84%, 100% { transform: translate(38px, -25px); opacity: 0; }
}
@keyframes box {
  0%, 10% { transform: translate(183px, 29px) scale(0.74); }
  32%, 45% { transform: translate(193px, 20px) scale(0.74); }
  70%, 100% { transform: translate(193px, 20px); }
}
@keyframes first {
  0%, 10% { transform: translate(183px, 29px); }
  32%, 100% { transform: translate(193px, 20px); }
}
@keyframes second {
  0%, 10% { transform: translate(227.4px, 73.4px); }
  32%, 45% { transform: translate(237.4px, 64.4px); }
  70%, 100% { transform: translate(253px, 80px); }
}
@keyframes align {
  0%, 10% { transform: translate(205px, 51px); }
  32% { transform: translate(215px, 42px); }
  45% { transform: translate(237.4px, 64.4px); }
  70%, 100% { transform: translate(253px, 80px); }
}
@keyframes placed {
  0%, 12% { transform: translate(163px, -2px); opacity: 0; }
  14% { transform: translate(163px, -2px); opacity: 1; }
  46%, 94% { transform: none; opacity: 1; }
  99%, 100% { transform: none; opacity: 0; }
}
@keyframes carry {
  0%, 12% { transform: translate(229px, 71px); }
  46%, 94% { transform: translate(66px, 73px); }
  100% { transform: translate(229px, 71px); }
}
@keyframes options {
  0%, 60% { opacity: 0; }
  64%, 94% { opacity: 1; }
  99%, 100% { opacity: 0; }
}
@keyframes flow {
  to { stroke-dashoffset: -12; }
}
@keyframes lit {
  0%, 24% { opacity: 0; }
  36%, 95% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes leave {
  0%, 44% { opacity: 1; }
  48%, 94% { opacity: 0; }
  100% { opacity: 1; }
}
@keyframes arrive {
  0%, 44% { opacity: 0; }
  48%, 94% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes choose {
  0%, 10% { transform: translate(236px, 92px); }
  40%, 80% { transform: translate(171px, 24px); }
  100% { transform: translate(236px, 92px); }
}
@keyframes frame {
  0%, 15% { transform: translate(17px, 28px); }
  50%, 75% { transform: translate(94px, 26px); }
  100% { transform: translate(17px, 28px); }
}
@keyframes part {
  0%, 15% { transform: translate(-5px, -8px); }
  50%, 75% { transform: translate(-82px, -6px); }
  100% { transform: translate(-5px, -8px); }
}
@keyframes charge {
  0%, 12% { stroke-dashoffset: 100; opacity: 1; }
  32% { stroke-dashoffset: 0; opacity: 1; }
  34%, 100% { stroke-dashoffset: 0; opacity: 0; }
}
@keyframes ring {
  0%, 34% { transform: scale(0.3); opacity: 0; }
  36% { transform: scale(0.3); opacity: 1; }
  52% { opacity: 0.9; }
  64%, 100% { transform: scale(1.7); opacity: 0; }
}
@keyframes ring-late {
  0%, 42% { transform: scale(0.2); opacity: 0; }
  44% { transform: scale(0.2); opacity: 1; }
  62% { opacity: 0.9; }
  74%, 100% { transform: scale(1.1); opacity: 0; }
}
@keyframes dot {
  0%, 34% { opacity: 0; }
  36%, 68% { opacity: 1; }
  78%, 100% { opacity: 0; }
}
</style>
