<script setup lang="ts">
// The alignment box is moved and resized until its lines cover the printed ones.
// Drawn in its final state; the motion that leads there is left out for reduced motion.
const ROOMS = 'M10 10h50v40H10z M80 10h60v30H80z M10 70h50v20H10z M90 60h50v30H90z M60 20h20v10H60z M30 50h10v20H30z M110 40h10v20h-10z M60 80h30v10H60z'
</script>

<template>
  <svg class="drawing" viewBox="0 0 306 138" aria-hidden="true">
    <defs>
      <pattern id="align-cells" width="10" height="10" patternUnits="userSpaceOnUse">
        <path d="M0 0H10V10" class="print" />
      </pattern>
    </defs>
    <!-- A dungeon with a printed grid. One cell is 10 wide, shown at twice the size. -->
    <g transform="translate(-7 0) scale(2)">
      <rect width="160" height="100" class="rock" />
      <path :d="ROOMS" class="floor" />
      <path :d="ROOMS" fill="url(#align-cells)" />
    </g>
    <g class="box">
      <path d="M-900-900H900V900H-900z M0 0V60H60V0z" fill-rule="evenodd" class="shade" />
      <path d="M0 0H60V60H0z M20 0V60 M40 0V60 M0 20H60 M0 40H60" class="line" />
    </g>
    <circle r="4" class="handle first" />
    <circle r="4" class="handle second" />
    <path d="M0 0l13 7.5-5.5 1.5L5 14z" class="pointer" />
  </svg>
</template>

<style scoped>
.drawing {
  display: block;
  width: 100%;
  max-width: 480px;
  border-radius: var(--radius-md);
  background: var(--espresso-950);
  box-shadow: 0 0 0 1px #000, 0 0 0 2px var(--glass-edge);
}

.rock { fill: var(--espresso-800); }
.floor { fill: var(--espresso-500); }
.print { fill: none; stroke: rgb(18 13 10 / 0.6); }
.shade { fill: rgb(0 0 0 / 0.45); }
.line { fill: none; stroke: var(--saffron-500); stroke-width: 1.6; vector-effect: non-scaling-stroke; }
.handle { fill: #fff; stroke: var(--saffron-500); stroke-width: 1.6; }
.pointer { fill: #fff; stroke: #000; stroke-width: 1.2; stroke-linejoin: round; }

.box,
.first { transform: translate(193px, 20px); }
.second,
.pointer { transform: translate(253px, 80px); }

@media (prefers-reduced-motion: no-preference) {
  .box,
  .handle,
  .pointer {
    animation-duration: 6s;
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
  }

  .box { animation-name: box; }
  .first { animation-name: first; }
  .second { animation-name: second; }
  .pointer { animation-name: pointer; }
}

@keyframes box {
  0%, 10% { transform: translate(183px, 29px) scale(0.74); }
  30%, 40% { transform: translate(193px, 20px) scale(0.74); }
  62%, 100% { transform: translate(193px, 20px); }
}

@keyframes first {
  0%, 10% { transform: translate(183px, 29px); }
  30%, 100% { transform: translate(193px, 20px); }
}

@keyframes second {
  0%, 10% { transform: translate(227.4px, 73.4px); }
  30%, 40% { transform: translate(237.4px, 64.4px); }
  62%, 100% { transform: translate(253px, 80px); }
}

@keyframes pointer {
  0%, 10% { transform: translate(205px, 51px); }
  30% { transform: translate(215px, 42px); }
  40% { transform: translate(237.4px, 64.4px); }
  62%, 100% { transform: translate(253px, 80px); }
}
</style>
