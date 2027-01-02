<script setup lang="ts">
import UiIcon from '~/components/UiIcon.vue'
import WikiSettings from '~/components/WikiSettings.vue'
import { advantage, d20, disadvantage } from '../icons'
</script>

# Initiative

Das Plugin steuert die Initiative im Kampf. Es zeigt allen am Tisch, wer gerade dran ist und wer als Nächstes folgt.

![Eine Karte mit Tokens, darüber die Reihenfolge im Kampf](../preview.svg)

## Funktionsweise {#how}

Rechts neben **Szenen** und **Tokens** erscheint ein weiterer Reiter: **Initiative** (<UiIcon :icon="d20" />). Er zeigt, wer am Kampf teilnimmt. Spielerfiguren sind automatisch dabei. Monster stehen darunter bei **Nicht dabei** und werden mit einem Klick hinzugefügt (<UiIcon icon="plus" />).

Für jede Figur wird dort die Initiative eingetragen. Nach **Kampf starten** beginnt die Figur mit der höchsten Zahl, die anderen folgen absteigend.

Eine Gruppe, zum Beispiel 1a bis 1d, hat eine gemeinsame Initiative und ist gemeinsam dran. Vor dem Kampf lässt sie sich mit einem Klick auf ihre Nummer trennen. Dann ist jeder ihrer Tokens einzeln dran.

### Im Kampf

Die Reihenfolge erscheint am Rand des Bildschirms. In der Ansicht der Spielleitung steht sie oben, auf dem gemeinsamen Bildschirm je nach Einstellung oben oder unten. Wer gerade dran ist, steht ganz vorne, und der Token leuchtet auf der Karte.

Die Pfeile vor und hinter der Reihenfolge schalten einen Zug zurück oder weiter. Dasselbe tun die Tasten <kbd>N</kbd> (weiter) und <kbd>Umschalt</kbd> + <kbd>N</kbd> (zurück). Figuren, die später dazukommen, werden einsortiert, sobald ihre Initiative eingetragen ist.

## Erweiterungen {#extensions}

Das Plugin lässt sich an bestimmte Spielsysteme anpassen. Zurzeit werden die D&D-Regeln unterstützt. Sie werden in den Einstellungen des Plugins eingeschaltet.

### D&D-Regeln

Die Initiative der Monster lässt sich auswürfeln: einzeln mit dem Würfel (<UiIcon :icon="d20" />) neben der Figur oder mit **Auswürfeln** für alle, die noch keinen Wert haben. Monster ohne Wert werden beim Start des Kampfes automatisch ausgewürfelt. Was die Spieler am Tisch würfeln, trägt die Spielleitung ein.

Zum Wurf mit dem W20 wird das **Initiative-Plus** addiert. Es wird beim Token in der Token-Liste gespeichert. Steht dort beim Wolf +2, gilt das für jeden Wolf auf der Karte, auch in späteren Kämpfen. Ändern lässt es sich im Reiter **Initiative** oder in der Token-Liste unter **Weitere Aktionen** (<UiIcon icon="more" />) → **Einstellungen**.

Mit **Vorteil** (<UiIcon :icon="advantage" />) zählt der höhere von zwei Würfen, mit **Nachteil** (<UiIcon :icon="disadvantage" />) der niedrigere. Beides wird für jede Figur einzeln eingestellt. **Überrascht** gibt allen Monstern auf einmal Nachteil.

**Initiative 20** ergänzt die Reihenfolge um einen Zug bei 20, zum Beispiel für Ereignisse in der Umgebung.

## Einstellungen {#settings}

<WikiSettings plugin="initiative" />
