<script setup lang="ts">
import type { WikiHit, WikiSection } from '~/lib/wiki'
import { loadArticle, loadPages, PLUGIN_PAGES, WIKI_ICONS, WIKI_PAGES } from '~/wiki'
import { settingsText } from '~/wiki/settings'

const { t, locale } = useI18n()
const { optionalPlugins } = usePlugins()
const route = useRoute()

const pageId = (route.params.page as string) || WIKI_PAGES[0]!
const exists = WIKI_PAGES.includes(pageId)

async function load(language: string) {
  const [pages, article] = await Promise.all([loadPages(language), exists ? loadArticle(language, pageId) : null])
  return { pages, article }
}

const content = shallowRef(await load(locale.value))

/** With the settings of each plugin, which WikiSettings shows on its page besides the text. */
const searchable = computed(() => content.value.pages.map((page) => {
  const plugin = optionalPlugins.value.find(({ id }) => id === page.id)
  const withSettings = (section: WikiSection) => (plugin && section.anchor === 'settings' ? { ...section, text: `${section.text} ${settingsText(plugin, t)}`.trim() } : section)
  return { ...page, sections: page.sections.map(withSettings) }
}))
const title = computed(() => content.value.pages.find(page => page.id === pageId)?.title)

/** The core first, then the plugins under a heading of their own. */
const chapters = computed(() => [false, true].map(ofPlugins => ({
  title: ofPlugins ? t('settings.sections.plugins') : '',
  pages: content.value.pages
    .filter(page => PLUGIN_PAGES.includes(page.id) === ofPlugins)
    .map(page => ({ ...page, icon: WIKI_ICONS[page.id] ?? optionalPlugins.value.find(plugin => plugin.id === page.id)?.icon })),
})).filter(chapter => chapter.pages.length))

const contentsOpen = ref(false)
const articleElement = ref<HTMLElement>()
/** The section being read; empty above the first one. */
const activeAnchor = ref('')
/** Where a link scrolled to. A section near the end cannot reach the top, but stays the active one there. */
let linkedPosition = -1

function headings(): HTMLElement[] {
  return [...articleElement.value?.querySelectorAll<HTMLElement>('h2[id]') ?? []]
}

function goTo(anchor: string) {
  const heading = headings().find(element => element.id === anchor)
  if (heading) {
    heading.scrollIntoView()
  }
  else {
    window.scrollTo(0, 0)
  }
  activeAnchor.value = heading ? anchor : ''
  linkedPosition = window.scrollY
}

function onScroll() {
  if (window.scrollY === linkedPosition) {
    return
  }
  linkedPosition = -1
  const read = headings().filter(heading => heading.getBoundingClientRect().top < window.innerHeight / 4)
  activeAnchor.value = read.at(-1)?.id ?? ''
}

function openHit(hit: WikiHit) {
  if (hit.page === pageId) {
    goTo(hit.anchor)
  }
}

function openPage(id: string) {
  contentsOpen.value = false
  if (id === pageId) {
    goTo('')
  }
}

watch(() => route.hash, hash => goTo(hash.slice(1)))

// The sections have the same anchors in every language, so the reader keeps the place.
watch(locale, async (language) => {
  const next = await load(language)
  if (language === locale.value) {
    const anchor = activeAnchor.value
    content.value = next
    await nextTick()
    if (anchor) {
      goTo(anchor)
    }
  }
})

onMounted(async () => {
  window.addEventListener('scroll', onScroll, { passive: true })
  if (route.hash) {
    goTo(route.hash.slice(1))
    // Until the font is there, the lines above wrap differently.
    await document.fonts.ready
    goTo(route.hash.slice(1))
  }
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))

useHead({ title: () => [title.value, t('wiki.title'), 'vtt-home'].filter(Boolean).join(' · ') })
</script>

<template>
  <div class="page" @keydown.esc="contentsOpen = false">
    <header class="header">
      <div class="start">
        <UiIconButton
          icon="menu"
          class="contents-button"
          :label="t('wiki.contents')"
          :aria-expanded="contentsOpen"
          aria-controls="wiki-contents"
          @click="contentsOpen = !contentsOpen"
        />
        <NuxtLink to="/wiki" class="brand" @click="openPage(WIKI_PAGES[0]!)">
          <BrandMark :size="28" />
          <span class="name">vtt-home <span class="wiki">{{ t('wiki.title') }}</span></span>
        </NuxtLink>
      </div>
      <WikiSearch :pages="searchable" @open="openHit" />
      <div class="end">
        <UiButton to="/" variant="ghost" class="home">
          {{ t('campaigns.title') }}
        </UiButton>
        <LanguageSwitch />
      </div>
    </header>

    <div class="layout">
      <div v-if="contentsOpen" class="outside" @click="contentsOpen = false" />
      <nav id="wiki-contents" class="contents" :class="{ open: contentsOpen }" :aria-label="t('wiki.contents')">
        <template v-for="chapter in chapters" :key="chapter.title">
          <h2 v-if="chapter.title" class="section-title chapter">
            {{ chapter.title }}
          </h2>
          <ul>
            <li v-for="page in chapter.pages" :key="page.id">
              <NuxtLink
                :to="`/wiki/${page.id}`"
                class="contents-link page-link"
                :class="{ current: page.id === pageId }"
                :aria-current="page.id === pageId ? 'page' : undefined"
                @click="openPage(page.id)"
              >
                {{ page.title }}
                <span v-if="page.icon" class="symbol" aria-hidden="true">(<UiIcon :icon="page.icon" :size="15" />)</span>
              </NuxtLink>
              <ul v-if="page.id === pageId && page.sections.length > 1" class="sections">
                <li v-for="section in page.sections.slice(1)" :key="section.anchor">
                  <NuxtLink
                    :to="`/wiki/${page.id}#${section.anchor}`"
                    class="contents-link section"
                    :class="{ current: section.anchor === activeAnchor }"
                    :aria-current="section.anchor === activeAnchor ? 'location' : undefined"
                    @click="contentsOpen = false"
                  >
                    {{ section.title }}
                  </NuxtLink>
                </li>
              </ul>
            </li>
          </ul>
        </template>
      </nav>

      <main ref="articleElement" class="main">
        <component :is="content.article" v-if="content.article" class="article" />
        <UiEmptyState v-else icon="book" class="missing" :title="t('wiki.notFound')">
          <UiButton to="/wiki" icon="arrowLeft">
            {{ t('wiki.toStart') }}
          </UiButton>
        </UiEmptyState>
      </main>
    </div>
  </div>
</template>

<style scoped>
.page {
  --header-height: 60px;
  min-height: 100%;
  background:
    radial-gradient(ellipse 70% 50% at 50% -20%, rgb(244 179 36 / 0.1), transparent 60%),
    var(--color-bg);
}

.header {
  position: sticky;
  top: 0;
  z-index: 5;
  display: grid;
  grid-template-columns: 1fr minmax(0, 440px) 1fr;
  align-items: center;
  gap: var(--space-4);
  height: var(--header-height);
  padding: 0 var(--space-6);
  border-bottom: 1px solid #000;
  background: var(--color-surface);
  box-shadow: inset 0 -1px 0 var(--glass-edge);
}

.start,
.end {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.end {
  justify-content: end;
}

.brand {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  border-radius: var(--radius-sm);
  color: var(--color-text);
  font-size: var(--text-lg);
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
}

.wiki {
  color: var(--color-text-secondary);
  font-weight: 400;
}

.contents-button {
  display: none;
}

.layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 680px);
  justify-content: center;
  gap: 56px;
  padding: 0 var(--space-6);
}

/* ---- Table of contents ---- */

.contents {
  position: sticky;
  top: var(--header-height);
  align-self: start;
  max-height: calc(100vh - var(--header-height));
  overflow-y: auto;
  padding: 40px 0 var(--space-6);
}

.contents ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.contents > ul > li + li {
  margin-top: var(--space-1);
}

.chapter {
  margin: var(--space-6) var(--space-3) var(--space-2);
}

.contents-link {
  display: block;
  padding: 6px var(--space-3);
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  font-weight: 600;
  text-decoration: none;
}

.page-link {
  display: flex;
  align-items: center;
  gap: 6px;
}

.symbol {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--color-text-muted);
  font-weight: 400;
}

.symbol .ui-icon {
  color: var(--color-text-secondary);
}

.contents-link:hover {
  background: var(--raise-hover);
  color: var(--color-text);
}

.contents-link:focus-visible {
  outline-offset: -2px;
}

.contents-link.current {
  color: var(--color-text);
}

.contents .sections {
  margin: 2px 0 var(--space-3) var(--space-3);
  border-left: 1px solid var(--color-border);
}

.section {
  margin-left: -1px;
  padding: 5px var(--space-3);
  border-left: 1px solid transparent;
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
  font-weight: 400;
}

.section.current {
  border-left-color: var(--saffron-500);
  color: var(--saffron-300);
}

/* ---- Article ---- */

.main {
  min-width: 0;
  padding: 40px 0 30vh;
}

.article {
  font-size: 16px;
  line-height: 1.6;
}

.missing {
  margin: 12vh auto 0;
}

.article :deep(h1) {
  margin-bottom: var(--space-4);
  font-size: 32px;
  font-weight: 700;
}

.article :deep(h2) {
  margin: 44px 0 var(--space-3);
  font-size: 21px;
  scroll-margin-top: calc(var(--header-height) + var(--space-6));
}

.article :deep(h3) {
  margin: 28px 0 var(--space-2);
  font-size: 18px;
}

.article :deep(p),
.article :deep(ul),
.article :deep(ol) {
  margin: 0 0 var(--space-4);
  color: var(--color-text-secondary);
}

.article :deep(ul),
.article :deep(ol) {
  padding-left: 22px;
}

.article :deep(li + li) {
  margin-top: 6px;
}

.article :deep(li::marker) {
  color: var(--color-text-muted);
}

.article :deep(table) {
  width: 100%;
  margin: 0 0 var(--space-4);
  border-collapse: collapse;
  color: var(--color-text-secondary);
}

.article :deep(th),
.article :deep(td) {
  padding: 10px var(--space-4) 10px 0;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: top;
}

.article :deep(th) {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  font-weight: 600;
}

.article :deep(img) {
  display: block;
  width: 100%;
  height: auto;
  border-radius: var(--radius-md);
  box-shadow: 0 0 0 1px var(--color-border);
}

.article :deep(strong) {
  color: var(--color-text);
  font-weight: 600;
}

.article :deep(kbd) {
  padding: 1px 6px;
  border: 1px solid var(--color-border-strong);
  border-bottom-width: 2px;
  border-radius: var(--radius-sm);
  background: var(--raise);
  color: var(--color-text);
  font-family: inherit;
  font-size: 13px;
  white-space: nowrap;
}

/* Icons of the app inside the text. */
.article :deep(.ui-icon) {
  display: inline-block;
  color: var(--color-text);
  vertical-align: -4px;
}

.article :deep(.drawing) {
  margin: var(--space-4) 0 var(--space-6);
}

@media (max-width: 860px) {
  .header {
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: var(--space-3);
    padding: 0 var(--space-4);
  }

  .contents-button {
    display: inline-grid;
  }

  .name,
  .home {
    display: none;
  }

  .layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .outside {
    position: fixed;
    inset: var(--header-height) 0 0;
    z-index: 3;
    background: rgb(10 6 4 / 0.6);
  }

  .contents {
    position: fixed;
    z-index: 4;
    left: 0;
    display: none;
    width: min(300px, 85vw);
    height: calc(100vh - var(--header-height));
    padding: var(--space-4);
    border-right: 1px solid #000;
    background: var(--color-surface);
    box-shadow: var(--shadow-float);
  }

  .contents.open {
    display: block;
  }

  .main {
    padding-top: var(--space-6);
  }
}
</style>
