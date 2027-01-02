<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import { areasIcon, circle, cone, line, square } from '../icons'
</script>

# Flächen

Das Plugin zeigt auf der Karte, wo ein Zauber oder ein anderer Effekt wirkt. Die Spielleitung sieht dabei sofort, welche Tokens getroffen sind.

![Ein Kegel und ein Kreis auf einer Karte, zwei getroffene Tokens haben einen Ring](../preview.svg)

## Funktionsweise {#how}

Links in der Werkzeugleiste erscheint ein weiteres Werkzeug: **Flächen** (<UiIcon :icon="areasIcon" />), auch mit der Taste <kbd>F</kbd>. Sein Fenster bietet vier Formen an: **Kreis** (<UiIcon :icon="circle" />), **Kegel** (<UiIcon :icon="cone" />), **Quadrat** (<UiIcon :icon="square" />) und **Linie** (<UiIcon :icon="line" />). Ist eine Form gewählt, werden dort auch Größe und Farbe eingestellt.

Ein Klick auf die Karte setzt eine Fläche in der eingestellten Größe. Beim Ziehen mit der Maus ergibt sich die Größe aus der gezogenen Strecke, bei Kegel und Linie auch die Richtung. Flächen rasten am Raster ein, und ihre Größe ist immer eine ganze Zahl von Feldern. Mit gedrückter <kbd>Alt</kbd>-Taste gilt beides nicht.

Ist die Fläche gesetzt, wechselt das Werkzeug zu **Flächen bearbeiten** (<UiIcon icon="select" />), und die neue Fläche ist ausgewählt. Für jede weitere wird wieder eine Form gewählt. Mit <kbd>Esc</kbd> oder einem Rechtsklick wird eine gewählte Form abgewählt, ohne eine Fläche zu setzen.

### Flächen ändern

Ist keine Form gewählt, lässt sich jede Fläche mit der Maus verschieben. Der Griff an ihrem Rand ändert Größe und Richtung. Nach einem Klick auf die Fläche zeigt das Fenster ihre Werte. Dort lässt sie sich auch löschen (<UiIcon icon="trash" />), ebenso mit der Taste <kbd>Entf</kbd>. Ist keine Fläche ausgewählt, entfernt **Alle löschen** alle Flächen der Szene.

### Getroffene Tokens

Solange das Werkzeug aktiv ist, haben getroffene Tokens einen Ring in der Farbe der Fläche. Das gilt für die Fläche, die gerade gesetzt wird, ausgewählt ist oder unter dem Mauszeiger liegt. Ein Token ist getroffen, wenn die Fläche mindestens die Hälfte eines seiner Felder bedeckt. Die Ringe sieht nur die Spielleitung.

### Ansicht der Spieler

Flächen erscheinen auch auf dem gemeinsamen Bildschirm. Ist **Für Spieler sichtbar** ausgeschaltet, sieht nur die Spielleitung die Fläche, und zwar blasser als die anderen.

## Einstellungen {#settings}

Die Größe einer Fläche wird in der Einheit der Spielrunde angezeigt. Diese wird unter **Einstellungen** → **Spielfeld** festgelegt, zusammen mit der **Größe eines Felds**.
