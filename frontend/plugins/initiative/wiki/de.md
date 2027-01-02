<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import { advantage, d20, disadvantage } from '../icons'
</script>

# Initiative

Zeigt allen am Tisch, wer im Kampf gerade dran ist. Das Plugin wird in der Spielrunde unter **Einstellungen** → **Plugins** hinzugefügt.

## Kampf starten {#start}

Öffne rechts **Initiative** (<UiIcon :icon="d20" />).

1. Spielerfiguren sind schon dabei. Monster fügst du unter **Nicht dabei** mit einem Klick hinzu.
2. Trag für jeden die Initiative ein. Die höchste Zahl ist zuerst dran.
3. Klick auf **Kampf starten**.

Eine Gruppe wie 1a bis 1d ist gemeinsam dran. Vor dem Kampf trennst du sie mit einem Klick auf ihre Nummer.

Damit ein Token seine Initiative schon mitbringt, trag sie in der Token-Liste unter **Weitere Aktionen** (<UiIcon icon="more" />) → **Einstellungen** ein.

## Im Kampf {#fight}

Die Reihenfolge steht am Rand, bei dir und auf dem gemeinsamen Bildschirm. Vorne steht, wer dran ist, und der Token leuchtet auf der Karte.

| Taste | Wirkung |
| --- | --- |
| <kbd>N</kbd> | Der Nächste ist dran. |
| <kbd>Umschalt</kbd> + <kbd>N</kbd> | Einen Schritt zurück. |

## D&D-Regeln {#dnd}

Mit der Einstellung **D&D-Regeln** wird gewürfelt: ein W20 (<UiIcon :icon="d20" />) und das **Initiative-Plus** des Tokens. Monster würfelt die App beim Start aus. Was die Spieler am Tisch würfeln, trägst du ein.

- **Vorteil** (<UiIcon :icon="advantage" />) und **Nachteil** (<UiIcon :icon="disadvantage" />): Von zwei Würfeln zählt der höhere oder der niedrigere.
- **Überrascht**: Nachteil für alle Monster.
- **Initiative 20**: ein eigener Zug bei 20, zum Beispiel für die Umgebung.

## Einstellungen {#settings}

In der Spielrunde unter **Einstellungen** → **Plugins**.

| Einstellung | Wirkung |
| --- | --- |
| **Von Anfang an dabei** | Wer mitkämpft, ohne dass du ihn hinzufügst. |
| **Gleiche Initiative** | Wer bei gleicher Zahl zuerst dran ist. |
| **Gruppen sind gemeinsam dran** | Ausgeschaltet ist jeder Token einzeln dran. |
| **Reihenfolge auf dem gemeinsamen Bildschirm** | Oben, unten oder gar nicht. |
| **Größe auf dem gemeinsamen Bildschirm** | Größer, wenn die Spieler weiter weg sitzen. |
| **Initiative der Monster** | Nur mit D&D-Regeln: würfeln, oder immer 10 + Initiative-Plus. |
